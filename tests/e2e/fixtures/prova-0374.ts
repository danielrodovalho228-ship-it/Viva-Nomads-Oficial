import postgres from "postgres";
import { randomBytes } from "node:crypto";
import { FORMA_DE_ANTES as FORMA_DA_0372 } from "./prova-0372.ts";

/*
  E1261 PR 3 / 0374 (ESPEC-E1261 v21, secções 5.2, 6 e 10.5; PRONTIDAO-E1261-PR3-v7, secção 4; lotes 28, 29 e 31; regra da
  casa: a trava que afirma comportamento é EXECUTADA num banco descartável) — a prova executada da 0374, no desenho da 0373.
  A forma de antes é a da prova da 0372 com a 0372 e a 0373 aplicadas por cima (a produção de hoje), mais as tabelas dos
  documentos com as regras que a 0074, a 0175 e a 0216 lhes deixaram. Corre lá a 0374, o aplicar e o rollback de produção
  TAL COMO ESTÃO, e as quatro funções e a guarda da retirada de verdade:
   - APLICA: sem erro; as linhas ficam iguais; as colunas novas nascem vazias; reaplica sem efeito;
   - AS REGRAS: uma proposta aberta de cada vez; o fim inteiro ou nada; o resultado com documento; um arquivamento aberto;
     o número do dossiê e a marca únicos; o DOS no contador e no registo; o termo do encerramento, um por contrato, e a
     fila das falhas que o conhece;
   - AS FUNÇÕES: propor, a segunda proposta (F21), recusar e propor num só passo (F12), aceitar a própria (F13), o aceite
     (F22), depois do fim (F24), a proposta já respondida (F25), o resultado sem documento (F14), com proposta aberta (F26),
     arquivada (F15), o arquivamento aos 90 dias de Brasília e não aos 89, a retomada por uma proposta (F7), o movimento
     que limpa o aviso dos 83 dias (F6, F37), sem disputa, o incoerente (22023), o aceite e o resultado ao mesmo tempo
     (F23); só o serviço as executa;
   - A GUARDA DA RETIRADA: depois do acordo, recusa (F27); a retirada do último contestado com proposta aberta deixa-a sem
     efeito (F38) e conta como movimento; depois disso, a disputa acabou (I11);
   - ROLLBACK: com dado novo, FALHA sem mudar nada; limpo, repõe tudo o que havia, e tira o registo; depois, aplica de novo.
*/
const VERSAO = "20261129000374";
export const COLUNAS_NOVAS_0374: [string, string][] = [
  ["caucao_prazos", "disputa_fim_em"],
  ["caucao_prazos", "disputa_saida"],
  ["caucao_prazos", "disputa_valor"],
  ["caucao_prazos", "disputa_documento_path"],
  ["caucao_prazos", "disputa_registrado_por"],
  ["caucao_prazos", "disputa_registrado_papel"],
  ["caucao_prazos", "disputa_proposta_id"],
  ["caucao_prazos", "disputa_movimento_em"],
  ["caucao_prazos", "aviso_arquivamento_em"],
  ["documentos_fiscais", "encerramento_contrato_id"],
  ["documentos_falhas", "encerramento_contrato_id"],
];
export const TABELAS_NOVAS_0374 = ["caucao_propostas_acordo", "caucao_disputa_arquivamentos", "caucao_dossies"];
const TABELAS_DE_ANTES = ["caucao_prazos", "caucao_desconto_itens", "documentos_fiscais", "documentos_falhas", "documentos_registro"];
const FUNCOES = {
  propor: "public.propor_acordo_caucao(uuid, text, uuid, numeric, timestamptz, uuid)",
  aceitar: "public.aceitar_acordo_caucao(uuid, uuid, text, uuid, timestamptz)",
  resultado: "public.registrar_resultado_caucao(uuid, text, numeric, text, text, uuid, timestamptz)",
  arquivar: "public.arquivar_disputa_caucao(uuid, timestamptz)",
};

/** As tabelas dos documentos, com as regras de hoje (0074, 0175 e 0216), no que a 0374 toca; e nada do que a 0374 cria
 *  (o cascade dos contratos não tira as tabelas que os referem: sem isto, o aplicar correria sobre o que a migração criou). */
export const DOCUMENTOS_DE_ANTES = `
  drop table if exists public.caucao_propostas_acordo, public.caucao_disputa_arquivamentos, public.caucao_dossies cascade;
  drop function if exists public.propor_acordo_caucao(uuid, text, uuid, numeric, timestamptz, uuid), public.aceitar_acordo_caucao(uuid, uuid, text, uuid, timestamptz),
    public.registrar_resultado_caucao(uuid, text, numeric, text, text, uuid, timestamptz), public.arquivar_disputa_caucao(uuid, timestamptz), public.caucao_desconto_itens_retirada_na_disputa(), public.limites_da_disputa_caucao(uuid, uuid) cascade;
  drop table if exists public.documentos_falhas, public.documentos_fiscais, public.documentos_registro, public.documentos_fiscais_contador, public.caucao_acertos, public.pagamentos_bloco, public.profiles cascade;
  create table public.profiles (id uuid primary key);
  create table public.pagamentos_bloco (id uuid primary key default gen_random_uuid(), contrato_id uuid, tipo text, valor numeric(12, 2) not null default 0,
    confirmado_pelo_inquilino boolean not null default false, anulado_em timestamptz);
  create table public.caucao_acertos (id uuid primary key default gen_random_uuid());
  create table public.documentos_fiscais_contador (ano int not null, tipo text not null, ultimo int not null default 0, primary key (ano, tipo));
  create or replace function public.proximo_numero_documento(p_tipo text) returns text language plpgsql security definer set search_path = public as $$
  declare
    prefixo text := case p_tipo
      when 'recibo_aluguel' then 'REC' when 'comprovante_caucao' then 'CAU' when 'termo_devolucao_caucao' then 'DEV' when 'informe_anual' then 'INF'
      when 'PRV' then 'PRV' when 'CND' then 'CND' when 'PRT' then 'PRT' when 'ENC' then 'ENC' when 'RPG' then 'RPG' when 'RSV' then 'RSV'
      when 'REG' then 'REG' when 'VIS' then 'VIS'
    end;
    a int := extract(year from now() at time zone 'America/Sao_Paulo');
    n int;
  begin
    if prefixo is null then raise exception 'tipo de documento inválido: %', p_tipo using errcode = '22023'; end if;
    insert into public.documentos_fiscais_contador (ano, tipo, ultimo) values (a, p_tipo, 1)
    on conflict (ano, tipo) do update set ultimo = documentos_fiscais_contador.ultimo + 1 returning ultimo into n;
    return prefixo || '-' || a || '-' || lpad(n::text, 6, '0');
  end;
  $$;
  revoke all on function public.proximo_numero_documento(text) from public, anon, authenticated;
  grant execute on function public.proximo_numero_documento(text) to service_role;
  create table public.documentos_registro (id uuid primary key default gen_random_uuid(), prefixo text not null, numero text not null);
  alter table public.documentos_registro add constraint documentos_registro_prefixo_check check (
    prefixo in ('ORC', 'VN-CT', 'VN-SV', 'REC', 'RPG', 'RSV', 'CND', 'PRT', 'PRV', 'INF', 'ENC', 'CAU', 'DEV', 'REG', 'NFSE', 'VIS'));
  create table public.documentos_fiscais (
    id uuid primary key default gen_random_uuid(),
    tipo text not null check (tipo in ('recibo_aluguel', 'comprovante_caucao', 'termo_devolucao_caucao', 'informe_anual')),
    numero text not null unique,
    contrato_id uuid references public.contratos (id) on delete set null,
    pagamento_id uuid references public.pagamentos_bloco (id) on delete set null,
    acerto_id uuid references public.caucao_acertos (id) on delete set null,
    owner_id uuid references public.profiles (id) on delete set null,
    tenant_id uuid references public.profiles (id) on delete set null,
    locador_nome text, locatario_nome text, imovel_endereco text,
    valor numeric(12, 2) not null default 0,
    pdf_path text not null default 'documentos/x.pdf',
    enviado_em timestamptz,
    unique (tipo, pagamento_id),
    unique (tipo, acerto_id)
  );
  create or replace function public.documentos_fiscais_emissao() returns trigger language plpgsql set search_path = public as $$
  begin
    if new.tenant_id is null or new.locatario_nome is null then raise exception 'documento sem inquilino' using errcode = '23514'; end if;
    if new.tipo <> 'informe_anual' then
      if new.contrato_id is null or new.owner_id is null or new.locador_nome is null or new.imovel_endereco is null then
        raise exception 'documento de contrato sem contrato, proprietário ou endereço' using errcode = '23514';
      end if;
    end if;
    if new.tipo in ('recibo_aluguel', 'comprovante_caucao') and new.pagamento_id is null then raise exception 'recibo/comprovante sem pagamento' using errcode = '23514'; end if;
    if new.tipo = 'termo_devolucao_caucao' and new.acerto_id is null then raise exception 'termo de devolução sem acerto' using errcode = '23514'; end if;
    return new;
  end;
  $$;
  create trigger documentos_fiscais_emissao before insert on public.documentos_fiscais for each row execute function public.documentos_fiscais_emissao();
  create or replace function public.documentos_fiscais_imutavel() returns trigger language plpgsql set search_path = public as $$
  begin
    if (to_jsonb(new) - array['enviado_em', 'contrato_id', 'pagamento_id', 'acerto_id', 'owner_id', 'tenant_id'])
       is distinct from (to_jsonb(old) - array['enviado_em', 'contrato_id', 'pagamento_id', 'acerto_id', 'owner_id', 'tenant_id'])
       or (new.contrato_id is not null and new.contrato_id is distinct from old.contrato_id)
       or (new.pagamento_id is not null and new.pagamento_id is distinct from old.pagamento_id)
       or (new.acerto_id is not null and new.acerto_id is distinct from old.acerto_id)
       or (new.owner_id is not null and new.owner_id is distinct from old.owner_id)
       or (new.tenant_id is not null and new.tenant_id is distinct from old.tenant_id)
    then raise exception 'documento emitido não pode ser alterado' using errcode = '42501'; end if;
    return new;
  end;
  $$;
  create trigger documentos_fiscais_imutavel before update on public.documentos_fiscais for each row execute function public.documentos_fiscais_imutavel();
  create table public.documentos_falhas (
    id uuid primary key default gen_random_uuid(),
    pagamento_id uuid references public.pagamentos_bloco (id) on delete cascade,
    acerto_id uuid references public.caucao_acertos (id) on delete cascade,
    motivo text not null default 'falha',
    resolvido_em timestamptz,
    constraint documentos_falhas_uma_origem check ((pagamento_id is null) <> (acerto_id is null))
  );
`;

export const ids = {
  contrato: "11111111-1111-4111-8111-111111111111",
  semDisputa: "11111111-1111-4111-8111-111111111112",
  corrida: "11111111-1111-4111-8111-111111111113",
  dono: "22222222-2222-4222-8222-222222222222",
  morador: "22222222-2222-4222-8222-222222222223",
  entrada: "33333333-3333-4333-8333-333333333333",
  saida: "33333333-3333-4333-8333-333333333334",
  itemEntrada: "44444444-4444-4444-8444-444444444444",
  itemSaida: "44444444-4444-4444-8444-444444444445",
  d1: "55555555-5555-4555-8555-555555555551",
  d2: "55555555-5555-4555-8555-555555555552",
  s1: "55555555-5555-4555-8555-555555555553",
  r1: "55555555-5555-4555-8555-555555555554",
  acerto: "66666666-6666-4666-8666-666666666661",
};
const FOTO = `${ids.dono}/1764000000000-sala.jpg`;
const COMPROVANTE = `${ids.dono}/7c9e6679-7425-40de-944b-e07fc1f90ae7.pdf`;
const AVISO = "2026-11-10T12:00:00.000Z";
/** O envio com contestação: 14/11 às 9h de Brasília. */
const ENVIO = "2026-11-14T12:00:00.000Z";
export const DEPOIS = "2026-11-20T12:00:00.000Z";
/** 89 e 90 dias de calendário de Brasília depois do envio (14/11 → 11/02 e 12/02). O 89 já é 12/02 em Greenwich (22h de
 *  Brasília): prova que a conta é pelo dia de Brasília. */
const DIA_89 = "2027-02-12T01:00:00.000Z";
const DIA_90 = "2027-02-12T03:30:00.000Z";
export const DOC = `${ids.morador}/0b1f2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.pdf`;

type R = { ok: boolean; motivo?: string; [k: string]: unknown };
export type ProvaDa0374 = {
  aplica: { erroMigracao: string | null; erro: string | null; iguais: boolean; vazias: boolean; tabelas: number };
  reaplica: { erroMigracao: string | null; erro: string | null; mesmoRetrato: boolean; registos: number; nome: string | null };
  regras: { aceites: Record<string, string | null>; recusadas: Record<string, string | null>; numeroDoDossie: string | null };
  funcoes: {
    erro?: string;
    acesso: Record<string, { securityDefiner: boolean; searchPath: boolean; anon: boolean; authenticated: boolean; servico: boolean }>;
    propor: { primeira: R; segunda: R; movimento: boolean; avisoLimpo: boolean };
    recusar: { propria: R; outraId: R; contraproposta: R; estados: string[]; aceitarARecusada: R; aindaAberta: boolean };
    aceitar: { propria: R; aceite: R; fim: { saida: string | null; valor: string | null; papel: string | null; proposta: boolean }; depois: R; proporDepois: R; responderDepois: R };
    resultado: { semDocumento: R; comAberta: R; propostaFicou: string | null; fim: { saida: string | null; valor: string | null; documento: string | null } };
    arquivar: { movimentoRecente: R; dia89: R; dia90: R; outraVez: R; retomada: R; arquivamento: { retomadaPapel: string | null; abertos: number }; resultadoArquivada: R; fechouArquivamento: boolean };
    semDisputa: { propor: R; resultado: R; arquivar: R };
    incoerentes: { valorNegativo: string | null; papelEstranho: string | null; saidaEstranha: string | null };
    simultaneos: { oks: number; encerradas: number; erros: string[] };
  };
  retirada: { erro?: string; depoisDoAcordo: string | null; itemFicou: string | null; ultimoContestado: { proposta: string | null; movimento: boolean }; proporDepois: R };
  limites: {
    erro?: string;
    acesso: { securityDefiner: boolean; searchPath: boolean; anon: boolean; authenticated: boolean; servico: boolean };
    conta: { caucao: string; piso: string; pisoSemD2: string };
    sobePiso: { proposta: string | null; abaixoDoNovo: R; disputaContinua: boolean };
    mantem: { proposta: string | null };
    noPiso: { proposta: string | null };
    aceiteAbaixo: { r: R; proposta: string | null; fim: string | null };
    aceiteAcima: R;
    aceiteNoPiso: R;
    resultadoAbaixo: R;
    resultadoAcima: R;
    resultadoNaCaucao: R;
    proporAbaixo: R;
    proporAcima: R;
  };
  rollbackComDados: Record<string, { erro: string | null; tabelas: number; registo: number; nadaMudou: boolean }>;
  rollback: { erro: string | null; colunasIguais: boolean; regrasIguais: boolean; funcoesIguais: boolean; registo: number; tabelas: number; funcoesSaem: boolean };
  aplicaDeNovo: { erro: string | null; tabelas: number };
};

export const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

/** Corre a 0374, o aplicar e o rollback (os arquivos de produção, sem mudar um carácter) num banco descartável. */
export async function provarA0374(urlDoServidor: string, mig0372: string, mig0373: string, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0374> {
  const banco = `prova_0374_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const url = noBanco(urlDoServidor, banco);
    const db = postgres(url, { max: 1, onnotice: () => undefined });
    try {
      return await osCasos(db, url, mig0372, mig0373, migracao, aplicar, rollback);
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}

export async function semear(db: postgres.Sql, mig0372: string, mig0373: string) {
  await db.unsafe(FORMA_DA_0372);
  await db.unsafe(mig0372);
  await db.unsafe(mig0373);
  await db.unsafe(DOCUMENTOS_DE_ANTES);
  await db.unsafe(`insert into auth.users (id) values ('${ids.dono}'), ('${ids.morador}');
    insert into public.profiles (id) values ('${ids.dono}'), ('${ids.morador}');
    insert into public.contratos (id) values ('${ids.contrato}'), ('${ids.semDisputa}'), ('${ids.corrida}');
    insert into public.caucao_acertos (id) values ('${ids.acerto}');
    insert into public.pagamentos_bloco (contrato_id, tipo, valor, confirmado_pelo_inquilino, anulado_em) values
      ('${ids.contrato}', 'caucao', 600, true, null), ('${ids.contrato}', 'caucao', 400, true, null),
      ('${ids.contrato}', 'caucao', 500, true, now()), ('${ids.contrato}', 'caucao', 300, false, null), ('${ids.contrato}', 'aluguel', 2000, true, null),
      ('${ids.corrida}', 'caucao', 850, true, null), ('${ids.semDisputa}', 'caucao', 1000, true, null);
    insert into public.conferencias (id, contrato_id, tipo) values ('${ids.entrada}', '${ids.contrato}', 'entrada'), ('${ids.saida}', '${ids.contrato}', 'saida');
    insert into public.conferencia_itens (id, conferencia_id, parte, comodo, descricao, foto_path) values
      ('${ids.itemEntrada}', '${ids.entrada}', 'proprietario', 'Sala', 'Sofá inteiro', '${FOTO}'),
      ('${ids.itemSaida}', '${ids.saida}', 'proprietario', 'Sala', 'Sofá rasgado', '${FOTO}');
    insert into public.caucao_prazos (contrato_id, saida_em, parecer_em, aviso_parecer_em, respostas_em) values
      ('${ids.contrato}', '2026-11-08', '${AVISO}', '${AVISO}', '${ENVIO}'),
      ('${ids.semDisputa}', '2026-11-08', '${AVISO}', '${AVISO}', '${ENVIO}'),
      ('${ids.corrida}', '2026-11-08', '${AVISO}', '${AVISO}', '${ENVIO}');`);
  const item = (id: string, contrato: string, valor: number, status: string) =>
    `('${id}', '${contrato}', 'dano', 'Sala', 'Sofá rasgado', ${valor}, '${FOTO}', '${FOTO}', '${COMPROVANTE}', '${ids.itemSaida}', '${ids.itemEntrada}', '${status}', ${status === "contestado" ? `'Já estava rasgado.', '${ENVIO}'` : "null, null"})`;
  await db.unsafe(`insert into public.caucao_desconto_itens (id, contrato_id, categoria, comodo, descricao, valor, foto_entrada_path, foto_saida_path, comprovante_path, item_saida_id, item_entrada_id, status, contestacao_texto, contestado_em) values
    ${item(ids.d1, ids.contrato, 300, "contestado")}, ${item(ids.d2, ids.contrato, 200, "aceito")}, ${item(ids.s1, ids.semDisputa, 100, "aceito")}, ${item(ids.r1, ids.corrida, 150, "contestado")}`);
}

const retratoLinhas = async (db: postgres.Sql) =>
  JSON.stringify([
    await db`select contrato_id, saida_em, parecer_em, liberacao_integral_em, liberacao_motivo, devolvida_em, aviso_parecer_em, respostas_em from public.caucao_prazos order by contrato_id`,
    await db`select id, status, valor, contestacao_texto, contestado_em, retirado_em, status_antes_retirada from public.caucao_desconto_itens order by id`,
    await db`select id, tipo, numero, acerto_id from public.documentos_fiscais order by id`,
  ]);
const colunas = async (db: postgres.Sql) =>
  JSON.stringify(await db`select table_name, column_name, data_type, is_nullable, column_default from information_schema.columns where table_schema = 'public' and table_name = any(${TABELAS_DE_ANTES}) order by table_name, column_name`);
const regras = async (db: postgres.Sql) =>
  JSON.stringify([
    await db`select conrelid::regclass::text as t, conname, pg_get_constraintdef(oid) as def from pg_constraint where conrelid = any(array['public.caucao_prazos'::regclass, 'public.caucao_desconto_itens'::regclass, 'public.documentos_fiscais'::regclass, 'public.documentos_falhas'::regclass, 'public.documentos_registro'::regclass]) order by 1, 2`,
    await db`select indexrelid::regclass::text as i from pg_index where indrelid = any(array['public.caucao_prazos'::regclass, 'public.caucao_desconto_itens'::regclass, 'public.documentos_fiscais'::regclass, 'public.documentos_falhas'::regclass]) order by 1`,
    await db`select tgrelid::regclass::text as t, tgname from pg_trigger where not tgisinternal and tgrelid = any(array['public.caucao_desconto_itens'::regclass, 'public.documentos_fiscais'::regclass]) order by 1, 2`,
  ]);
const funcoesDeAntes = async (db: postgres.Sql) =>
  JSON.stringify(await db`select proname, regexp_replace(pg_get_functiondef(oid), '\\s+', ' ', 'g') as def, proacl::text as acl from pg_proc where proname in ('proximo_numero_documento', 'documentos_fiscais_emissao', 'documentos_fiscais_imutavel') order by proname`);
const quantasTabelas = async (db: postgres.Sql) => Number((await db`select count(*)::int as n from pg_tables where schemaname = 'public' and tablename = any(${TABELAS_NOVAS_0374})`)[0].n);
const registos = async (db: postgres.Sql) => db<{ name: string }[]>`select name from supabase_migrations.schema_migrations where version = ${VERSAO}`;

const codigo = async (f: () => Promise<unknown>): Promise<string | null> => {
  try {
    await f();
    return null;
  } catch (e) {
    return (e as { code?: string }).code ?? "sem código";
  }
};

async function casosDasFuncoes(db: postgres.Sql, url: string): Promise<ProvaDa0374["funcoes"]> {
  const repor = async (contrato = ids.contrato) => {
    await db.unsafe(`delete from public.caucao_propostas_acordo where contrato_id = '${contrato}'; delete from public.caucao_disputa_arquivamentos where contrato_id = '${contrato}';
      update public.caucao_prazos set disputa_fim_em = null, disputa_saida = null, disputa_valor = null, disputa_documento_path = null, disputa_registrado_por = null, disputa_registrado_papel = null, disputa_proposta_id = null, disputa_movimento_em = null, aviso_arquivamento_em = null where contrato_id = '${contrato}';`);
  };
  const propor = (sql: postgres.Sql, papel: string, valor: number, agora: string, recusar: string | null = null, contrato = ids.contrato) =>
    sql`select public.propor_acordo_caucao(${contrato}::uuid, ${papel}, ${papel === "dono" ? ids.dono : ids.morador}::uuid, ${valor}::numeric, ${agora}::timestamptz, ${recusar}::uuid) as r`.then((x) => x[0].r as R);
  const aceitar = (sql: postgres.Sql, proposta: string, papel: string, agora: string, contrato = ids.contrato) =>
    sql`select public.aceitar_acordo_caucao(${contrato}::uuid, ${proposta}::uuid, ${papel}, ${papel === "dono" ? ids.dono : ids.morador}::uuid, ${agora}::timestamptz) as r`.then((x) => x[0].r as R);
  const resultado = (sql: postgres.Sql, saida: string, valor: number, doc: string | null, papel: string, agora: string, contrato = ids.contrato) =>
    sql`select public.registrar_resultado_caucao(${contrato}::uuid, ${saida}, ${valor}::numeric, ${doc}, ${papel}, ${papel === "dono" ? ids.dono : ids.morador}::uuid, ${agora}::timestamptz) as r`.then((x) => x[0].r as R);
  const arquivar = (agora: string, contrato = ids.contrato) => db`select public.arquivar_disputa_caucao(${contrato}::uuid, ${agora}::timestamptz) as r`.then((x) => x[0].r as R);
  const prazo = async () => (await db`select * from public.caucao_prazos where contrato_id = ${ids.contrato}`)[0];

  const acesso: ProvaDa0374["funcoes"]["acesso"] = {};
  for (const [nome, assinatura] of Object.entries(FUNCOES)) {
    const [def] = await db`select prosecdef as d, coalesce(array_to_string(proconfig, ','), '') as c from pg_proc where oid = to_regprocedure(${assinatura})`;
    const pode = async (papel: string) => (def ? Boolean((await db`select has_function_privilege(${papel}, ${assinatura}, 'execute') as p`)[0].p) : false);
    acesso[nome] = { securityDefiner: !!def?.d, searchPath: String(def?.c ?? "").includes("search_path=public"), anon: await pode("anon"), authenticated: await pode("authenticated"), servico: await pode("service_role") };
  }

  // Propor: a primeira entra e conta como movimento (limpa o aviso dos 83 dias); a segunda, de quem for, é recusada (F21).
  await repor();
  await db.unsafe(`update public.caucao_prazos set aviso_arquivamento_em = '${DEPOIS}' where contrato_id = '${ids.contrato}'`);
  const primeira = await propor(db, "dono", 700, DEPOIS);
  const segunda = await propor(db, "morador", 800, DEPOIS);
  const p1 = await prazo();
  const proporR = { primeira: { ok: primeira.ok }, segunda, movimento: new Date(p1.disputa_movimento_em as string).toISOString() === DEPOIS, avisoLimpo: p1.aviso_arquivamento_em === null };

  // Recusar: a própria (quem propôs não recusa a sua), outra id (já respondida), e a contraproposta num só passo (F12).
  const propria = await propor(db, "dono", 650, DEPOIS, primeira.proposta as string);
  const outraId = await propor(db, "morador", 650, DEPOIS, ids.acerto);
  const contra = await propor(db, "morador", 900, DEPOIS, primeira.proposta as string);
  // J7 (ORDEM-DUET 1436): a recusada não se aceita — a disputa não fecha com o valor velho.
  const aceitarARecusada = await aceitar(db, primeira.proposta as string, "morador", DEPOIS);
  const aindaAberta = (await prazo()).disputa_fim_em === null;
  const estados = (await db`select status from public.caucao_propostas_acordo where contrato_id = ${ids.contrato} order by criada_em, status`).map((x) => String(x.status)).sort();
  const recusar = { propria, outraId, contraproposta: { ok: contra.ok, recusada: contra.recusada === primeira.proposta }, estados, aceitarARecusada, aindaAberta } as ProvaDa0374["funcoes"]["recusar"];

  // Aceitar: quem propôs não aceita (F13); o aceite fecha por acordo (F22); depois, tudo recusado (F24, F25).
  const aPropria = await aceitar(db, contra.proposta as string, "morador", DEPOIS);
  const aceite = await aceitar(db, contra.proposta as string, "dono", DEPOIS);
  const p2 = await prazo();
  const aceitarR = {
    propria: aPropria,
    aceite: { ok: aceite.ok, valor: aceite.valor } as R,
    fim: { saida: (p2.disputa_saida as string | null) ?? null, valor: p2.disputa_valor == null ? null : String(p2.disputa_valor), papel: (p2.disputa_registrado_papel as string | null) ?? null, proposta: p2.disputa_proposta_id === contra.proposta },
    depois: await aceitar(db, contra.proposta as string, "dono", DEPOIS),
    proporDepois: await propor(db, "dono", 700, DEPOIS),
    responderDepois: await resultado(db, "juizado", 700, DOC, "morador", DEPOIS),
  };

  // O resultado: sem documento (F14); com proposta aberta, ela fica sem efeito (F26).
  await repor();
  const semDocumento = await resultado(db, "vistoriador", 800, "  ", "morador", DEPOIS);
  const aberta = await propor(db, "dono", 700, DEPOIS);
  const comAberta = await resultado(db, "vistoriador", 800, DOC, "morador", DEPOIS);
  const p3 = await prazo();
  const resultadoR = {
    semDocumento,
    comAberta: { ok: comAberta.ok, semEfeito: comAberta.sem_efeito === aberta.proposta } as R,
    propostaFicou: String((await db`select status from public.caucao_propostas_acordo where id = ${aberta.proposta as string}`)[0]?.status ?? null),
    fim: { saida: (p3.disputa_saida as string | null) ?? null, valor: p3.disputa_valor == null ? null : String(p3.disputa_valor), documento: (p3.disputa_documento_path as string | null) ?? null },
  };

  // O arquivamento: 89 dias de Brasília, cedo; 90, arquiva; outra vez, já arquivada; uma proposta retoma (F7); o resultado
  // numa disputa arquivada fecha-a (F15).
  await repor();
  const dia89 = await arquivar(DIA_89);
  const dia90 = await arquivar(DIA_90);
  const outraVez = await arquivar(DIA_90);
  const retomada = await propor(db, "morador", 750, "2027-02-20T12:00:00.000Z");
  const [arq] = await db`select retomada_papel from public.caucao_disputa_arquivamentos where contrato_id = ${ids.contrato}`;
  const abertos = Number((await db`select count(*)::int as n from public.caucao_disputa_arquivamentos where contrato_id = ${ids.contrato} and retomada_em is null`)[0].n);
  await repor();
  await arquivar(DIA_90);
  const resultadoArquivada = await resultado(db, "juizado", 600, DOC, "dono", "2027-03-01T12:00:00.000Z");
  const fechouArquivamento = Number((await db`select count(*)::int as n from public.caucao_disputa_arquivamentos where contrato_id = ${ids.contrato} and retomada_em is null`)[0].n) === 0;
  // J12 (ORDEM-DUET 1436): o relógio conta do último movimento — o envio há 100 dias e um movimento há 10: cedo.
  await repor();
  await db.unsafe(`update public.caucao_prazos set disputa_movimento_em = '2027-02-12T12:00:00.000Z' where contrato_id = '${ids.contrato}'`);
  const movimentoRecente = await arquivar("2027-02-22T12:00:00.000Z");
  const arquivarR = { movimentoRecente, dia89, dia90, outraVez, retomada: { ok: retomada.ok, retomada: retomada.retomada } as R, arquivamento: { retomadaPapel: (arq?.retomada_papel as string | null) ?? null, abertos }, resultadoArquivada: { ok: resultadoArquivada.ok, retomada: resultadoArquivada.retomada } as R, fechouArquivamento };

  // Sem disputa (tudo aceito): nada responde.
  const semDisputa = {
    propor: await propor(db, "dono", 50, DEPOIS, null, ids.semDisputa),
    resultado: await resultado(db, "juizado", 50, DOC, "dono", DEPOIS, ids.semDisputa),
    arquivar: await arquivar(DIA_90, ids.semDisputa),
  };

  // O incoerente: 22023, e nada se grava.
  await repor();
  const incoerentes = {
    valorNegativo: await codigo(() => propor(db, "dono", -1, DEPOIS)),
    papelEstranho: await codigo(() => propor(db, "equipe", 100, DEPOIS)),
    saidaEstranha: await codigo(() => resultado(db, "acordo", 100, DOC, "dono", DEPOIS)),
  };

  // F23: o aceite e o resultado ao mesmo tempo, por duas ligações — só o primeiro entra.
  await repor(ids.corrida);
  const prop = await propor(db, "dono", 700, DEPOIS, null, ids.corrida);
  const a = postgres(url, { max: 1, onnotice: () => undefined });
  const b = postgres(url, { max: 1, onnotice: () => undefined });
  const respostas: R[] = [];
  const erros: string[] = [];
  try {
    const primeiro = a.begin(async (sql) => {
      respostas.push(await aceitar(sql as unknown as postgres.Sql, prop.proposta as string, "morador", DEPOIS, ids.corrida));
      await sql`select pg_sleep(0.4)`;
    });
    await new Promise((r) => setTimeout(r, 100));
    const segundo = resultado(b, "juizado", 800, DOC, "dono", DEPOIS, ids.corrida).then((r) => void respostas.push(r));
    for (const x of await Promise.allSettled([primeiro, segundo])) if (x.status === "rejected") erros.push(String(x.reason));
  } finally {
    await a.end();
    await b.end();
  }
  const simultaneos = { oks: respostas.filter((r) => r.ok).length, encerradas: respostas.filter((r) => !r.ok && r.motivo === "encerrada").length, erros };
  await repor();
  await repor(ids.corrida);
  return { acesso, propor: proporR, recusar, aceitar: aceitarR, resultado: resultadoR, arquivar: arquivarR, semDisputa, incoerentes, simultaneos };
}

async function casosDaRetirada(db: postgres.Sql): Promise<ProvaDa0374["retirada"]> {
  const repor = async () => {
    await db.unsafe(`delete from public.caucao_propostas_acordo where contrato_id = '${ids.contrato}';
      update public.caucao_prazos set disputa_fim_em = null, disputa_saida = null, disputa_valor = null, disputa_documento_path = null, disputa_registrado_por = null, disputa_registrado_papel = null, disputa_proposta_id = null, disputa_movimento_em = null, aviso_arquivamento_em = null where contrato_id = '${ids.contrato}';
      update public.caucao_desconto_itens set status = case when id = '${ids.d1}' then 'contestado' else 'aceito' end, retirado_em = null, status_antes_retirada = null where contrato_id = '${ids.contrato}';`);
  };
  const retirar = (id: string) => db.unsafe(`update public.caucao_desconto_itens set status_antes_retirada = status, status = 'retirado', retirado_em = now() where id = '${id}'`);
  const propor = (papel: string, valor: number) =>
    db`select public.propor_acordo_caucao(${ids.contrato}::uuid, ${papel}, ${ids.dono}::uuid, ${valor}::numeric, ${DEPOIS}::timestamptz, null) as r`.then((x) => x[0].r as R);

  // F27: depois do acordo, a retirada é recusada pelo banco, e o item fica.
  await repor();
  const p = await propor("dono", 700);
  await db`select public.aceitar_acordo_caucao(${ids.contrato}::uuid, ${p.proposta as string}::uuid, 'morador', ${ids.morador}::uuid, ${DEPOIS}::timestamptz)`;
  let depoisDoAcordo: string | null = null;
  try {
    await retirar(ids.d2);
  } catch (e) {
    depoisDoAcordo = `${(e as { code?: string }).code}:${(e as { hint?: string }).hint ?? ""}`;
  }
  const itemFicou = String((await db`select status from public.caucao_desconto_itens where id = ${ids.d2}`)[0].status);

  // F38 e I11: a retirada do último contestado, com uma proposta aberta — a proposta fica sem efeito, conta como movimento,
  // e a disputa acabou.
  await repor();
  const aberta = await propor("morador", 650);
  await retirar(ids.d1);
  const [pr] = await db`select status from public.caucao_propostas_acordo where id = ${aberta.proposta as string}`;
  const [pz] = await db`select disputa_movimento_em from public.caucao_prazos where contrato_id = ${ids.contrato}`;
  const ultimoContestado = { proposta: (pr?.status as string | null) ?? null, movimento: pz?.disputa_movimento_em != null && new Date(pz.disputa_movimento_em as string).getTime() > Date.parse(DEPOIS) };
  const proporDepois = await propor("dono", 600);
  await repor();
  return { depoisDoAcordo, itemFicou, ultimoContestado, proporDepois };
}

/*
  Lote 35, ponto B (ORDEM-DUET 1434): o piso conferido de novo, no banco. A caução do contrato é R$ 1.000 (as duas confirmadas e
  não anuladas; a anulada, a por confirmar e o aluguel não contam); d1 (R$ 300) contestado e d2 (R$ 200) aceito: o piso é
  R$ 500; retirar d2 sobe-o a R$ 700, e a disputa continua (d1 fica contestado).
*/
async function casosDosLimites(db: postgres.Sql): Promise<ProvaDa0374["limites"]> {
  const repor = async () => {
    await db.unsafe(`delete from public.caucao_propostas_acordo where contrato_id = '${ids.contrato}'; delete from public.caucao_disputa_arquivamentos where contrato_id = '${ids.contrato}';
      update public.caucao_prazos set disputa_fim_em = null, disputa_saida = null, disputa_valor = null, disputa_documento_path = null, disputa_registrado_por = null, disputa_registrado_papel = null, disputa_proposta_id = null, disputa_movimento_em = null, aviso_arquivamento_em = null where contrato_id = '${ids.contrato}';
      update public.caucao_desconto_itens set status = case when id = '${ids.d1}' then 'contestado' else 'aceito' end, retirado_em = null, status_antes_retirada = null where contrato_id = '${ids.contrato}';`);
  };
  const retirar = (id: string) => db.unsafe(`update public.caucao_desconto_itens set status_antes_retirada = status, status = 'retirado', retirado_em = now() where id = '${id}'`);
  const propor = (papel: string, valor: number) =>
    db`select public.propor_acordo_caucao(${ids.contrato}::uuid, ${papel}, ${papel === "dono" ? ids.dono : ids.morador}::uuid, ${valor}::numeric, ${DEPOIS}::timestamptz, null) as r`.then((x) => x[0].r as R);
  const aceitar = (proposta: string) =>
    db`select public.aceitar_acordo_caucao(${ids.contrato}::uuid, ${proposta}::uuid, 'morador', ${ids.morador}::uuid, ${DEPOIS}::timestamptz) as r`.then((x) => x[0].r as R);
  const resultado = (valor: number) =>
    db`select public.registrar_resultado_caucao(${ids.contrato}::uuid, 'juizado', ${valor}::numeric, ${DOC}, 'morador', ${ids.morador}::uuid, ${DEPOIS}::timestamptz) as r`.then((x) => x[0].r as R);
  /** A proposta escrita direto na tabela: o aceite sem passar pelo servidor nem pela função de propor. */
  const direta = async (valor: number) => String((await db`insert into public.caucao_propostas_acordo (contrato_id, papel, autor_id, valor, criada_em) values (${ids.contrato}::uuid, 'dono', ${ids.dono}::uuid, ${valor}::numeric, ${DEPOIS}::timestamptz) returning id`)[0].id);
  const estado = async (id: string) => ((await db`select status from public.caucao_propostas_acordo where id = ${id}`)[0]?.status as string | undefined) ?? null;
  const fim = async () => ((await db`select disputa_fim_em from public.caucao_prazos where contrato_id = ${ids.contrato}`)[0]?.disputa_fim_em as string | null) ?? null;

  const assinatura = "public.limites_da_disputa_caucao(uuid, uuid)";
  const [def] = await db`select prosecdef as d, coalesce(array_to_string(proconfig, ','), '') as c from pg_proc where oid = to_regprocedure(${assinatura})`;
  const pode = async (papel: string) => (def ? Boolean((await db`select has_function_privilege(${papel}, ${assinatura}, 'execute') as p`)[0].p) : false);
  const acesso = { securityDefiner: !!def?.d, searchPath: String(def?.c ?? "").includes("search_path=public"), anon: await pode("anon"), authenticated: await pode("authenticated"), servico: await pode("service_role") };

  await repor();
  const [c1] = await db`select caucao::text as c, piso::text as p from public.limites_da_disputa_caucao(${ids.contrato}::uuid)`;
  const [c2] = await db`select piso::text as p from public.limites_da_disputa_caucao(${ids.contrato}::uuid, ${ids.d2}::uuid)`;
  const conta = { caucao: String(c1.c), piso: String(c1.p), pisoSemD2: String(c2.p) };

  // A retirada que sobe o piso acima da proposta aberta: a proposta fica sem efeito; a disputa continua.
  await repor();
  const a = await propor("dono", 600);
  await retirar(ids.d2);
  const sobePiso = { proposta: await estado(a.proposta as string), abaixoDoNovo: await propor("dono", 650), disputaContinua: (await fim()) === null && (await propor("dono", 700)).ok === true };

  // A retirada que mantém a proposta acima do piso novo não mexe nela.
  await repor();
  const b = await propor("dono", 750);
  await retirar(ids.d2);
  const mantem = { proposta: await estado(b.proposta as string) };

  // K12 (ORDEM-DUET 1441): a proposta exatamente no piso novo (R$ 700) continua aberta — só a que fica abaixo sai.
  await repor();
  const c = await propor("dono", 700);
  await retirar(ids.d2);
  const noPiso = { proposta: await estado(c.proposta as string) };

  // O aceite abaixo do piso, e acima da caução, recusado no banco; no piso, entra.
  await repor();
  const abaixo = await direta(499.99);
  const aceiteAbaixo = { r: await aceitar(abaixo), proposta: await estado(abaixo), fim: await fim() };
  await repor();
  const aceiteAcima = await aceitar(await direta(1000.01));
  await repor();
  const aceiteNoPiso = await aceitar(await direta(500));

  // O resultado externo fora dos limites, recusado no banco; a caução inteira entra.
  await repor();
  const resultadoAbaixo = await resultado(499.99);
  const resultadoAcima = await resultado(1000.01);
  const resultadoNaCaucao = await resultado(1000);

  // A proposta fora dos limites, também.
  await repor();
  const proporAbaixo = await propor("dono", 499.99);
  const proporAcima = await propor("dono", 1000.01);
  await repor();
  return { acesso, conta, sobePiso, mantem, noPiso, aceiteAbaixo, aceiteAcima, aceiteNoPiso, resultadoAbaixo, resultadoAcima, resultadoNaCaucao, proporAbaixo, proporAcima };
}

async function osCasos(db: postgres.Sql, url: string, mig0372: string, mig0373: string, mig: string, apl: string, rb: string): Promise<ProvaDa0374> {
  const tentar = async (texto: string): Promise<string | null> => {
    try {
      await db.unsafe(texto);
      return null;
    } catch (e) {
      await db.unsafe("rollback").catch(() => undefined);
      return e instanceof Error ? e.message : String(e);
    }
  };

  await semear(db, mig0372, mig0373);
  const erroMig1 = await tentar(mig);
  const erroMig2 = await tentar(mig);

  await semear(db, mig0372, mig0373);
  const linhasAntes = await retratoLinhas(db);
  const colunasAntes = await colunas(db);
  const regrasAntes = await regras(db);
  const funcoesAntes = await funcoesDeAntes(db);
  const erro1 = await tentar(apl);
  let vazias = false;
  try {
    const [x] = await db.unsafe(`select count(*)::int as n from public.caucao_prazos where ${COLUNAS_NOVAS_0374.filter(([t]) => t === "caucao_prazos").map(([, c]) => `${c} is not null`).join(" or ")}`);
    const [y] = await db.unsafe("select (select count(*) from public.caucao_propostas_acordo) + (select count(*) from public.caucao_disputa_arquivamentos) + (select count(*) from public.caucao_dossies) + (select count(*) from public.documentos_fiscais where encerramento_contrato_id is not null) as n");
    vazias = Number(x.n) + Number(y.n) === 0;
  } catch {
    vazias = false;
  }
  const aplica = { erroMigracao: erroMig1, erro: erro1, iguais: (await retratoLinhas(db)) === linhasAntes, vazias, tabelas: await quantasTabelas(db) };
  const retratoDepois = JSON.stringify([await colunas(db), await regras(db), await funcoesDeAntes(db)]);
  const erro2 = await tentar(apl);
  const reg = await registos(db);
  const reaplica = { erroMigracao: erroMig2, erro: erro2, mesmoRetrato: JSON.stringify([await colunas(db), await regras(db), await funcoesDeAntes(db)]) === retratoDepois, registos: reg.length, nome: reg[0]?.name ?? null };

  // As regras (cada uma numa escrita, sempre desfeita a seguir): o erro de cada uma, ou null.
  const desfaz = (texto: string) => tentar(`begin; ${texto}; rollback;`);
  const prop = (status = "aberta", extra = "") => `insert into public.caucao_propostas_acordo (contrato_id, papel, valor, status${extra ? ", respondida_em" : ""}) values ('${ids.contrato}', 'dono', 700, '${status}'${extra ? `, ${extra}` : ""})`;
  const termo = (cols: string, vals: string) =>
    `insert into public.documentos_fiscais (tipo, numero, contrato_id, owner_id, tenant_id, locador_nome, locatario_nome, imovel_endereco${cols}) values ('termo_devolucao_caucao', 'DEV-2026-${randomBytes(3).toString("hex")}', '${ids.contrato}', '${ids.dono}', '${ids.morador}', 'Ana', 'Bruno', 'Rua X'${vals})`;
  const dossie = (numero: string, versao: number, marca: string) =>
    `insert into public.caucao_dossies (contrato_id, versao, numero, pdf_path, marca_linha_do_tempo, hash_sha256) values ('${ids.contrato}', ${versao}, '${numero}', 'caucao/${ids.contrato}/v${versao}.pdf', '${marca.repeat(64)}', '${"e".repeat(64)}')`;
  const regrasR = {
    aceites: {
      "uma proposta aberta": await desfaz(prop()),
      "uma aberta e uma recusada": await desfaz(`${prop()}; ${prop("recusada", "now()")}`),
      "o fim por acordo, inteiro": await desfaz(`update public.caucao_prazos set disputa_fim_em = now(), disputa_saida = 'acordo', disputa_valor = 700, disputa_registrado_papel = 'dono' where contrato_id = '${ids.contrato}'`),
      "o fim pelo resultado, com o documento": await desfaz(`update public.caucao_prazos set disputa_fim_em = now(), disputa_saida = 'juizado', disputa_valor = 700, disputa_registrado_papel = 'morador', disputa_documento_path = '${DOC}' where contrato_id = '${ids.contrato}'`),
      "um arquivamento aberto e um retomado": await desfaz(`insert into public.caucao_disputa_arquivamentos (contrato_id, arquivada_em, retomada_em, retomada_papel) values ('${ids.contrato}', '2027-01-01', '2027-01-05', 'dono'), ('${ids.contrato}', '2027-04-10', null, null)`),
      "duas versões do dossiê": await desfaz(`${dossie("DOS-2026-000001", 1, "a")}; ${dossie("DOS-2026-000001", 2, "b")}`),
      "o prefixo DOS no registo": await desfaz(`insert into public.documentos_registro (prefixo, numero) values ('DOS', 'DOS-2026-000001')`),
      "o termo do encerramento, sem acerto": await desfaz(termo(", encerramento_contrato_id", `, '${ids.contrato}'`)),
      "o termo de uma devolução, como hoje": await desfaz(termo(", acerto_id", `, '${ids.acerto}'`)),
      "a ligação do encerramento a null (exclusão de conta)": await desfaz(`${termo(", encerramento_contrato_id", `, '${ids.contrato}'`)}; update public.documentos_fiscais set encerramento_contrato_id = null where encerramento_contrato_id is not null`),
      "a falha do termo do encerramento na fila": await desfaz(`insert into public.documentos_falhas (encerramento_contrato_id) values ('${ids.contrato}')`),
      "a falha de uma devolução, como hoje": await desfaz(`insert into public.documentos_falhas (acerto_id) values ('${ids.acerto}')`),
    },
    recusadas: {
      "duas propostas abertas": await desfaz(`${prop()}; ${prop()}`),
      "a aberta com hora de resposta": await desfaz(prop("aberta", "now()")),
      "a recusada sem hora": await desfaz(prop("recusada")),
      "o fim sem o valor": await desfaz(`update public.caucao_prazos set disputa_fim_em = now(), disputa_saida = 'acordo', disputa_registrado_papel = 'dono' where contrato_id = '${ids.contrato}'`),
      "o resultado sem o documento": await desfaz(`update public.caucao_prazos set disputa_fim_em = now(), disputa_saida = 'vistoriador', disputa_valor = 700, disputa_registrado_papel = 'dono' where contrato_id = '${ids.contrato}'`),
      "uma saída fora das três": await desfaz(`update public.caucao_prazos set disputa_fim_em = now(), disputa_saida = 'equipe', disputa_valor = 700, disputa_registrado_papel = 'dono' where contrato_id = '${ids.contrato}'`),
      "dois arquivamentos abertos": await desfaz(`insert into public.caucao_disputa_arquivamentos (contrato_id, arquivada_em) values ('${ids.contrato}', '2027-01-01'), ('${ids.contrato}', '2027-04-10')`),
      "a retomada sem quem retomou": await desfaz(`insert into public.caucao_disputa_arquivamentos (contrato_id, arquivada_em, retomada_em) values ('${ids.contrato}', '2027-01-01', '2027-01-05')`),
      "duas versões com a mesma marca": await desfaz(`${dossie("DOS-2026-000001", 1, "a")}; ${dossie("DOS-2026-000001", 2, "a")}`),
      "a mesma versão duas vezes": await desfaz(`${dossie("DOS-2026-000001", 1, "a")}; ${dossie("DOS-2026-000001", 1, "b")}`),
      "um número fora do DOS": await desfaz(dossie("DEV-2026-000001", 1, "a")),
      "o termo sem acerto nem encerramento": await desfaz(termo("", "")),
      "o termo com os dois": await desfaz(termo(", acerto_id, encerramento_contrato_id", `, '${ids.acerto}', '${ids.contrato}'`)),
      "dois termos do mesmo encerramento": await desfaz(`${termo(", encerramento_contrato_id", `, '${ids.contrato}'`)}; ${termo(", encerramento_contrato_id", `, '${ids.contrato}'`)}`),
      "a ligação do encerramento a outro contrato": await desfaz(`${termo(", encerramento_contrato_id", `, '${ids.contrato}'`)}; update public.documentos_fiscais set encerramento_contrato_id = '${ids.semDisputa}' where encerramento_contrato_id is not null`),
      "a falha sem origem nenhuma": await desfaz(`insert into public.documentos_falhas (motivo) values ('falha')`),
      "a falha com duas origens": await desfaz(`insert into public.documentos_falhas (acerto_id, encerramento_contrato_id) values ('${ids.acerto}', '${ids.contrato}')`),
      "um prefixo fora da lista": await desfaz(`insert into public.documentos_registro (prefixo, numero) values ('XYZ', 'XYZ-2026-000001')`),
    },
    numeroDoDossie: null as string | null,
  };
  try {
    await db.unsafe("begin");
    regrasR.numeroDoDossie = String((await db`select public.proximo_numero_documento('DOS') as n`)[0].n);
  } finally {
    await db.unsafe("rollback");
  }

  const funcoes = await casosDasFuncoes(db, url).catch((e: unknown) => ({ erro: e instanceof Error ? e.message : String(e) }) as ProvaDa0374["funcoes"]);
  const retirada = await casosDaRetirada(db).catch((e: unknown) => ({ erro: e instanceof Error ? e.message : String(e) }) as ProvaDa0374["retirada"]);
  const limites = await casosDosLimites(db).catch((e: unknown) => ({ erro: e instanceof Error ? e.message : String(e) }) as ProvaDa0374["limites"]);

  // Rollback com dado novo, um de cada vez: falha, e nada muda.
  const rollbackComDados: ProvaDa0374["rollbackComDados"] = {};
  const comDado: Record<string, { escrever: string; limpar: string }> = {
    "uma proposta": { escrever: prop(), limpar: "delete from public.caucao_propostas_acordo" },
    "o último movimento": { escrever: `update public.caucao_prazos set disputa_movimento_em = now() where contrato_id = '${ids.contrato}'`, limpar: "update public.caucao_prazos set disputa_movimento_em = null" },
    "o contador do DOS": { escrever: "select public.proximo_numero_documento('DOS')", limpar: "delete from public.documentos_fiscais_contador where tipo = 'DOS'" },
    // R2 (ORDEM-DUET 1436): cada tabela e coluna nova conta.
    "um dossiê": { escrever: dossie("DOS-2026-000001", 1, "a"), limpar: "delete from public.caucao_dossies" },
    "um arquivamento": { escrever: `insert into public.caucao_disputa_arquivamentos (contrato_id, arquivada_em) values ('${ids.contrato}', '2027-01-01')`, limpar: "delete from public.caucao_disputa_arquivamentos" },
    "uma falha do encerramento": { escrever: `insert into public.documentos_falhas (encerramento_contrato_id) values ('${ids.contrato}')`, limpar: "delete from public.documentos_falhas where encerramento_contrato_id is not null" },
    "o termo do encerramento": { escrever: termo(", encerramento_contrato_id", `, '${ids.contrato}'`), limpar: "alter table public.documentos_fiscais disable trigger documentos_fiscais_imutavel; delete from public.documentos_fiscais where encerramento_contrato_id is not null; alter table public.documentos_fiscais enable trigger documentos_fiscais_imutavel" },
  };
  for (const [nome, d] of Object.entries(comDado)) {
    await tentar(d.escrever);
    const antes = JSON.stringify([await colunas(db), await regras(db), await retratoLinhas(db), await quantasTabelas(db)]);
    const erro = await tentar(rb);
    rollbackComDados[nome] = { erro, tabelas: await quantasTabelas(db), registo: (await registos(db)).length, nadaMudou: JSON.stringify([await colunas(db), await regras(db), await retratoLinhas(db), await quantasTabelas(db)]) === antes };
    await tentar(d.limpar);
  }

  // Rollback limpo: repõe as colunas, as regras e as funções de antes; tira as tabelas, as funções novas e o registo.
  const erroRb = await tentar(rb);
  const rollback = {
    erro: erroRb,
    colunasIguais: (await colunas(db)) === colunasAntes,
    regrasIguais: (await regras(db)) === regrasAntes,
    funcoesIguais: (await funcoesDeAntes(db)) === funcoesAntes,
    registo: (await registos(db)).length,
    tabelas: await quantasTabelas(db),
    funcoesSaem: Number((await db`select count(*)::int as n from pg_proc where proname in ('propor_acordo_caucao', 'aceitar_acordo_caucao', 'registrar_resultado_caucao', 'arquivar_disputa_caucao', 'caucao_desconto_itens_retirada_na_disputa', 'limites_da_disputa_caucao')`)[0].n) === 0,
  };
  const erroDeNovo = await tentar(apl);
  const aplicaDeNovo = { erro: erroDeNovo, tabelas: await quantasTabelas(db) };
  return { aplica, reaplica, regras: regrasR, funcoes, retirada, limites, rollbackComDados, rollback, aplicaDeNovo };
}
