import postgres from "postgres";
import { randomBytes } from "node:crypto";

/*
  E1260 / 0380 (ORDENS-DUET 1639 e 1641, D1–D5; regra da casa: a trava que afirma comportamento é EXECUTADA num banco
  descartável) — a prova executada da 0380. Cria um BANCO descartável, monta as tabelas que a 0380 toca NA FORMA DE ANTES
  (contrato_encerramento_pedidos da 0198 — os três estados e o índice de um aberto; contrato_eventos com o check dos 15
  tipos da 0377; contratos com os estados de hoje) e corre lá a 0380, o aplicar e o rollback de produção TAL COMO ESTÃO.
  No fim, o banco é apagado.
  Os casos:
   - aplica sem erro; os pedidos e os eventos que já existiam ficam iguais; os estados "sem_efeito" e "arquivado" entram,
     um estado fora continua recusado; os dois tipos de evento novos entram;
   - D1 encerrar_contrato com o pedido: contrato ativo → 'encerrado' (contrato em acerto com a hora, pedido concluído com
     a hora); contrato já não ativo → 'sem_efeito' (nada no contrato; o pedido sem efeito com o estado em que o contrato
     estava e um evento); pedido já resolvido → 'ja_resolvido' (nada muda); pedido de outro contrato → 'nao_encontrado';
   - D1 sem pedido (a jornada de teste): contrato ativo → 'encerrado'; já não ativo → 'sem_efeito' (nada muda);
   - D3 o gatilho: o contrato que sai de ativo por OUTRO caminho (o ciclo diário, um update direto) leva o pedido aberto ou
     em condução a sem efeito, com o motivo e um evento; o pedido concluído não muda; ativo → ativo não toca; o pedido
     concluído pelo encerrar_contrato não é tocado pelo gatilho (fica concluído);
   - D2 o índice de um aberto: com o pedido sem efeito ou arquivado, entra um pedido novo para o mesmo contrato;
   - D4 arquivar_pedidos_encerramento_parados: aberto ou em condução com a última atualização há 90 dias ou mais →
     arquivado, com o motivo e o evento com o texto aprovado; 89 dias → não; o concluído antigo → não; devolve quantos;
   - quem não é o servidor (authenticated) não executa as funções;
   - reaplica sem efeito; o aplicar regista-se uma vez com o nome certo;
   - rollback com um pedido sem efeito gravado → FALHA e nada muda; rollback limpo → a forma de antes volta.
*/
const TIPOS_DE_ANTES = [
  "aditivo_proposto", "aditivo_aceito", "aditivo_recusado", "aditivo_expirado", "estadia_remarcada",
  "encerramento_pedido", "contrato_encerrado", "instrucoes_liberadas", "ocupantes_apagados",
  "convidado_adicionado", "convidado_removido", "convidados_apagados", "pagamento_anulado",
  "assinatura_aviso_entrada", "contrato_cancelado",
];
const FORMA_DE_ANTES = `
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
  delete from supabase_migrations.schema_migrations;
  do $r$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  end $r$;
  drop function if exists public.encerrar_contrato(uuid, uuid);
  drop function if exists public.arquivar_pedidos_encerramento_parados(timestamptz);
  drop function if exists public.pedido_encerramento_sem_efeito_no_contrato() cascade;
  drop table if exists public.contrato_encerramento_pedidos, public.contrato_eventos, public.contratos;
  create table public.contratos (
    id uuid primary key default gen_random_uuid(),
    status text not null default 'ativo' check (status in ('ativo','encerrado_em_acerto','concluido','encerrado_sem_renovacao','cancelado')),
    encerrado_em timestamptz,
    -- E1289 (P10): as duas assinaturas (assinadas por omissão), para a 0381 poder re-provar a 0380 sobre este banco.
    assinado_proprietario_em timestamptz default now(),
    assinado_inquilino_em timestamptz default now()
  );
  create table public.contrato_eventos (
    id uuid primary key default gen_random_uuid(),
    contrato_id uuid not null references public.contratos(id) on delete cascade,
    tipo text not null,
    autor_id uuid,
    dados jsonb not null default '{}',
    criado_em timestamptz not null default now()
  );
  alter table public.contrato_eventos add constraint contrato_eventos_tipo_check check (tipo in (${TIPOS_DE_ANTES.map((t) => `'${t}'`).join(", ")}));
  create table public.contrato_encerramento_pedidos (
    id uuid primary key default gen_random_uuid(),
    contrato_id uuid not null references public.contratos(id) on delete cascade,
    pedido_por uuid not null,
    papel text not null check (papel in ('proprietario', 'inquilino')),
    motivo text not null check (motivo in ('mudanca_planos_morador', 'imovel_indisponivel', 'problema_no_imovel', 'acordo_entre_partes', 'outro')),
    texto text check (texto is null or char_length(texto) <= 1000),
    status text not null default 'aberto' check (status in ('aberto', 'em_conducao', 'concluido')),
    criado_em timestamptz not null default now(),
    atualizado_em timestamptz not null default now(),
    check (motivo <> 'outro' or char_length(btrim(coalesce(texto, ''))) >= 5)
  );
  create index if not exists contrato_encerramento_abertos on public.contrato_encerramento_pedidos (status, criado_em desc);
  create unique index if not exists contrato_encerramento_um_aberto on public.contrato_encerramento_pedidos (contrato_id) where status <> 'concluido';
  grant usage on schema public to authenticated;
`;

type Pedido = { status: string; resolvido_motivo: string | null; resolvido_em: boolean };
type Contrato = { status: string; encerrado_em: boolean };
type Caso = { resposta: string | null; erro: string | null; contrato: Contrato; pedido: Pedido | null; eventos: string[] };
export type ProvaDa0380 = {
  migracao: { erro: string | null; pedidosIguais: boolean; eventosIguais: boolean; semEfeitoEntra: string | null; arquivadoEntra: string | null; foraDaLista: string | null; eventoSemEfeitoEntra: string | null; eventoArquivadoEntra: string | null };
  casos: Record<string, Caso>;
  gatilho: Record<string, Caso>;
  indice: { depoisDeSemEfeito: string | null; depoisDeArquivado: string | null; doisAbertos: string | null };
  arquivar: { quantos: number | null; erro: string | null; estados: Record<string, string>; motivo: string | null; textoDoEvento: string | null; eventos: number };
  semPermissao: { encerrar: string | null; arquivar: string | null };
  reaplicar: { erro: string | null };
  aplicar: { erro1: string | null; erro2: string | null; registos: number; nome: string | null };
  rollbackComSemEfeito: { erro: string | null; funcaoFica: boolean };
  rollbackLimpo: { erro: string | null; funcaoSai: boolean; gatilhoSai: boolean; semEfeitoRecusado: string | null; colunasSaem: boolean; registo: number };
};

const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

/** Corre a 0380, o aplicar e o rollback (os arquivos de produção, sem mudar um carácter) num banco descartável. */
/**
 * `depois` (E1289, P10): uma migração seguinte (a 0381) corrida logo a seguir à 0380 — os casos D1–D4 e as permissões
 * correm então sobre a função refeita (a 0381 re-prova a 0380). O reaplicar, o aplicar e o rollback continuam os da 0380.
 */
export async function provarA0380(urlDoServidor: string, migracao: string, aplicar: string, rollback: string, depois?: string): Promise<ProvaDa0380> {
  const banco = `prova_0380_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const db = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, migracao, aplicar, rollback, depois);
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

async function osCasos(db: postgres.Sql, mig: string, apl: string, rb: string, depois?: string): Promise<ProvaDa0380> {
  const tentar = async (texto: string, params: unknown[] = []): Promise<string | null> => {
    try {
      await db.unsafe(texto, params as never[]);
      return null;
    } catch (e) {
      await db.unsafe("rollback").catch(() => undefined);
      return e instanceof Error ? e.message : String(e);
    }
  };
  const PESSOA = "44444444-4444-4444-8444-000000000001";
  const contrato = async (status = "ativo"): Promise<string> => (await db.unsafe(`insert into public.contratos (status) values ($1) returning id`, [status] as never[]))[0].id as string;
  const pedido = async (c: string, status = "aberto", atualizado = "now()"): Promise<string> =>
    (await db.unsafe(`insert into public.contrato_encerramento_pedidos (contrato_id, pedido_por, papel, motivo, status, atualizado_em) values ($1, $2, 'inquilino', 'acordo_entre_partes', $3, ${atualizado}) returning id`, [c, PESSOA, status] as never[]))[0].id as string;
  const estado = async (c: string, p: string | null): Promise<Omit<Caso, "resposta" | "erro">> => {
    const k = (await db.unsafe(`select status, encerrado_em from public.contratos where id = $1`, [c] as never[]))[0];
    const q = p ? (await db.unsafe(`select status, resolvido_motivo, resolvido_em from public.contrato_encerramento_pedidos where id = $1`, [p] as never[]))[0] : null;
    const ev = await db.unsafe(`select tipo from public.contrato_eventos where contrato_id = $1 order by criado_em, tipo`, [c] as never[]);
    return {
      contrato: { status: k.status as string, encerrado_em: k.encerrado_em != null },
      pedido: q ? { status: q.status as string, resolvido_motivo: (q.resolvido_motivo as string | null) ?? null, resolvido_em: q.resolvido_em != null } : null,
      eventos: ev.map((e) => e.tipo as string),
    };
  };
  const encerrar = async (c: string, p: string | null) => {
    try {
      const r = await db.unsafe(`select public.encerrar_contrato($1, $2) as r`, [c, p] as never[]);
      return { resposta: r[0].r as string, erro: null };
    } catch (e) {
      await db.unsafe("rollback").catch(() => undefined);
      return { resposta: null, erro: e instanceof Error ? e.message : String(e) };
    }
  };

  // ── a migração ──
  await db.unsafe(FORMA_DE_ANTES);
  const base = await contrato();
  await pedido(base, "concluido");
  for (const t of TIPOS_DE_ANTES) await db.unsafe(`insert into public.contrato_eventos (contrato_id, tipo, dados, criado_em) values ($1, $2, '{"de":"antes"}', '2026-11-01T12:00:00Z')`, [base, t] as never[]);
  const ler = async (t: string) => JSON.stringify(await db.unsafe(`select to_jsonb(x) as l from public.${t} x order by id`));
  const pedidosAntes = await ler("contrato_encerramento_pedidos");
  const eventosAntes = await ler("contrato_eventos");
  const erroMig = (await tentar(mig)) ?? (depois ? await tentar(depois) : null);
  const pedidosDepois = JSON.parse(await ler("contrato_encerramento_pedidos")) as { l: Record<string, unknown> }[];
  const semColunasNovas = JSON.stringify(pedidosDepois.map((x) => ({ l: Object.fromEntries(Object.entries(x.l).filter(([k]) => k !== "resolvido_motivo" && k !== "resolvido_em")) })));
  const tmp = await contrato("cancelado");
  const migracao = {
    erro: erroMig,
    pedidosIguais: semColunasNovas === pedidosAntes,
    eventosIguais: (await ler("contrato_eventos")) === eventosAntes,
    semEfeitoEntra: await tentar(`insert into public.contrato_encerramento_pedidos (contrato_id, pedido_por, papel, motivo, status) values ($1, $2, 'inquilino', 'acordo_entre_partes', 'sem_efeito')`, [tmp, PESSOA]),
    arquivadoEntra: await tentar(`insert into public.contrato_encerramento_pedidos (contrato_id, pedido_por, papel, motivo, status) values ($1, $2, 'inquilino', 'acordo_entre_partes', 'arquivado')`, [tmp, PESSOA]),
    foraDaLista: await tentar(`insert into public.contrato_encerramento_pedidos (contrato_id, pedido_por, papel, motivo, status) values ($1, $2, 'inquilino', 'acordo_entre_partes', 'cancelado')`, [tmp, PESSOA]),
    eventoSemEfeitoEntra: await tentar(`insert into public.contrato_eventos (contrato_id, tipo) values ($1, 'encerramento_sem_efeito')`, [tmp]),
    eventoArquivadoEntra: await tentar(`insert into public.contrato_eventos (contrato_id, tipo) values ($1, 'encerramento_arquivado')`, [tmp]),
  };
  await db.unsafe(`delete from public.contratos where id = $1`, [tmp] as never[]);

  // ── D1: encerrar_contrato ──
  const casos: ProvaDa0380["casos"] = {};
  const caso = async (nome: string, c: string, p: string | null, alvo = c) => {
    const r = await encerrar(alvo, p);
    casos[nome] = { ...r, ...(await estado(c, p)) };
  };
  {
    const c = await contrato();
    await caso("pedido aberto, contrato ativo", c, await pedido(c));
  }
  {
    const c = await contrato();
    await caso("pedido em condução, contrato ativo", c, await pedido(c, "em_conducao"));
  }
  for (const st of ["encerrado_sem_renovacao", "cancelado", "encerrado_em_acerto"]) {
    const c = await contrato();
    const p = await pedido(c);
    await db.unsafe(`alter table public.contratos disable trigger user`).catch(() => undefined);
    await db.unsafe(`update public.contratos set status = $1 where id = $2`, [st, c] as never[]);
    await db.unsafe(`alter table public.contratos enable trigger user`).catch(() => undefined);
    await caso(`contrato já ${st}`, c, p);
  }
  {
    const c = await contrato();
    await caso("pedido já concluído", c, await pedido(c, "concluido"));
  }
  {
    const c = await contrato();
    const outro = await contrato();
    await caso("pedido de outro contrato", c, await pedido(outro), c);
  }
  {
    const c = await contrato();
    await caso("sem pedido, contrato ativo", c, null);
  }
  {
    const c = await contrato("encerrado_sem_renovacao");
    await caso("sem pedido, contrato já encerrado", c, null);
  }
  {
    const c = await contrato();
    const p = await pedido(c);
    const r = await encerrar(c, null);
    casos["sem pedido, com um pedido aberto no contrato"] = { ...r, ...(await estado(c, p)) };
  }
  {
    const c = await contrato();
    const p = await pedido(c);
    await encerrar(c, p);
    const r = await encerrar(c, p);
    casos["outra vez o mesmo pedido"] = { ...r, ...(await estado(c, p)) };
  }

  // ── D3: o gatilho ──
  const gatilho: ProvaDa0380["gatilho"] = {};
  for (const [nome, inicial, novo] of [
    ["ciclo diário: ativo → encerrado_sem_renovacao, pedido aberto", "aberto", "encerrado_sem_renovacao"],
    ["contrato morto: ativo → cancelado, pedido em condução", "em_conducao", "cancelado"],
    ["ativo → encerrado_sem_renovacao, pedido concluído", "concluido", "encerrado_sem_renovacao"],
    ["ativo → ativo, pedido aberto", "aberto", "ativo"],
  ] as const) {
    const c = await contrato();
    const p = await pedido(c, inicial);
    const erro = await tentar(`update public.contratos set status = $1 where id = $2`, [novo, c]);
    gatilho[nome] = { resposta: null, erro, ...(await estado(c, p)) };
  }

  // ── D2: o índice de um aberto ──
  const indice = { depoisDeSemEfeito: null as string | null, depoisDeArquivado: null as string | null, doisAbertos: null as string | null };
  {
    const c = await contrato();
    await pedido(c, "sem_efeito");
    indice.depoisDeSemEfeito = await tentar(`insert into public.contrato_encerramento_pedidos (contrato_id, pedido_por, papel, motivo) values ($1, $2, 'inquilino', 'acordo_entre_partes')`, [c, PESSOA]);
    const d = await contrato();
    await pedido(d, "arquivado");
    indice.depoisDeArquivado = await tentar(`insert into public.contrato_encerramento_pedidos (contrato_id, pedido_por, papel, motivo) values ($1, $2, 'inquilino', 'acordo_entre_partes')`, [d, PESSOA]);
    indice.doisAbertos = await tentar(`insert into public.contrato_encerramento_pedidos (contrato_id, pedido_por, papel, motivo) values ($1, $2, 'inquilino', 'acordo_entre_partes')`, [d, PESSOA]);
  }

  // ── D4: o arquivamento ──
  const AGORA = "2026-12-02T12:00:00Z";
  const alvos: Record<string, { c: string; p: string }> = {};
  for (const [nome, status, quando] of [
    ["aberto há 90 dias", "aberto", "'2026-09-03T12:00:00Z'"],
    ["aberto há 120 dias", "aberto", "'2026-08-04T12:00:00Z'"],
    ["em condução há 91 dias", "em_conducao", "'2026-09-02T12:00:00Z'"],
    ["aberto há 89 dias", "aberto", "'2026-09-04T12:00:00Z'"],
    ["concluído há 200 dias", "concluido", "'2026-05-16T12:00:00Z'"],
  ] as const) {
    const c = await contrato();
    alvos[nome] = { c, p: await pedido(c, status, quando) };
  }
  let quantos: number | null = null;
  let erroArq: string | null = null;
  try {
    quantos = Number((await db.unsafe(`select public.arquivar_pedidos_encerramento_parados($1) as n`, [AGORA] as never[]))[0].n);
  } catch (e) {
    erroArq = e instanceof Error ? e.message : String(e);
  }
  const estados: Record<string, string> = {};
  for (const [nome, { p }] of Object.entries(alvos)) estados[nome] = (await db.unsafe(`select status from public.contrato_encerramento_pedidos where id = $1`, [p] as never[]))[0].status as string;
  const arq = (await db.unsafe(`select resolvido_motivo from public.contrato_encerramento_pedidos where id = $1`, [alvos["aberto há 90 dias"].p] as never[]).catch(() => [] as never[]))[0];
  const evArq = await db.unsafe(`select dados from public.contrato_eventos where tipo = 'encerramento_arquivado'`).catch(() => [] as never[]);
  const arquivar = {
    quantos,
    erro: erroArq,
    estados,
    motivo: (arq?.resolvido_motivo as string | undefined) ?? null,
    textoDoEvento: ((evArq[0] as { dados?: { texto?: string } } | undefined)?.dados?.texto as string | undefined) ?? null,
    eventos: evArq.length,
  };

  // ── permissões ──
  const comoPessoa = async (sql: string, params: unknown[]) =>
    tentar(`begin; set local role authenticated; ${sql}; commit;`.replace("$1", `'${params[0]}'`).replace("$2", params[1] === null ? "null" : `'${params[1]}'`));
  const cPerm = await contrato();
  const semPermissao = {
    encerrar: await comoPessoa(`select public.encerrar_contrato($1, $2)`, [cPerm, null]),
    arquivar: await comoPessoa(`select public.arquivar_pedidos_encerramento_parados($1)`, [AGORA, null]),
  };

  // ── reaplicar e o aplicar ──
  const reaplicar = { erro: await tentar(mig) };
  const aplicar = { erro1: await tentar(apl), erro2: await tentar(apl), registos: 0, nome: null as string | null };
  const reg = await db.unsafe(`select name from supabase_migrations.schema_migrations where version = '20261202000380'`);
  aplicar.registos = reg.length;
  aplicar.nome = (reg[0]?.name as string | undefined) ?? null;

  // ── rollback ──
  const existeFuncao = async () => (await db.unsafe(`select 1 from pg_proc where proname = 'encerrar_contrato'`)).length > 0;
  const rollbackComSemEfeito = { erro: await tentar(rb), funcaoFica: false };
  rollbackComSemEfeito.funcaoFica = await existeFuncao();
  await db.unsafe(`delete from public.contrato_encerramento_pedidos where status in ('sem_efeito', 'arquivado')`);
  await db.unsafe(`delete from public.contrato_eventos where tipo in ('encerramento_sem_efeito', 'encerramento_arquivado')`);
  const erroRb = await tentar(rb);
  const cRb = await contrato("cancelado");
  const rollbackLimpo = {
    erro: erroRb,
    funcaoSai: !(await existeFuncao()) && (await db.unsafe(`select 1 from pg_proc where proname = 'arquivar_pedidos_encerramento_parados'`)).length === 0,
    gatilhoSai: (await db.unsafe(`select 1 from pg_trigger where tgname = 'trg_pedido_encerramento_sem_efeito'`)).length === 0,
    semEfeitoRecusado: await tentar(`insert into public.contrato_encerramento_pedidos (contrato_id, pedido_por, papel, motivo, status) values ($1, $2, 'inquilino', 'acordo_entre_partes', 'sem_efeito')`, [cRb, PESSOA]),
    colunasSaem: (await db.unsafe(`select 1 from information_schema.columns where table_name = 'contrato_encerramento_pedidos' and column_name in ('resolvido_motivo', 'resolvido_em')`)).length === 0,
    registo: (await db.unsafe(`select 1 from supabase_migrations.schema_migrations where version = '20261202000380'`)).length,
  };

  return { migracao, casos, gatilho, indice, arquivar, semPermissao, reaplicar, aplicar, rollbackComSemEfeito, rollbackLimpo };
}

export const SEM_PERMISSAO = /permission denied/;
export const MOTIVO_OUTRO_CAMINHO = "o contrato foi encerrado por outro caminho";
export const TEXTO_ARQUIVADO = "Pedido de encerramento arquivado: 90 dias sem andamento na Central.";

/** Os casos e o que se espera de cada um (o mesmo quadro corre no laboratório, pelo T1834, e no corredor local). */
export function conferir(p: ProvaDa0380): [string, boolean][] {
  const c = p.casos;
  const g = p.gatilho;
  const semEfeito = (n: string, st: string) => c[n]?.resposta === "sem_efeito" && c[n].contrato.status === st && c[n].pedido?.status === "sem_efeito" && c[n].pedido?.resolvido_motivo === `o contrato já não estava ativo: ${st}` && !!c[n].pedido?.resolvido_em && c[n].eventos.join() === "encerramento_sem_efeito";
  return [
    ["migração sem erro", p.migracao.erro === null],
    ["pedidos de antes iguais", p.migracao.pedidosIguais],
    ["eventos de antes iguais", p.migracao.eventosIguais],
    ["sem_efeito entra", p.migracao.semEfeitoEntra === null],
    ["arquivado entra", p.migracao.arquivadoEntra === null],
    ["estado fora recusado", /check/.test(p.migracao.foraDaLista ?? "")],
    ["evento sem efeito entra", p.migracao.eventoSemEfeitoEntra === null],
    ["evento arquivado entra", p.migracao.eventoArquivadoEntra === null],
    ...(["pedido aberto, contrato ativo", "pedido em condução, contrato ativo"] as const).map((n): [string, boolean] => [
      `${n}: encerra e conclui na mesma transação`,
      c[n]?.resposta === "encerrado" && c[n].contrato.status === "encerrado_em_acerto" && c[n].contrato.encerrado_em && c[n].pedido?.status === "concluido" && !!c[n].pedido?.resolvido_em && c[n].eventos.length === 0,
    ]),
    ["contrato já encerrado_sem_renovacao: sem efeito", semEfeito("contrato já encerrado_sem_renovacao", "encerrado_sem_renovacao")],
    ["contrato já cancelado: sem efeito", semEfeito("contrato já cancelado", "cancelado")],
    ["contrato já encerrado_em_acerto: sem efeito", semEfeito("contrato já encerrado_em_acerto", "encerrado_em_acerto")],
    ["pedido já concluído: ja_resolvido, nada muda", c["pedido já concluído"]?.resposta === "ja_resolvido" && c["pedido já concluído"].contrato.status === "ativo" && c["pedido já concluído"].pedido?.status === "concluido"],
    ["pedido de outro contrato: nao_encontrado, nada muda", c["pedido de outro contrato"]?.resposta === "nao_encontrado" && c["pedido de outro contrato"].contrato.status === "ativo"],
    ["sem pedido, ativo: encerra", c["sem pedido, contrato ativo"]?.resposta === "encerrado" && c["sem pedido, contrato ativo"].contrato.status === "encerrado_em_acerto" && c["sem pedido, contrato ativo"].contrato.encerrado_em],
    ["sem pedido, já encerrado: sem efeito, nada muda", c["sem pedido, contrato já encerrado"]?.resposta === "sem_efeito" && c["sem pedido, contrato já encerrado"].contrato.status === "encerrado_sem_renovacao" && !c["sem pedido, contrato já encerrado"].contrato.encerrado_em && c["sem pedido, contrato já encerrado"].eventos.length === 0],
    [
      "sem pedido, com pedido aberto: o gatilho fecha o pedido (outro caminho)",
      c["sem pedido, com um pedido aberto no contrato"]?.resposta === "encerrado" && c["sem pedido, com um pedido aberto no contrato"].pedido?.status === "sem_efeito" && c["sem pedido, com um pedido aberto no contrato"].pedido?.resolvido_motivo === MOTIVO_OUTRO_CAMINHO && c["sem pedido, com um pedido aberto no contrato"].eventos.join() === "encerramento_sem_efeito",
    ],
    ["outra vez o mesmo pedido: ja_resolvido", c["outra vez o mesmo pedido"]?.resposta === "ja_resolvido" && c["outra vez o mesmo pedido"].pedido?.status === "concluido"],
    ...(["ciclo diário: ativo → encerrado_sem_renovacao, pedido aberto", "contrato morto: ativo → cancelado, pedido em condução"] as const).map((n): [string, boolean] => [
      `gatilho — ${n}: sem efeito`,
      g[n]?.erro === null && g[n].pedido?.status === "sem_efeito" && g[n].pedido?.resolvido_motivo === MOTIVO_OUTRO_CAMINHO && !!g[n].pedido?.resolvido_em && g[n].eventos.join() === "encerramento_sem_efeito",
    ]),
    ["gatilho — pedido concluído não muda", g["ativo → encerrado_sem_renovacao, pedido concluído"]?.pedido?.status === "concluido" && g["ativo → encerrado_sem_renovacao, pedido concluído"].eventos.length === 0],
    ["gatilho — ativo → ativo não toca", g["ativo → ativo, pedido aberto"]?.pedido?.status === "aberto" && g["ativo → ativo, pedido aberto"].eventos.length === 0],
    ["índice: pedido novo depois do sem efeito", p.indice.depoisDeSemEfeito === null],
    ["índice: pedido novo depois do arquivado", p.indice.depoisDeArquivado === null],
    ["índice: dois abertos recusados", /contrato_encerramento_um_aberto/.test(p.indice.doisAbertos ?? "")],
    ["arquivar sem erro", p.arquivar.erro === null],
    ["arquivar devolve 3", p.arquivar.quantos === 3],
    ["90 dias: arquivado", p.arquivar.estados["aberto há 90 dias"] === "arquivado"],
    ["120 dias: arquivado", p.arquivar.estados["aberto há 120 dias"] === "arquivado"],
    ["em condução 91 dias: arquivado", p.arquivar.estados["em condução há 91 dias"] === "arquivado"],
    ["89 dias: não", p.arquivar.estados["aberto há 89 dias"] === "aberto"],
    ["concluído antigo: não", p.arquivar.estados["concluído há 200 dias"] === "concluido"],
    ["arquivado: o motivo", p.arquivar.motivo === "90 dias sem andamento na Central"],
    ["arquivado: o texto do evento", p.arquivar.textoDoEvento === TEXTO_ARQUIVADO && p.arquivar.eventos === 3],
    ["authenticated não encerra", SEM_PERMISSAO.test(p.semPermissao.encerrar ?? "")],
    ["authenticated não arquiva", SEM_PERMISSAO.test(p.semPermissao.arquivar ?? "")],
    ["reaplicar", p.reaplicar.erro === null],
    ["aplicar 1", p.aplicar.erro1 === null],
    ["aplicar 2", p.aplicar.erro2 === null],
    ["aplicar regista uma vez", p.aplicar.registos === 1],
    ["aplicar com o nome", p.aplicar.nome === "0380_pedido_encerramento_e1260"],
    ["rollback com sem efeito falha", /check/.test(p.rollbackComSemEfeito.erro ?? "") && p.rollbackComSemEfeito.funcaoFica],
    ["rollback limpo sem erro", p.rollbackLimpo.erro === null],
    ["rollback: as funções saem", p.rollbackLimpo.funcaoSai],
    ["rollback: o gatilho sai", p.rollbackLimpo.gatilhoSai],
    ["rollback: sem_efeito recusado de novo", /check/.test(p.rollbackLimpo.semEfeitoRecusado ?? "")],
    ["rollback: as colunas saem", p.rollbackLimpo.colunasSaem],
    ["rollback: o registo sai", p.rollbackLimpo.registo === 0],
  ];
}

