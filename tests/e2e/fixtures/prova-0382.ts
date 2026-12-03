import postgres from "postgres";
import { randomBytes } from "node:crypto";
import { CASOS_0382, type Caso0382 } from "../../../src/lib/testes/casos-0382";

/*
  E1289 / 0382 (ESPEC-E1289-v4, secção 8, acréscimo T; ORDEM-DUET-1674; regra da casa: a trava que afirma comportamento
  é EXECUTADA num banco descartável) — a prova executada da 0382. Cria um BANCO descartável com as tabelas que a 0377, a
  0380, a 0381 e a 0382 tocam, na forma de produção de antes (a cobrança da taxa na forma da 0058 + 0353: status pendente |
  pago | vencido), corre as quatro migrações tal como estão e, no fim, apaga o banco. Os casos:
   - T1/T2/T4: a tabela única CASOS_0382 (src/lib/testes/casos-0382.ts), caso a caso — a mesma corre no gémeo JS;
   - T1: uma escrita só — a segunda corrida devolve 'ja_cancelada', não grava outro evento, não muda cancelada_em;
   - T3: o evento taxa_cancelada leva o autor, a cobrança, o status de onde saiu e a origem;
   - T2: a corrida com o webhook (duas sessões reais): o 'pago' que chega primeiro nunca é tocado; o cancelamento que
     chega primeiro é sobreposto pelo 'pago' (dinheiro recebido); nenhum deadlock;
   - T5: authenticated e anon não executam a função; a origem inválida recusa com 22023;
   - T7: os dois caminhos — cancelar_contrato_pela_equipe (0381) e cancelar_contrato_morto (0377) — seguidos da função;
   - reaplicar sem efeito; o aplicar regista-se uma vez com o nome certo;
   - T6: o rollback devolve cada taxa cancelada ao status de onde saiu (a paga depois fica paga), apaga os eventos
     taxa_cancelada (o que eles descrevem foi desfeito), refaz os checks da 0058 e da 0380, e tira as colunas, a função e
     o registo.
*/
const TIPOS_DE_ANTES = [
  "aditivo_proposto", "aditivo_aceito", "aditivo_recusado", "aditivo_expirado", "estadia_remarcada",
  "encerramento_pedido", "contrato_encerrado", "instrucoes_liberadas", "ocupantes_apagados",
  "convidado_adicionado", "convidado_removido", "convidados_apagados", "pagamento_anulado",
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
    lead_id uuid default gen_random_uuid(),
    proposta_id uuid default gen_random_uuid(),
    status text not null default 'ativo' check (status in ('ativo','encerrado_em_acerto','concluido','encerrado_sem_renovacao','cancelado')),
    encerrado_em timestamptz,
    assinado_proprietario_em timestamptz,
    assinado_inquilino_em timestamptz,
    cancelado_por text check (cancelado_por is null or cancelado_por in ('proprietario', 'morador', 'admin', 'acordo'))
  );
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
  create table public.cobrancas_fechamento (
    id uuid primary key default gen_random_uuid(),
    lead_id uuid not null,
    tipo text not null check (tipo in ('comissao', 'contrato')),
    proposta_id uuid,
    externo_id text,
    criado_em timestamptz not null default now(),
    status text not null default 'pendente',
    pago_em timestamptz
  );
  alter table public.cobrancas_fechamento add constraint cobrancas_fechamento_status_check check (status in ('pendente', 'pago', 'vencido'));
  create unique index cobrancas_fechamento_chave on public.cobrancas_fechamento (lead_id, tipo, coalesce(proposta_id, '00000000-0000-0000-0000-000000000000'::uuid));
  grant usage on schema public to authenticated, anon;
`;

export type EstadoT = { resposta: string | null; erro: string | null; taxa: string | null; de: string | null; eventos: number };
export type ProvaDa0382 = {
  migracao: { erro0377: string | null; erro0380: string | null; erro0381: string | null; erro0382: string | null };
  casos: Record<string, EstadoT>;
  repetir: { primeira: string | null; segunda: string | null; eventos: number; horaIgual: boolean };
  evento: { autor: string | null; dados: unknown; cobranca: string | null };
  eventoRotina: { autor: string | null; dados: unknown; cobranca: string | null };
  semPermissao: { auth: string | null; anon: string | null; origemInvalida: string | null };
  corrida: { pagoPrimeiro: { funcao: string; webhook: string; taxa: string }; canceladaPrimeiro: { funcao: string; webhook: string; taxa: string } };
  caminhos: { equipe: { cancelar: string | null; taxa: string | null; resposta: string | null }; rotina: { cancelar: string | null; taxa: string | null; resposta: string | null } };
  reaplicar: { erro: string | null };
  aplicar: { erro1: string | null; erro2: string | null; registos: number; nome: string | null };
  rollback: { erro: string | null; daPendente: string | null; daVencida: string | null; pagaDepois: string | null; eventosTaxa: number; outrosEventos: number; funcaoSai: boolean; colunasSaem: boolean; checkRecusaCancelado: string | null; checkEventoRecusa: string | null; registo: number };
};

const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};
const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
export const AUTOR_0382 = "55555555-5555-4555-8555-000000000001";
const OUTRA_PROPOSTA = "77777777-7777-4777-8777-000000000001";

/** Corre a 0377, a 0380, a 0381 e a 0382, o aplicar e o rollback (os arquivos de produção, sem mudar um carácter) num banco descartável. */
export async function provarA0382(urlDoServidor: string, m: { m0377: string; m0380: string; m0381: string }, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0382> {
  const banco = `prova_0382_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const db = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    const b = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, b, m, migracao, aplicar, rollback);
    } finally {
      await db.end();
      await b.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

/** Monta o contrato e a taxa de um caso da tabela; devolve o id do contrato e o da taxa. */
async function montar(db: postgres.Sql, caso: Caso0382): Promise<{ c: string; tx: string | null }> {
  if (caso.contrato === "nenhum") return { c: "66666666-6666-4666-8666-000000000001", tx: null };
  const dono = caso.assinaturas === "duas" || caso.assinaturas === "so_dono" ? "now()" : "null";
  const morador = caso.assinaturas === "duas" || caso.assinaturas === "so_morador" ? "now()" : "null";
  const [k] = await db.unsafe(`insert into public.contratos (status, assinado_proprietario_em, assinado_inquilino_em) values ($1, ${dono}, ${morador}) returning id, lead_id, proposta_id`, [caso.contrato] as never[]);
  const t = caso.taxa;
  if (t === "nenhuma") return { c: k.id as string, tx: null };
  const proposta = t === "pendente_de_outra_proposta" ? OUTRA_PROPOSTA : (k.proposta_id as string);
  const status = t === "pendente_de_outra_proposta" ? "pendente" : t;
  const [x] =
    t === "cancelado"
      ? await db.unsafe(`insert into public.cobrancas_fechamento (lead_id, tipo, proposta_id, status, cancelada_em, cancelada_de) values ($1, 'comissao', $2, 'cancelado', now(), 'pendente') returning id`, [k.lead_id, proposta] as never[])
      : await db.unsafe(`insert into public.cobrancas_fechamento (lead_id, tipo, proposta_id, status) values ($1, 'comissao', $2, $3) returning id`, [k.lead_id, proposta, status] as never[]);
  return { c: k.id as string, tx: x.id as string };
}

async function osCasos(db: postgres.Sql, b: postgres.Sql, m: { m0377: string; m0380: string; m0381: string }, mig: string, apl: string, rb: string): Promise<ProvaDa0382> {
  const tentar = async (s: postgres.Sql, texto: string, params: unknown[] = []): Promise<string | null> => {
    try {
      await s.unsafe(texto, params as never[]);
      return null;
    } catch (e) {
      await s.unsafe("rollback").catch(() => undefined);
      return e instanceof Error ? `${(e as { code?: string }).code ?? ""} ${e.message}` : String(e);
    }
  };
  const chamar = async (c: string, autor: string | null, origem: string) => {
    try {
      const r = await db.unsafe(`select public.cancelar_taxa_de_cancelado($1, $2, $3) as r`, [c, autor, origem] as never[]);
      return { resposta: r[0].r as string, erro: null };
    } catch (e) {
      await db.unsafe("rollback").catch(() => undefined);
      return { resposta: null, erro: e instanceof Error ? `${(e as { code?: string }).code ?? ""} ${e.message}` : String(e) };
    }
  };
  const taxaDe = async (tx: string | null) => (tx ? ((await db.unsafe(`select status, cancelada_de, cancelada_em from public.cobrancas_fechamento where id = $1`, [tx] as never[]))[0] ?? null) : null);
  const eventosDe = async (c: string) => (await db.unsafe(`select autor_id, dados from public.contrato_eventos where contrato_id = $1 and tipo = 'taxa_cancelada'`, [c] as never[]));

  await db.unsafe(FORMA_DE_ANTES);
  const migracao = { erro0377: await tentar(db, m.m0377), erro0380: await tentar(db, m.m0380), erro0381: await tentar(db, m.m0381), erro0382: await tentar(db, mig) };

  // ── a tabela única ──
  const casos: ProvaDa0382["casos"] = {};
  for (const caso of CASOS_0382) {
    const { c, tx } = await montar(db, caso);
    const r = await chamar(c, AUTOR_0382, caso.origem ?? "equipe");
    const t = await taxaDe(tx);
    casos[caso.nome] = { ...r, taxa: (t?.status as string | undefined) ?? null, de: r.resposta === "cancelada" ? ((t?.cancelada_de as string | null | undefined) ?? null) : null, eventos: caso.contrato === "nenhum" ? 0 : (await eventosDe(c)).length };
  }

  // ── T1/T3: uma escrita só, e o evento ──
  const um = await montar(db, CASOS_0382[0]);
  const primeira = await chamar(um.c, AUTOR_0382, "equipe");
  const hora = (await taxaDe(um.tx))?.cancelada_em as Date | undefined;
  const segunda = await chamar(um.c, AUTOR_0382, "central");
  const hora2 = (await taxaDe(um.tx))?.cancelada_em as Date | undefined;
  const evs = await eventosDe(um.c);
  const repetir = { primeira: primeira.resposta, segunda: segunda.resposta, eventos: evs.length, horaIgual: !!hora && !!hora2 && hora.getTime() === hora2.getTime() };
  const evento = { autor: (evs[0]?.autor_id as string | undefined) ?? null, dados: evs[0]?.dados ?? null, cobranca: um.tx };
  const ro = await montar(db, CASOS_0382[1]);
  await chamar(ro.c, null, "rotina");
  const evr = await eventosDe(ro.c);
  const eventoRotina = { autor: (evr[0]?.autor_id as string | undefined) ?? null, dados: evr[0]?.dados ?? null, cobranca: ro.tx };

  // ── T5: permissões e a origem inválida ──
  const kp = await montar(db, CASOS_0382[0]);
  const como = (papel: string) => tentar(db, `begin; set local role ${papel}; select public.cancelar_taxa_de_cancelado('${kp.c}', null, 'equipe'); commit;`);
  const semPermissao = { auth: await como("authenticated"), anon: await como("anon"), origemInvalida: (await chamar(kp.c, null, "outra")).erro };

  // ── T2: a corrida com o webhook (duas sessões reais) ──
  for (const s of [db, b]) await s.unsafe(`set deadlock_timeout = '200ms'`);
  const erro = (quem: string) => (e: Error) => `${quem} erro: ${e.message}`;
  const webhookPago = (s: postgres.Sql | postgres.TransactionSql, tx: string) => s.unsafe(`update public.cobrancas_fechamento set status = 'pago', pago_em = now() where id = $1 returning id`, [tx] as never[]);
  const w1 = await montar(db, CASOS_0382[0]);
  const sb1 = b.begin(async (t) => {
    const n = (await webhookPago(t, w1.tx!)).length;
    await espera(500);
    return n ? "pagou" : "nada";
  }).catch(erro("B"));
  await espera(150);
  const sa1 = db.unsafe(`select public.cancelar_taxa_de_cancelado($1, $2, 'equipe') as r`, [w1.c, AUTOR_0382] as never[]).then((x) => x[0].r as string, erro("A"));
  const pagoPrimeiro = { funcao: String(await sa1), webhook: String(await sb1), taxa: String((await taxaDe(w1.tx))?.status) };
  const w2 = await montar(db, CASOS_0382[0]);
  const sa2 = db.begin(async (t) => {
    const r = (await t.unsafe(`select public.cancelar_taxa_de_cancelado($1, $2, 'equipe') as r`, [w2.c, AUTOR_0382] as never[]))[0].r as string;
    await espera(500);
    return r;
  }).catch(erro("A"));
  await espera(150);
  const sb2 = webhookPago(b, w2.tx!).then((x) => (x.length ? "pagou" : "nada"), erro("B"));
  const canceladaPrimeiro = { funcao: String(await sa2), webhook: String(await sb2), taxa: String((await taxaDe(w2.tx))?.status) };

  // ── T7: os dois caminhos ──
  const ativoComTaxa = async (status: string) => {
    const [k] = await db.unsafe(`insert into public.contratos default values returning id, lead_id, proposta_id`);
    const [x] = await db.unsafe(`insert into public.cobrancas_fechamento (lead_id, tipo, proposta_id, status) values ($1, 'comissao', $2, $3) returning id`, [k.lead_id, k.proposta_id, status] as never[]);
    return { c: k.id as string, tx: x.id as string };
  };
  const pe = await ativoComTaxa("pendente");
  const cEquipe = (await db.unsafe(`select public.cancelar_contrato_pela_equipe($1, null, $2) as r`, [pe.c, AUTOR_0382] as never[]).catch(() => [{ r: null }]))[0].r as string | null;
  const rEquipe = await chamar(pe.c, AUTOR_0382, "equipe");
  const pr = await ativoComTaxa("vencido");
  const cRotina = (await db.unsafe(`select public.cancelar_contrato_morto($1, now() - interval '1 hour') as r`, [pr.c] as never[]).catch(() => [{ r: null }]))[0].r as boolean | null;
  const rRotina = await chamar(pr.c, null, "rotina");
  const caminhos = {
    equipe: { cancelar: cEquipe, taxa: ((await taxaDe(pe.tx))?.status as string | undefined) ?? null, resposta: rEquipe.resposta },
    rotina: { cancelar: cRotina === null ? null : String(cRotina), taxa: ((await taxaDe(pr.tx))?.status as string | undefined) ?? null, resposta: rRotina.resposta },
  };

  // ── reaplicar e o aplicar ──
  const reaplicar = { erro: await tentar(db, mig) };
  const aplicar = { erro1: await tentar(db, apl), erro2: await tentar(db, apl), registos: 0, nome: null as string | null };
  const reg = await db.unsafe(`select name from supabase_migrations.schema_migrations where version = '20261203000382'`);
  aplicar.registos = reg.length;
  aplicar.nome = (reg[0]?.name as string | undefined) ?? null;

  // ── T6: o rollback ──
  const daPendente = await montar(db, CASOS_0382[0]);
  await chamar(daPendente.c, AUTOR_0382, "equipe");
  const daVencida = await montar(db, CASOS_0382[1]);
  await chamar(daVencida.c, null, "rotina");
  const pagaDepois = await montar(db, CASOS_0382[0]);
  await chamar(pagaDepois.c, AUTOR_0382, "equipe");
  await webhookPago(db, pagaDepois.tx!);
  const outrosAntes = (await db.unsafe(`select 1 from public.contrato_eventos where tipo <> 'taxa_cancelada'`)).length;
  const erroRb = await tentar(db, rb);
  const st = async (tx: string | null) => (tx ? (((await db.unsafe(`select status from public.cobrancas_fechamento where id = $1`, [tx] as never[]))[0]?.status as string | undefined) ?? null) : null);
  const rollback = {
    erro: erroRb,
    daPendente: await st(daPendente.tx),
    daVencida: await st(daVencida.tx),
    pagaDepois: await st(pagaDepois.tx),
    eventosTaxa: (await db.unsafe(`select 1 from public.contrato_eventos where tipo = 'taxa_cancelada'`).catch(() => [] as never[])).length,
    outrosEventos: (await db.unsafe(`select 1 from public.contrato_eventos where tipo <> 'taxa_cancelada'`)).length - outrosAntes,
    funcaoSai: (await db.unsafe(`select 1 from pg_proc where proname = 'cancelar_taxa_de_cancelado'`)).length === 0,
    colunasSaem: (await db.unsafe(`select 1 from information_schema.columns where table_name = 'cobrancas_fechamento' and column_name in ('cancelada_em', 'cancelada_de')`)).length === 0,
    checkRecusaCancelado: await tentar(db, `update public.cobrancas_fechamento set status = 'cancelado' where id = $1`, [daPendente.tx] as never[]),
    checkEventoRecusa: await tentar(db, `insert into public.contrato_eventos (contrato_id, tipo) values ($1, 'taxa_cancelada')`, [daPendente.c] as never[]),
    registo: (await db.unsafe(`select 1 from supabase_migrations.schema_migrations where version = '20261203000382'`)).length,
  };

  return { migracao, casos, repetir, evento, eventoRotina, semPermissao, corrida: { pagoPrimeiro, canceladaPrimeiro }, caminhos, reaplicar, aplicar, rollback };
}

const SEM_PERMISSAO = /permission denied/;
const SEM_DEADLOCK = (s: string) => !/deadlock|erro/.test(s);
// O jsonb do Postgres reordena as chaves: compara-se o conteúdo, com as chaves por ordem (corrigido depois do produto, declarado).
const ordenado = (v: unknown): unknown => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, ordenado(x)])) : v);
const iguais = (a: unknown, b: unknown) => JSON.stringify(ordenado(a)) === JSON.stringify(ordenado(b));

/** Os casos e o que se espera de cada um (o mesmo quadro corre no laboratório, pela T1836, e no corredor local). */
export function conferir(p: ProvaDa0382): [string, boolean][] {
  const casos = CASOS_0382.map((c): [string, boolean] => {
    const r = p.casos[c.nome];
    const e = c.esperado;
    return [`T — ${c.nome}`, !!r && r.erro === null && r.resposta === e.resposta && r.taxa === e.taxa && r.de === e.de && r.eventos === e.eventos];
  });
  const ev = p.evento;
  const er = p.eventoRotina;
  const { pagoPrimeiro: pp, canceladaPrimeiro: cp } = p.corrida;
  return [
    ["a 0377 aplica-se", p.migracao.erro0377 === null],
    ["a 0380 aplica-se", p.migracao.erro0380 === null],
    ["a 0381 aplica-se", p.migracao.erro0381 === null],
    ["a 0382 aplica-se", p.migracao.erro0382 === null],
    ...casos,
    ["T1 — a primeira corrida cancela", p.repetir.primeira === "cancelada"],
    ["T1 — a segunda corrida devolve 'ja_cancelada'", p.repetir.segunda === "ja_cancelada"],
    ["T1 — um só evento", p.repetir.eventos === 1],
    ["T1 — a segunda corrida não muda cancelada_em", p.repetir.horaIgual],
    ["T3 — o evento leva o autor", ev.autor === AUTOR_0382],
    ["T3 — o evento leva a cobrança, o status de onde saiu e a origem", iguais(ev.dados, { cobranca: ev.cobranca, de: "pendente", origem: "equipe" })],
    ["T3 — o evento da rotina tem o autor vazio e a origem 'rotina'", er.autor === null && iguais(er.dados, { cobranca: er.cobranca, de: "vencido", origem: "rotina" })],
    ["T5 — authenticated não executa", SEM_PERMISSAO.test(p.semPermissao.auth ?? "")],
    ["T5 — anon não executa", SEM_PERMISSAO.test(p.semPermissao.anon ?? "")],
    ["T5 — a origem inválida recusa com 22023", /^22023 /.test(p.semPermissao.origemInvalida ?? "")],
    ["T2 — o pago chega primeiro: a função devolve 'paga' e a taxa fica paga", pp.webhook === "pagou" && pp.funcao === "paga" && pp.taxa === "pago"],
    ["T2 — o cancelamento chega primeiro: o pago entra por cima (dinheiro recebido)", cp.funcao === "cancelada" && cp.webhook === "pagou" && cp.taxa === "pago"],
    ["T2 — nenhum deadlock", [pp.funcao, pp.webhook, cp.funcao, cp.webhook].every(SEM_DEADLOCK)],
    ["T7 — pela equipe: o contrato cancela e a taxa pendente cancela-se", p.caminhos.equipe.cancelar === "cancelado" && p.caminhos.equipe.resposta === "cancelada" && p.caminhos.equipe.taxa === "cancelado"],
    ["T7 — pela rotina: o contrato morto cancela e a taxa vencida cancela-se", p.caminhos.rotina.cancelar === "true" && p.caminhos.rotina.resposta === "cancelada" && p.caminhos.rotina.taxa === "cancelado"],
    ["reaplicar", p.reaplicar.erro === null],
    ["aplicar 1", p.aplicar.erro1 === null],
    ["aplicar 2", p.aplicar.erro2 === null],
    ["aplicar regista uma vez", p.aplicar.registos === 1],
    ["aplicar com o nome", p.aplicar.nome === "0382_cancelar_taxa_de_cancelado_e1289"],
    ["T6 — rollback sem erro", p.rollback.erro === null],
    ["T6 — rollback: a cancelada de pendente volta a pendente", p.rollback.daPendente === "pendente"],
    ["T6 — rollback: a cancelada de vencida volta a vencida", p.rollback.daVencida === "vencido"],
    ["T6 — rollback: a paga depois do cancelamento fica paga", p.rollback.pagaDepois === "pago"],
    ["T6 — rollback: os eventos taxa_cancelada saem", p.rollback.eventosTaxa === 0],
    ["T6 — rollback: os outros eventos ficam", p.rollback.outrosEventos === 0],
    ["T6 — rollback: a função sai", p.rollback.funcaoSai],
    ["T6 — rollback: as colunas saem", p.rollback.colunasSaem],
    ["T6 — rollback: o check da 0058 volta (recusa 'cancelado')", /cobrancas_fechamento_status_check/.test(p.rollback.checkRecusaCancelado ?? "")],
    ["T6 — rollback: o check da 0380 volta (recusa 'taxa_cancelada')", /contrato_eventos_tipo_check/.test(p.rollback.checkEventoRecusa ?? "")],
    ["T6 — rollback: o registo sai", p.rollback.registo === 0],
  ];
}
