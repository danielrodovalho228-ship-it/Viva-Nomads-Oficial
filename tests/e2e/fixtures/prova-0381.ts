import postgres from "postgres";
import { randomBytes } from "node:crypto";
import { CASOS_0381, MOTIVO_CANCELADO_PELA_EQUIPE, type Caso0381 } from "../../../src/lib/testes/casos-0381";

/*
  E1289 / 0381 (ESPEC-E1289-v3; regra da casa: a trava que afirma comportamento é EXECUTADA num banco descartável) — a
  prova executada da 0381. Cria um BANCO descartável com as tabelas que a 0380 e a 0381 tocam, NA FORMA DE ANTES da 0380
  (a 0380 corre aqui tal como está, e a 0381 por cima), mais as que a regra do dinheiro lê (pagamentos_bloco,
  caucao_acertos, cobrancas_fechamento) e a regra da 0176 (contratos sem sobreposição no mesmo imóvel). No fim, o banco é
  apagado. Os casos:
   - X2: a tabela única CASOS_0381 (src/lib/testes/casos-0381.ts), caso a caso — a mesma corre nos gémeos JS;
   - P1/P2/P5: o evento do cancelamento leva o autor e o motivo; repetir devolve 'nao_ativo' e não grava outro evento;
   - X1: a regra da 0176 — o contrato cancelado pela equipe solta o imóvel: um contrato novo, ativo, no mesmo anúncio e
     no mesmo período nasce logo a seguir (e, antes do cancelamento, o mesmo insert é recusado: a regra está viva);
   - P6: quem não é o servidor (authenticated, anon) não executa as funções;
   - P7a: cancelar e assinar ao mesmo tempo (duas sessões): um só desfecho, nenhum deadlock, nos dois sentidos;
   - P7b: o K2 do cancelamento — a Central cancela com pedido enquanto o outro caminho muda o contrato: nenhum deadlock;
   - P8/P9: reaplicar sem efeito; o aplicar regista-se uma vez com o nome certo; o rollback repõe a 0380 (o contrato não
     assinado volta a encerrar), tira a função nova e o registo, e os dados ficam válidos.
*/
const TIPOS_DE_ANTES = [
  "aditivo_proposto", "aditivo_aceito", "aditivo_recusado", "aditivo_expirado", "estadia_remarcada",
  "encerramento_pedido", "contrato_encerrado", "instrucoes_liberadas", "ocupantes_apagados",
  "convidado_adicionado", "convidado_removido", "convidados_apagados", "pagamento_anulado",
  "assinatura_aviso_entrada", "contrato_cancelado",
];
const FORMA_DE_ANTES = `
  create extension if not exists btree_gist;
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
  do $r$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  end $r$;
  create table public.contratos (
    id uuid primary key default gen_random_uuid(),
    property_id uuid not null default gen_random_uuid(),
    lead_id uuid default gen_random_uuid(),
    proposta_id uuid default gen_random_uuid(),
    status text not null default 'ativo' check (status in ('ativo','encerrado_em_acerto','concluido','encerrado_sem_renovacao','cancelado')),
    encerrado_em timestamptz,
    assinado_proprietario_em timestamptz,
    assinado_inquilino_em timestamptz,
    cancelado_por text check (cancelado_por is null or cancelado_por in ('proprietario', 'morador', 'admin', 'acordo')),
    periodo daterange
  );
  alter table public.contratos add constraint contratos_periodo_sem_sobreposicao
    exclude using gist (property_id with =, periodo with &&) where (status = 'ativo');
  create table public.contrato_eventos (
    id uuid primary key default gen_random_uuid(),
    contrato_id uuid not null references public.contratos(id) on delete cascade,
    tipo text not null, autor_id uuid, dados jsonb not null default '{}', criado_em timestamptz not null default now()
  );
  alter table public.contrato_eventos add constraint contrato_eventos_tipo_check check (tipo in (${TIPOS_DE_ANTES.map((t) => `'${t}'`).join(", ")}));
  create table public.contrato_encerramento_pedidos (
    id uuid primary key default gen_random_uuid(),
    contrato_id uuid not null references public.contratos(id) on delete cascade,
    pedido_por uuid not null default gen_random_uuid(), papel text not null default 'inquilino', motivo text not null default 'acordo_entre_partes', texto text,
    status text not null default 'aberto' check (status in ('aberto', 'em_conducao', 'concluido')),
    criado_em timestamptz not null default now(), atualizado_em timestamptz not null default now()
  );
  create unique index contrato_encerramento_um_aberto on public.contrato_encerramento_pedidos (contrato_id) where status <> 'concluido';
  create table public.pagamentos_bloco (id uuid primary key default gen_random_uuid(), contrato_id uuid not null references public.contratos(id) on delete cascade, anulado_em timestamptz);
  create table public.caucao_acertos (id uuid primary key default gen_random_uuid(), contrato_id uuid not null references public.contratos(id) on delete cascade);
  create table public.cobrancas_fechamento (id uuid primary key default gen_random_uuid(), tipo text not null, status text not null, lead_id uuid, proposta_id uuid);
  grant usage on schema public to authenticated, anon;
`;

export type Estado = { resposta: string | null; erro: string | null; contrato: string | null; canceladoPor: string | null; pedido: string | null; pedidoMotivo: string | null; eventos: string[] };
export type ProvaDa0381 = {
  migracao: { erro0380: string | null; erro0381: string | null };
  casos: Record<string, Estado>;
  evento: { autor: string | null; motivo: string | null; pedido: string | null; quantos: number };
  repetir: { resposta: string | null; eventos: number };
  x1: { antesRecusado: string | null; depoisNasce: string | null; outroImovelSemTocar: string | null };
  semPermissao: { cancelarAuth: string | null; cancelarAnon: string | null; encerrarAuth: string | null };
  p7a: { assinaPrimeiro: { cancelar: string; assinar: string; contrato: string }; cancelaPrimeiro: { cancelar: string; assinar: string; contrato: string } };
  p7b: { outroCaminhoPrimeiro: { cancelar: string; outro: string; contrato: string; pedido: string }; cancelaPrimeiro: { cancelar: string; outro: string; contrato: string; pedido: string } };
  reaplicar: { erro: string | null };
  aplicar: { erro1: string | null; erro2: string | null; registos: number; nome: string | null };
  rollback: { erro: string | null; funcaoNovaSai: boolean; encerrarFica: boolean; naoAssinadoEncerra: string | null; canceladoFica: string | null; registo: number };
};

const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const AUTOR = "55555555-5555-4555-8555-000000000001";

/** Corre a 0380 e depois a 0381, o aplicar e o rollback (os arquivos de produção, sem mudar um carácter) num banco descartável. */
export async function provarA0381(urlDoServidor: string, m0380: string, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0381> {
  const banco = `prova_0381_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const db = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    const b = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, b, m0380, migracao, aplicar, rollback);
    } finally {
      await db.end();
      await b.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

/** Monta o contrato, o dinheiro e o pedido de um caso da tabela; devolve os ids a passar à função. */
async function montar(db: postgres.Sql, caso: Caso0381): Promise<{ c: string; p: string | null; pVer: string | null }> {
  if (caso.semContrato) return { c: "66666666-6666-4666-8666-000000000001", p: null, pVer: null };
  const dono = caso.assinaturas === "duas" || caso.assinaturas === "so_dono" ? "now()" : "null";
  const morador = caso.assinaturas === "duas" || caso.assinaturas === "so_morador" ? "now()" : "null";
  const [k] = await db.unsafe(`insert into public.contratos (assinado_proprietario_em, assinado_inquilino_em) values (${dono}, ${morador}) returning id, lead_id, proposta_id`);
  const c = k.id as string;
  const d = caso.dinheiro;
  if (d === "pagamento") await db.unsafe(`insert into public.pagamentos_bloco (contrato_id) values ($1)`, [c] as never[]);
  if (d === "pagamento_anulado") await db.unsafe(`insert into public.pagamentos_bloco (contrato_id, anulado_em) values ($1, now())`, [c] as never[]);
  if (d === "acerto") await db.unsafe(`insert into public.caucao_acertos (contrato_id) values ($1)`, [c] as never[]);
  const taxa = (status: string, proposta: string) => db.unsafe(`insert into public.cobrancas_fechamento (tipo, status, lead_id, proposta_id) values ('comissao', $1, $2, $3)`, [status, k.lead_id, proposta] as never[]);
  if (d === "taxa_paga") await taxa("pago", k.proposta_id as string);
  if (d === "taxa_pendente") await taxa("pendente", k.proposta_id as string);
  if (d === "taxa_vencida") await taxa("vencido", k.proposta_id as string);
  if (d === "taxa_paga_de_outra_proposta") await taxa("pago", "77777777-7777-4777-8777-000000000001");
  let p: string | null = null;
  let pVer: string | null = null;
  const pedido = async (contrato: string, status: string) => (await db.unsafe(`insert into public.contrato_encerramento_pedidos (contrato_id, status) values ($1, $2) returning id`, [contrato, status] as never[]))[0].id as string;
  if (caso.pedido === "aberto" || caso.pedido === "em_conducao" || caso.pedido === "concluido") p = pVer = await pedido(c, caso.pedido);
  if (caso.pedido === "aberto_no_contrato") pVer = await pedido(c, "aberto");
  if (caso.pedido === "de_outro_contrato") {
    const [o] = await db.unsafe(`insert into public.contratos default values returning id`);
    p = await pedido(o.id as string, "aberto");
    pVer = p;
  }
  // O estado inicial pelo caminho direto, sem o gatilho (como a prova da 0380 faz para o "já não ativo").
  if (caso.status && caso.status !== "ativo") {
    await db.unsafe(`alter table public.contratos disable trigger user`);
    await db.unsafe(`update public.contratos set status = $1 where id = $2`, [caso.status, c] as never[]);
    await db.unsafe(`alter table public.contratos enable trigger user`);
  }
  return { c, p, pVer };
}

async function osCasos(db: postgres.Sql, b: postgres.Sql, m0380: string, mig: string, apl: string, rb: string): Promise<ProvaDa0381> {
  const tentar = async (s: postgres.Sql, texto: string, params: unknown[] = []): Promise<string | null> => {
    try {
      await s.unsafe(texto, params as never[]);
      return null;
    } catch (e) {
      await s.unsafe("rollback").catch(() => undefined);
      return e instanceof Error ? e.message : String(e);
    }
  };
  const chamar = async (fn: "encerrar" | "cancelar", c: string, p: string | null) => {
    try {
      const sql = fn === "encerrar" ? `select public.encerrar_contrato($1, $2) as r` : `select public.cancelar_contrato_pela_equipe($1, $2, $3) as r`;
      const r = await db.unsafe(sql, (fn === "encerrar" ? [c, p] : [c, p, AUTOR]) as never[]);
      return { resposta: r[0].r as string, erro: null };
    } catch (e) {
      await db.unsafe("rollback").catch(() => undefined);
      return { resposta: null, erro: e instanceof Error ? e.message : String(e) };
    }
  };
  const estado = async (c: string, p: string | null): Promise<Omit<Estado, "resposta" | "erro">> => {
    const k = (await db.unsafe(`select status, cancelado_por from public.contratos where id = $1`, [c] as never[]))[0];
    const q = p ? (await db.unsafe(`select status, resolvido_motivo from public.contrato_encerramento_pedidos where id = $1`, [p] as never[]).catch(() => [] as never[]))[0] : null;
    const ev = await db.unsafe(`select tipo from public.contrato_eventos where contrato_id = $1 order by tipo`, [c] as never[]);
    return {
      contrato: (k?.status as string | undefined) ?? null,
      canceladoPor: (k?.cancelado_por as string | null | undefined) ?? null,
      pedido: (q?.status as string | undefined) ?? null,
      pedidoMotivo: (q?.resolvido_motivo as string | null | undefined) ?? null,
      eventos: ev.map((e) => e.tipo as string),
    };
  };

  await db.unsafe(FORMA_DE_ANTES);
  const migracao = { erro0380: await tentar(db, m0380), erro0381: await tentar(db, mig) };

  // ── X2: a tabela única ──
  const casos: ProvaDa0381["casos"] = {};
  for (const caso of CASOS_0381) {
    const { c, p, pVer } = await montar(db, caso);
    const r = await chamar(caso.funcao, c, p);
    casos[caso.nome] = { ...r, ...(await estado(c, pVer)) };
  }

  // ── o evento (autor, motivo, pedido) e repetir ──
  const [k] = await db.unsafe(`insert into public.contratos default values returning id`);
  const [q] = await db.unsafe(`insert into public.contrato_encerramento_pedidos (contrato_id) values ($1) returning id`, [k.id] as never[]);
  await chamar("cancelar", k.id as string, q.id as string);
  const ev = await db.unsafe(`select autor_id, dados from public.contrato_eventos where contrato_id = $1 and tipo = 'contrato_cancelado'`, [k.id] as never[]);
  const evento = {
    autor: (ev[0]?.autor_id as string | undefined) ?? null,
    motivo: ((ev[0]?.dados as { motivo?: string } | undefined)?.motivo as string | undefined) ?? null,
    pedido: ((ev[0]?.dados as { pedido?: string } | undefined)?.pedido as string | undefined) ?? null,
    quantos: ev.length,
  };
  const de = await chamar("cancelar", k.id as string, null);
  const repetir = { resposta: de.resposta, eventos: (await db.unsafe(`select 1 from public.contrato_eventos where contrato_id = $1 and tipo = 'contrato_cancelado'`, [k.id] as never[])).length };
  const eventoOk = { ...evento, pedidoEsperado: q.id as string };

  // ── X1: a regra da 0176 ──
  const imovel = "88888888-8888-4888-8888-000000000001";
  const [antigo] = await db.unsafe(`insert into public.contratos (property_id, periodo) values ($1, '[2026-12-10,2027-01-10]') returning id`, [imovel] as never[]);
  const novoNoImovel = `insert into public.contratos (property_id, periodo) values ('${imovel}', '[2026-12-20,2027-02-20]')`;
  const antesRecusado = await tentar(db, novoNoImovel);
  await chamar("cancelar", antigo.id as string, null);
  const x1 = {
    antesRecusado,
    depoisNasce: await tentar(db, novoNoImovel),
    outroImovelSemTocar: await tentar(db, `insert into public.contratos (periodo) values ('[2026-12-20,2027-02-20]')`),
  };

  // ── P6: permissões ──
  const [kp] = await db.unsafe(`insert into public.contratos default values returning id`);
  const como = (papel: string, sql: string) => tentar(db, `begin; set local role ${papel}; ${sql.replace("$1", `'${kp.id}'`)}; commit;`);
  const semPermissao = {
    cancelarAuth: await como("authenticated", `select public.cancelar_contrato_pela_equipe($1, null, null)`),
    cancelarAnon: await como("anon", `select public.cancelar_contrato_pela_equipe($1, null, null)`),
    encerrarAuth: await como("authenticated", `select public.encerrar_contrato($1, null)`),
  };
  const contratoDe = async (c: string) => (await db.unsafe(`select status from public.contratos where id = $1`, [c] as never[]))[0].status as string;
  const pedidoDe = async (p: string) => (await db.unsafe(`select status from public.contrato_encerramento_pedidos where id = $1`, [p] as never[]))[0].status as string;
  for (const s of [db, b]) await s.unsafe(`set deadlock_timeout = '200ms'`);
  const erro = (quem: string) => (e: Error) => `${quem} erro: ${e.message}`;

  // ── P7a: cancelar e assinar ao mesmo tempo ──
  const soDono = async () => (await db.unsafe(`insert into public.contratos (assinado_proprietario_em) values (now()) returning id`))[0].id as string;
  const assinar = (s: postgres.Sql | postgres.TransactionSql, c: string) => s.unsafe(`update public.contratos set assinado_inquilino_em = now() where id = $1 and status = 'ativo' returning id`, [c] as never[]);
  const a1 = await soDono();
  const sb1 = b.begin(async (t) => {
    const n = (await assinar(t, a1)).length;
    await espera(500);
    return n ? "assinou" : "nada";
  }).catch(erro("B"));
  await espera(150);
  const sa1 = db.unsafe(`select public.cancelar_contrato_pela_equipe($1, null, $2) as r`, [a1, AUTOR] as never[]).then((x) => x[0].r as string, erro("A"));
  const assinaPrimeiro = { cancelar: String(await sa1), assinar: String(await sb1), contrato: await contratoDe(a1) };
  const a2 = await soDono();
  const sa2 = db.begin(async (t) => {
    const r = (await t.unsafe(`select public.cancelar_contrato_pela_equipe($1, null, $2) as r`, [a2, AUTOR] as never[]))[0].r as string;
    await espera(500);
    return r;
  }).catch(erro("A"));
  await espera(150);
  const sb2 = assinar(b, a2).then((x) => (x.length ? "assinou" : "nada"), erro("B"));
  const cancelaPrimeiro = { cancelar: String(await sa2), assinar: String(await sb2), contrato: await contratoDe(a2) };

  // ── P7b: o K2 do cancelamento (com pedido) contra o outro caminho ──
  const comPedido = async () => {
    const [c] = await db.unsafe(`insert into public.contratos default values returning id`);
    const [p] = await db.unsafe(`insert into public.contrato_encerramento_pedidos (contrato_id) values ($1) returning id`, [c.id] as never[]);
    return { c: c.id as string, p: p.id as string };
  };
  const k2 = await comPedido();
  const ob = b.begin(async (t) => {
    await t.unsafe(`select 1 from public.contratos where id = $1 for update`, [k2.c] as never[]);
    await espera(500);
    await t.unsafe(`update public.contratos set status = 'encerrado_sem_renovacao', encerrado_em = now() where id = $1`, [k2.c] as never[]);
    return "ok";
  }).catch(erro("B"));
  await espera(150);
  const ca = db.unsafe(`select public.cancelar_contrato_pela_equipe($1, $2, $3) as r`, [k2.c, k2.p, AUTOR] as never[]).then((x) => x[0].r as string, erro("A"));
  const outroCaminhoPrimeiro = { cancelar: String(await ca), outro: String(await ob), contrato: await contratoDe(k2.c), pedido: await pedidoDe(k2.p) };
  const k3 = await comPedido();
  const ca3 = db.begin(async (t) => {
    const r = (await t.unsafe(`select public.cancelar_contrato_pela_equipe($1, $2, $3) as r`, [k3.c, k3.p, AUTOR] as never[]))[0].r as string;
    await espera(500);
    return r;
  }).catch(erro("A"));
  await espera(150);
  const ob3 = b.unsafe(`update public.contratos set status = 'encerrado_sem_renovacao', encerrado_em = now() where id = $1 and status = 'ativo' returning id`, [k3.c] as never[]).then((x) => (x.length ? "mudou" : "nada"), erro("B"));
  const cancelaPrimeiroK = { cancelar: String(await ca3), outro: String(await ob3), contrato: await contratoDe(k3.c), pedido: await pedidoDe(k3.p) };

  // ── reaplicar e o aplicar ──
  const reaplicar = { erro: await tentar(db, mig) };
  const aplicar = { erro1: await tentar(db, apl), erro2: await tentar(db, apl), registos: 0, nome: null as string | null };
  const reg = await db.unsafe(`select name from supabase_migrations.schema_migrations where version = '20261203000381'`);
  aplicar.registos = reg.length;
  aplicar.nome = (reg[0]?.name as string | undefined) ?? null;

  // ── rollback ──
  const [cancelado] = await db.unsafe(`select id from public.contratos where cancelado_por = 'admin' limit 1`);
  const erroRb = await tentar(db, rb);
  const [solto] = await db.unsafe(`insert into public.contratos default values returning id`);
  const depois = await chamar("encerrar", solto.id as string, null);
  const rollback = {
    erro: erroRb,
    funcaoNovaSai: (await db.unsafe(`select 1 from pg_proc where proname = 'cancelar_contrato_pela_equipe'`)).length === 0,
    encerrarFica: (await db.unsafe(`select 1 from pg_proc where proname = 'encerrar_contrato'`)).length === 1,
    naoAssinadoEncerra: depois.resposta,
    canceladoFica: cancelado ? await contratoDe(cancelado.id as string) : null,
    registo: (await db.unsafe(`select 1 from supabase_migrations.schema_migrations where version = '20261203000381'`)).length,
  };

  return {
    migracao,
    casos,
    evento: { autor: eventoOk.autor, motivo: eventoOk.motivo, pedido: eventoOk.pedido === eventoOk.pedidoEsperado ? "o pedido do caso" : eventoOk.pedido, quantos: eventoOk.quantos },
    repetir,
    x1,
    semPermissao,
    p7a: { assinaPrimeiro, cancelaPrimeiro },
    p7b: { outroCaminhoPrimeiro, cancelaPrimeiro: cancelaPrimeiroK },
    reaplicar,
    aplicar,
    rollback,
  };
}

export const SEM_PERMISSAO = /permission denied/;
const SEM_DEADLOCK = (s: string) => !/deadlock|erro/.test(s);

/** Os casos e o que se espera de cada um (o mesmo quadro corre no laboratório, pela T1835, e no corredor local). */
export function conferir(p: ProvaDa0381): [string, boolean][] {
  const casos = CASOS_0381.map((c): [string, boolean] => {
    const r = p.casos[c.nome];
    const e = c.esperado;
    const ok = !!r && r.erro === null && r.resposta === e.resposta && r.contrato === e.contrato && r.canceladoPor === e.canceladoPor && r.pedido === e.pedido && r.pedidoMotivo === e.pedidoMotivo && r.eventos.join() === [...e.eventos].sort().join();
    return [`X2 — ${c.nome}`, ok];
  });
  const { assinaPrimeiro: ap, cancelaPrimeiro: cp } = p.p7a;
  const { outroCaminhoPrimeiro: op, cancelaPrimeiro: kp } = p.p7b;
  return [
    ["a 0380 aplica-se", p.migracao.erro0380 === null],
    ["a 0381 aplica-se", p.migracao.erro0381 === null],
    ...casos,
    ["P2 — o evento leva o autor", p.evento.autor === AUTOR],
    ["P2 — o evento leva o motivo", p.evento.motivo === MOTIVO_CANCELADO_PELA_EQUIPE],
    ["P2 — o evento leva o pedido", p.evento.pedido === "o pedido do caso"],
    ["P2 — um só evento", p.evento.quantos === 1],
    ["P2 — repetir devolve 'nao_ativo'", p.repetir.resposta === "nao_ativo"],
    ["P2 — repetir não grava um segundo evento", p.repetir.eventos === 1],
    ["X1 — antes do cancelamento, a regra da 0176 recusa o contrato novo no mesmo imóvel", /contratos_periodo_sem_sobreposicao/.test(p.x1.antesRecusado ?? "")],
    ["X1 — depois do cancelamento pela equipe, o contrato novo no mesmo imóvel nasce", p.x1.depoisNasce === null],
    ["X1 — outro imóvel não é tocado", p.x1.outroImovelSemTocar === null],
    ["P6 — authenticated não cancela", SEM_PERMISSAO.test(p.semPermissao.cancelarAuth ?? "")],
    ["P6 — anon não cancela", SEM_PERMISSAO.test(p.semPermissao.cancelarAnon ?? "")],
    ["P6 — authenticated não encerra", SEM_PERMISSAO.test(p.semPermissao.encerrarAuth ?? "")],
    ["P7a — a assinatura chega primeiro: o cancelamento lê 'assinado', o contrato fica ativo", ap.assinar === "assinou" && ap.cancelar === "assinado" && ap.contrato === "ativo"],
    ["P7a — o cancelamento chega primeiro: a assinatura não escreve, o contrato fica cancelado", cp.cancelar === "cancelado" && cp.assinar === "nada" && cp.contrato === "cancelado"],
    ["P7a — nenhum deadlock", [ap.cancelar, ap.assinar, cp.cancelar, cp.assinar].every(SEM_DEADLOCK)],
    ["P7b — o outro caminho primeiro: nenhum deadlock", op.outro === "ok" && SEM_DEADLOCK(op.cancelar)],
    ["P7b — o outro caminho primeiro: a Central lê 'ja_resolvido', o pedido fica sem efeito e o contrato no estado do outro caminho", op.cancelar === "ja_resolvido" && op.pedido === "sem_efeito" && op.contrato === "encerrado_sem_renovacao"],
    ["P7b — o cancelamento primeiro: cancelado e o pedido concluído; o outro caminho não escreve", kp.cancelar === "cancelado" && kp.outro === "nada" && kp.contrato === "cancelado" && kp.pedido === "concluido"],
    ["reaplicar", p.reaplicar.erro === null],
    ["aplicar 1", p.aplicar.erro1 === null],
    ["aplicar 2", p.aplicar.erro2 === null],
    ["aplicar regista uma vez", p.aplicar.registos === 1],
    ["aplicar com o nome", p.aplicar.nome === "0381_cancelar_pela_equipe_e1289"],
    ["P9 — rollback sem erro", p.rollback.erro === null],
    ["P9 — rollback: a função nova sai", p.rollback.funcaoNovaSai],
    ["P9 — rollback: encerrar_contrato fica (a da 0380)", p.rollback.encerrarFica],
    ["P9 — rollback: o não assinado volta a encerrar (a guarda sai)", p.rollback.naoAssinadoEncerra === "encerrado"],
    ["P9 — rollback: os dados ficam (o cancelado continua cancelado)", p.rollback.canceladoFica === "cancelado"],
    ["P9 — rollback: o registo sai", p.rollback.registo === 0],
  ];
}
