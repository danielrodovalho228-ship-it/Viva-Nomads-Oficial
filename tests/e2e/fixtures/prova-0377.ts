import postgres from "postgres";
import { randomBytes } from "node:crypto";

/*
  E1283 / 0377 (lotes 58, 60, 61 e 62; regra da casa: a trava que afirma comportamento é EXECUTADA num banco descartável)
  — a prova executada da 0377, no desenho das provas 0368/0376. Cria um BANCO descartável, monta as tabelas que a 0377
  toca NA FORMA DE ANTES (contrato_eventos com o check dos 13 tipos da 0368; contratos com o EXCLUDE da 0176 sobre o
  período ativo; pagamentos_bloco, caucao_acertos e cobrancas_fechamento com as colunas que a função lê) e corre lá a
  0377, o aplicar e o rollback de produção TAL COMO ESTÃO. No fim, o banco é apagado.
  Os casos:
   - aplica sem erro; os eventos que já existiam ficam iguais; os dois tipos novos entram; um tipo fora continua recusado;
   - cancelar_contrato_morto: sem dinheiro e com uma assinatura vazia (as duas vazias, só o dono, só a moradora) →
     cancelado, cancelado_por vazio, UM evento com o motivo; outra vez → false, nenhum evento a mais;
   - com as duas assinaturas → nunca; âncora no futuro → não; já não ativo → não;
   - com dinheiro → não toca: um pagamento não anulado, um acerto de caução, a taxa (comissao) PAGA; mas um pagamento
     ANULADO, a taxa pendente, a taxa vencida, e a taxa paga de OUTRA proposta não impedem (lote 62);
   - o EXCLUDE da 0176: um contrato novo no mesmo imóvel, dentro do período do morto, é recusado antes e aceite depois do
     cancelamento (o caso de 05/12 com 60 dias, ORDEM-DUET 1582);
   - quem não é o servidor (authenticated) não executa a função;
   - reaplica sem efeito; o aplicar regista-se uma vez;
   - rollback com um "contrato_cancelado" gravado → FALHA e nada muda; rollback limpo → a lista antiga volta e a função sai.
*/
const TIPOS_DE_ANTES = [
  "aditivo_proposto", "aditivo_aceito", "aditivo_recusado", "aditivo_expirado", "estadia_remarcada",
  "encerramento_pedido", "contrato_encerrado", "instrucoes_liberadas", "ocupantes_apagados",
  "convidado_adicionado", "convidado_removido", "convidados_apagados", "pagamento_anulado",
];
const FORMA_DE_ANTES = `
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
  delete from supabase_migrations.schema_migrations;
  create extension if not exists btree_gist;
  do $r$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role; end if;
  end $r$;
  drop function if exists public.cancelar_contrato_morto(uuid, timestamptz);
  drop function if exists public.remarcar_bloco_por_assinar(uuid, date, date);
  drop table if exists public.cobrancas_fechamento, public.caucao_acertos, public.pagamentos_bloco, public.contrato_eventos, public.contrato_blocos, public.contratos;
  create table public.contratos (
    id uuid primary key default gen_random_uuid(),
    property_id uuid not null,
    lead_id uuid,
    proposta_id uuid,
    status text not null default 'ativo' check (status in ('ativo','encerrado_em_acerto','concluido','encerrado_sem_renovacao','cancelado')),
    assinado_proprietario_em timestamptz,
    assinado_inquilino_em timestamptz,
    cancelado_por text check (cancelado_por is null or cancelado_por in ('proprietario', 'morador', 'admin', 'acordo')),
    periodo daterange
  );
  alter table public.contratos add constraint contratos_periodo_sem_sobreposicao
    exclude using gist (property_id with =, periodo with &&) where (status = 'ativo');
  create table public.contrato_blocos (
    id uuid primary key default gen_random_uuid(),
    contrato_id uuid not null references public.contratos(id) on delete cascade,
    numero_bloco int not null,
    inicio date,
    fim date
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
  create table public.pagamentos_bloco (
    id uuid primary key default gen_random_uuid(),
    contrato_id uuid not null references public.contratos(id) on delete cascade,
    anulado_em timestamptz
  );
  create table public.caucao_acertos (
    id uuid primary key default gen_random_uuid(),
    contrato_id uuid not null references public.contratos(id) on delete cascade
  );
  create table public.cobrancas_fechamento (
    id uuid primary key default gen_random_uuid(),
    lead_id uuid not null,
    tipo text not null,
    proposta_id uuid,
    status text not null default 'pendente' check (status in ('pendente', 'pago', 'vencido'))
  );
  grant usage on schema public to authenticated;
`;

type Contrato = { status: string; cancelado_por: string | null; eventos: number; motivo: string | null };
export type ProvaDa0377 = {
  migracao: { erro: string | null; eventosIguais: boolean; avisoEntra: string | null; canceladoEntra: string | null; foraDaLista: string | null };
  casos: Record<string, { resposta: boolean | null; erro: string | null; depois: Contrato }>;
  outraVez: { resposta: boolean | null; eventos: number };
  exclude: { antes: string | null; depois: string | null };
  semPermissao: string | null;
  reaplicar: { erro: string | null };
  aplicar: { erro1: string | null; erro2: string | null; registos: number; nome: string | null };
  rollbackComEvento: { erro: string | null; funcaoFica: boolean; canceladoAindaEntra: string | null };
  rollbackLimpo: { erro: string | null; funcaoSai: boolean; canceladoRecusado: string | null; registo: number };
  /** ORDEM-DUET 1595 (trava 4 da semente, opção i): remarcar_bloco_por_assinar. */
  remarcar: {
    porAssinar: { resposta: boolean | null; erro: string | null; bloco: string };
    umaAssinatura: { resposta: boolean | null; bloco: string };
    cancelado: { resposta: boolean | null; bloco: string };
    corrida: { resposta: boolean | null; erro: string | null; bloco: string; esperou: boolean };
    semPermissao: string | null;
  };
};

const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

/** Corre a 0377, o aplicar e o rollback (os arquivos de produção, sem mudar um carácter) num banco descartável. */
export async function provarA0377(urlDoServidor: string, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0377> {
  const banco = `prova_0377_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    URL_DO_BANCO = noBanco(urlDoServidor, banco);
    const db = postgres(URL_DO_BANCO, { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, migracao, aplicar, rollback);
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

let URL_DO_BANCO = "";
const noBancoDe = (_db: postgres.Sql) => URL_DO_BANCO;

async function osCasos(db: postgres.Sql, mig: string, apl: string, rb: string): Promise<ProvaDa0377> {
  const tentar = async (texto: string, params: unknown[] = []): Promise<string | null> => {
    try {
      await db.unsafe(texto, params as never[]);
      return null;
    } catch (e) {
      await db.unsafe("rollback").catch(() => undefined);
      return e instanceof Error ? e.message : String(e);
    }
  };
  const IMOVEL = "11111111-1111-4111-8111-000000000001";
  const LEAD = "22222222-2222-4222-8222-000000000001";
  const PROPOSTA = "33333333-3333-4333-8333-000000000001";
  const OUTRA = "33333333-3333-4333-8333-000000000002";
  let n = 0;
  /** Um contrato ativo num imóvel próprio (o EXCLUDE não interfere entre casos), de 28/11 a 26/01. */
  const contrato = async (o: { dono?: boolean; morador?: boolean; imovel?: string } = {}): Promise<string> => {
    n += 1;
    const imovel = o.imovel ?? `11111111-1111-4111-8111-${String(100 + n).padStart(12, "0")}`;
    const r = await db.unsafe(
      `insert into public.contratos (property_id, lead_id, proposta_id, assinado_proprietario_em, assinado_inquilino_em, periodo)
       values ($1, $2, $3, $4, $5, '[2026-11-28,2027-01-26]') returning id`,
      [imovel, LEAD, PROPOSTA, o.dono ? "2026-11-20T10:00:00Z" : null, o.morador ? "2026-11-20T10:00:00Z" : null] as never[],
    );
    return r[0].id as string;
  };
  const estado = async (id: string): Promise<Contrato> => {
    const c = (await db.unsafe(`select status, cancelado_por from public.contratos where id = $1`, [id] as never[]))[0];
    const ev = await db.unsafe(`select dados from public.contrato_eventos where contrato_id = $1 and tipo = 'contrato_cancelado'`, [id] as never[]);
    return { status: c.status as string, cancelado_por: (c.cancelado_por as string | null) ?? null, eventos: ev.length, motivo: (ev[0]?.dados?.motivo as string | undefined) ?? null };
  };
  const cancelar = async (id: string, ancora = "2026-11-28T18:00:00Z") => {
    try {
      const r = await db.unsafe(`select public.cancelar_contrato_morto($1, $2) as ok`, [id, ancora] as never[]);
      return { resposta: r[0].ok as boolean, erro: null };
    } catch (e) {
      return { resposta: null, erro: e instanceof Error ? e.message : String(e) };
    }
  };

  // ── a migração ──
  await db.unsafe(FORMA_DE_ANTES);
  const base = await contrato();
  for (const t of TIPOS_DE_ANTES) await db.unsafe(`insert into public.contrato_eventos (contrato_id, tipo, dados, criado_em) values ($1, $2, '{"de":"antes"}', '2026-11-01T12:00:00Z')`, [base, t] as never[]);
  const eventosAntes = JSON.stringify(await db.unsafe(`select to_jsonb(e) as l from public.contrato_eventos e order by tipo, id`));
  const erroMig = await tentar(mig);
  const migracao = {
    erro: erroMig,
    eventosIguais: JSON.stringify(await db.unsafe(`select to_jsonb(e) as l from public.contrato_eventos e order by tipo, id`)) === eventosAntes,
    avisoEntra: await tentar(`insert into public.contrato_eventos (contrato_id, tipo, dados) values ($1, 'assinatura_aviso_entrada', '{"papel":"morador"}')`, [base]),
    canceladoEntra: await tentar(`insert into public.contrato_eventos (contrato_id, tipo, dados) values ($1, 'contrato_cancelado', '{}')`, [base]),
    foraDaLista: await tentar(`insert into public.contrato_eventos (contrato_id, tipo, dados) values ($1, 'outro_tipo', '{}')`, [base]),
  };
  await db.unsafe(`delete from public.contrato_eventos where contrato_id = $1 and tipo in ('assinatura_aviso_entrada', 'contrato_cancelado')`, [base] as never[]);

  // ── a função ──
  const casos: ProvaDa0377["casos"] = {};
  const caso = async (nome: string, montar: (id: string) => Promise<unknown> = async () => undefined, o: Parameters<typeof contrato>[0] = {}, ancora?: string) => {
    const id = await contrato(o);
    await montar(id);
    const r = await cancelar(id, ancora);
    casos[nome] = { ...r, depois: await estado(id) };
    return id;
  };
  const semDinheiro = await caso("sem dinheiro, nenhuma assinatura");
  await caso("só o dono assinou", undefined, { dono: true });
  await caso("só a moradora assinou", undefined, { morador: true });
  await caso("as duas assinaram", undefined, { dono: true, morador: true });
  await caso("âncora no futuro", undefined, {}, "2099-01-01T00:00:00Z");
  await caso("já não ativo", (id) => db.unsafe(`update public.contratos set status = 'concluido' where id = $1`, [id] as never[]));
  await caso("pagamento não anulado", (id) => db.unsafe(`insert into public.pagamentos_bloco (contrato_id) values ($1)`, [id] as never[]));
  await caso("pagamento anulado", (id) => db.unsafe(`insert into public.pagamentos_bloco (contrato_id, anulado_em) values ($1, now())`, [id] as never[]));
  await caso("acerto de caução", (id) => db.unsafe(`insert into public.caucao_acertos (contrato_id) values ($1)`, [id] as never[]));
  const taxa = (status: string, proposta = PROPOSTA) => async () => {
    await db.unsafe(`delete from public.cobrancas_fechamento`);
    await db.unsafe(`insert into public.cobrancas_fechamento (lead_id, tipo, proposta_id, status) values ($1, 'comissao', $2, $3)`, [LEAD, proposta, status] as never[]);
  };
  await caso("taxa paga", taxa("pago"));
  await caso("taxa pendente", taxa("pendente"));
  await caso("taxa vencida", taxa("vencido"));
  await caso("taxa paga de outra proposta", taxa("pago", OUTRA));
  await db.unsafe(`delete from public.cobrancas_fechamento`);
  const outra = await cancelar(semDinheiro);
  const outraVez = { resposta: outra.resposta, eventos: (await estado(semDinheiro)).eventos };

  // ── o EXCLUDE da 0176: o caso de 05/12 com 60 dias, no mesmo imóvel do morto ──
  const morto = await contrato({ imovel: IMOVEL });
  const novo = `insert into public.contratos (property_id, lead_id, proposta_id, periodo) values ('${IMOVEL}', '${LEAD}', '${OUTRA}', '[2026-12-05,2027-02-02]')`;
  const antes = await tentar(novo);
  await cancelar(morto);
  const exclude = { antes, depois: await tentar(novo) };

  // ── ORDEM-DUET 1595: remarcar_bloco_por_assinar (a renovação da semente, com a condição na própria escrita) ──
  const comBloco = async (o: Parameters<typeof contrato>[0] = {}) => {
    const id = await contrato(o);
    await db.unsafe(`insert into public.contrato_blocos (contrato_id, numero_bloco, inicio, fim) values ($1, 1, '2026-11-28', '2027-01-26')`, [id] as never[]);
    return id;
  };
  const bloco = async (id: string) => {
    const r = (await db.unsafe(`select inicio::text || '..' || fim::text as b from public.contrato_blocos where contrato_id = $1 and numero_bloco = 1`, [id] as never[]))[0];
    return r.b as string;
  };
  const remarcar = async (id: string) => {
    try {
      const r = await db.unsafe(`select public.remarcar_bloco_por_assinar($1, '2026-12-11', '2027-02-08') as ok`, [id] as never[]);
      return { resposta: r[0].ok as boolean, erro: null };
    } catch (e) {
      return { resposta: null, erro: e instanceof Error ? e.message : String(e) };
    }
  };
  const livre = await comBloco();
  const rLivre = await remarcar(livre);
  const meio = await comBloco({ dono: true });
  const rMeio = await remarcar(meio);
  const cancel = await comBloco();
  await db.unsafe(`update public.contratos set status = 'cancelado' where id = $1`, [cancel] as never[]);
  const rCancel = await remarcar(cancel);
  // A corrida: outra ligação assina e ainda não confirmou; a remarcação espera pela linha e, depois, já vê a assinatura.
  const corridaId = await comBloco();
  const segunda = postgres(noBancoDe(db), { max: 1, onnotice: () => undefined });
  let esperou = false;
  let rCorrida: { resposta: boolean | null; erro: string | null } = { resposta: null, erro: null };
  try {
    await segunda.unsafe("begin");
    await segunda.unsafe(`update public.contratos set assinado_inquilino_em = now() where id = $1`, [corridaId] as never[]);
    const pendente = remarcar(corridaId);
    const ganhou = await Promise.race([pendente.then(() => "remarcou"), new Promise((r) => setTimeout(() => r("esperou"), 400))]);
    esperou = ganhou === "esperou";
    await segunda.unsafe("commit");
    rCorrida = await pendente;
  } finally {
    await segunda.end();
  }
  const remarcarR = {
    porAssinar: { ...rLivre, bloco: await bloco(livre) },
    umaAssinatura: { resposta: rMeio.resposta, bloco: await bloco(meio) },
    cancelado: { resposta: rCancel.resposta, bloco: await bloco(cancel) },
    corrida: { ...rCorrida, bloco: await bloco(corridaId), esperou },
    semPermissao: await tentar(`set local role authenticated; select public.remarcar_bloco_por_assinar('${livre}', '2026-12-11', '2027-02-08');`).then(async (e) => {
      await db.unsafe("reset role").catch(() => undefined);
      return e;
    }),
  };

  const semPermissao = await tentar(`set local role authenticated; select public.cancelar_contrato_morto('${semDinheiro}', now());`).then(async (e) => {
    await db.unsafe("reset role").catch(() => undefined);
    return e;
  });
  const reaplicar = { erro: await tentar(mig) };
  const erro1 = await tentar(apl);
  const erro2 = await tentar(apl);
  const reg = await db.unsafe(`select name from supabase_migrations.schema_migrations where version = '20261201000377'`);
  const aplicar = { erro1, erro2, registos: reg.length, nome: (reg[0]?.name as string | undefined) ?? null };

  const temFuncao = async () => (await db.unsafe(`select count(*)::int as n from pg_proc where proname in ('cancelar_contrato_morto', 'remarcar_bloco_por_assinar')`))[0].n === 2;
  const erroRb1 = await tentar(rb);
  const rollbackComEvento = {
    erro: erroRb1,
    funcaoFica: await temFuncao(),
    canceladoAindaEntra: await tentar(`insert into public.contrato_eventos (contrato_id, tipo, dados) values ($1, 'contrato_cancelado', '{}')`, [base]),
  };
  await db.unsafe(`delete from public.contrato_eventos where tipo in ('assinatura_aviso_entrada', 'contrato_cancelado')`);
  const erroRb2 = await tentar(rb);
  const rollbackLimpo = {
    erro: erroRb2,
    funcaoSai: (await db.unsafe(`select count(*)::int as n from pg_proc where proname in ('cancelar_contrato_morto', 'remarcar_bloco_por_assinar')`))[0].n === 0,
    canceladoRecusado: await tentar(`insert into public.contrato_eventos (contrato_id, tipo, dados) values ($1, 'contrato_cancelado', '{}')`, [base]),
    registo: (await db.unsafe(`select count(*)::int as n from supabase_migrations.schema_migrations where version = '20261201000377'`))[0].n as number,
  };
  return { migracao, casos, outraVez, exclude, semPermissao, reaplicar, aplicar, rollbackComEvento, rollbackLimpo, remarcar: remarcarR };
}
