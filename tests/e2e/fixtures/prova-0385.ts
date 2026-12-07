import postgres from "postgres";
import { randomBytes } from "node:crypto";

/*
  E1349 / 0385 (ORDEM-DUET-1986; regra da casa: a trava que afirma comportamento é EXECUTADA num banco descartável) — a
  prova executada da 0385. Cria um BANCO descartável com as tabelas que as duas funções leem e escrevem (só as colunas
  que elas tocam), semeia um caso, corre a 0385, o aplicar e o rollback de produção TAL COMO ESTÃO e mede. O banco é apagado.
  Pessoas do caso: A (morador que apaga; contrato concluído com B no imóvel P1, conversa com C sobre P2 sem contrato,
  candidatura aberta a C), B (dono de P1), C (dono de P2), D (equipe), E (contrato ativo), F (dono que apaga; P3 sem
  contrato com fotos, P4 com contrato concluído).
  ORDEM-DUET-1992: os arquivos por remover ficam em contas_apagadas.arquivos_pendentes; o caminho "já apagada" devolve-os;
  gravar_arquivos_pendentes (só service_role) tira da lista o que saiu. Conferência do CPF: CPF e CNPJ ficam no perfil
  (a emissão fiscal lê-os na hora); LinkedIn, frase da cidade e empresa saem.
  ORDEM-DUET-1993 (fugitivos da mordida): uma pessoa por pendência (G1 caução, G2 taxa de fechamento, G3 parcela vencida,
  G4 pedido de encerramento, G5 chamado) e G6, DONO de P8 com contrato ativo (P6); Q, conta de QA da equipe (P8);
  A tem idiomas, local de trabalho, visita pedida e proposta enviada a C (P10–P16); P11 de F só tem contrato do formato
  antigo (contracts, P20); P2 tem contrato concluído entre C e X, e a conversa A↔C sobre P2 continua sem contrato (P21).
*/
export type ProvaDa0385 = {
  erroMigracao: string | null;
  portas: {
    anonApagar: boolean;
    authApagar: boolean;
    authPendencias: boolean;
    servicoApagar: boolean;
    authAntiga: boolean;
    authGravarPendentes: boolean;
    servicoGravarPendentes: boolean;
  };
  recusas: { equipe: string | null; ativo: string | null; pendenciasDoAtivo: string[]; qa: string | null };
  pendencias: { pessoa: string; erro: string | null; tipos: string[] }[];
  falhaNoMeio: { erro: string | null; nomeIntacto: string | null; favoritos: number; mensagens: number; auditoria: number };
  apagarA: {
    erro: string | null;
    perfil: { nome: string | null; foto: string | null; bio: string | null; telefone: string | null; apagada: boolean; email: string | null };
    documentosDoPerfil: { cpf: string | null; cnpj: string | null; linkedin: string | null; cidadeFrase: string | null; empresa: string | null };
    favoritos: number;
    buscas: number;
    avisosDeA: number;
    pedidos: number;
    aparelhos: number;
    eventosComA: number;
    eventosTotal: number;
    triagem: number;
    docsLigadosAoContrato: number;
    docsSoltos: number;
    verificacoes: number;
    mensagensComContrato: number;
    mensagensSemContrato: number;
    avaliacoes: number;
    contratos: number;
    candidaturaAberta: string | null;
    avisoDeC: { titulo: string; temNome: boolean }[];
    auditoria: { linhas: number; chaves: string[] };
    arquivos: { bucket: string; path: string }[];
    pendentesGravados: { arquivos: { bucket: string; path: string }[]; fotos: string[]; email_final?: boolean } | null;
    segunda: string | null;
    segundaDevolve: { ja_apagada?: boolean; arquivos?: { bucket: string; path: string }[]; fotos_anuncio?: string[]; email_final?: boolean } | null;
    depoisDeGravar: { arquivos?: { bucket: string; path: string }[]; fotos_anuncio?: string[]; email_final?: boolean } | null;
    pendentesNaAuditoria: number;
    emailMarcadoNaRepeticao: boolean | null;
    perfilDepois: { cidade: string | null; idiomas: string[]; localTrabalho: unknown; notifEmail: boolean; notifWhatsapp: boolean; categoriasDesligadas: string[] };
    candidaturaAceite: string | null;
    visita: string | null;
    proposta: string | null;
    mensagensSemContratoNoImovelComTerceiros: number;
  };
  apagarF: {
    anuncioSemContrato: number;
    fotosDevolvidas: string[];
    anuncioComContrato: string | null;
    fotosDoComContrato: number;
    anuncioDoFormatoAntigo: string | null;
    fotosNaRepeticao: string[];
  };
  reaplicar: string | null;
  aplicar: { erro1: string | null; erro2: string | null; registos: number; nome: string | null };
  rollback: { erro: string | null; registo: number; funcoes: number; tabela: number; coluna: number; authAntiga: boolean };
  pendentesNoAplicar: number;
};

const VERSAO = "20261205000385";
const noBanco = (url: string, banco: string): string => {
  const u = new URL(url);
  u.pathname = `/${banco}`;
  return u.toString();
};

const A = "00000000-0000-4000-8000-00000000000a";
const B = "00000000-0000-4000-8000-00000000000b";
const C = "00000000-0000-4000-8000-00000000000c";
const D = "00000000-0000-4000-8000-00000000000d";
const E = "00000000-0000-4000-8000-00000000000e";
const F = "00000000-0000-4000-8000-00000000000f";
const P1 = "10000000-0000-4000-8000-000000000001";
const P2 = "10000000-0000-4000-8000-000000000002";
const P3 = "10000000-0000-4000-8000-000000000003";
const P4 = "10000000-0000-4000-8000-000000000004";
const P5 = "10000000-0000-4000-8000-000000000005";
// ORDEM-DUET-1993
const G1 = "00000000-0000-4000-8000-000000000011";
const G2 = "00000000-0000-4000-8000-000000000012";
const G3 = "00000000-0000-4000-8000-000000000013";
const G4 = "00000000-0000-4000-8000-000000000014";
const G5 = "00000000-0000-4000-8000-000000000015";
const G6 = "00000000-0000-4000-8000-000000000016";
const Q = "00000000-0000-4000-8000-000000000017";
const X = "00000000-0000-4000-8000-000000000018";
const P6 = "10000000-0000-4000-8000-000000000006";
const P7 = "10000000-0000-4000-8000-000000000007";
const P8 = "10000000-0000-4000-8000-000000000008";
const P11 = "10000000-0000-4000-8000-000000000011";
const K1 = "30000000-0000-4000-8000-000000000001";
const K3 = "30000000-0000-4000-8000-000000000003";
const K4 = "30000000-0000-4000-8000-000000000004";
const L2 = "20000000-0000-4000-8000-000000000003";

export const FORMA_DE_ANTES = `
  create schema if not exists supabase_migrations;
  create table if not exists supabase_migrations.schema_migrations (version text primary key, name text);
  do $r$ begin
    if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
    if not exists (select 1 from pg_roles where rolname = 'service_role') then create role service_role nologin; end if;
  end $r$;
  create table public.profiles (id uuid primary key, role text not null default 'tenant', qa_admin boolean not null default false,
    full_name text, email text, avatar_url text, bio text, cidade text, idiomas text[] not null default '{}', phone text,
    local_trabalho jsonb, notif_email boolean not null default true, notif_whatsapp boolean not null default true,
    notif_categorias_desligadas text[] not null default '{}', cpf text, cnpj text, linkedin_url text, cidade_frase text,
    company_name text);
  create table public.properties (id uuid primary key, owner_id uuid references public.profiles, status text not null default 'active', draft_data jsonb);
  create table public.property_photos (id serial primary key, property_id uuid references public.properties on delete cascade, url text);
  create table public.leads (id uuid primary key default gen_random_uuid(), property_id uuid references public.properties on delete cascade,
    owner_id uuid, tenant_id uuid, status text, rejected_at timestamptz, reject_reason text);
  create table public.contratos (id uuid primary key default gen_random_uuid(), property_id uuid references public.properties on delete cascade,
    tenant_id uuid, status text, garantia text not null default 'caucao', lead_id uuid);
  create table public.contracts (id uuid primary key default gen_random_uuid(), property_id uuid references public.properties on delete cascade);
  create table public.caucao_acertos (contrato_id uuid, status text, central_decidido_em timestamptz);
  create table public.caucao_prazos (contrato_id uuid, saida_em timestamptz, devolvida_em timestamptz, liberacao_integral_em timestamptz,
    disputa_movimento_em timestamptz, disputa_saida text);
  create table public.cobrancas_fechamento (lead_id uuid, status text);
  create table public.cobranca_mensal_parcelas (contrato_id uuid, confirmado_em timestamptz, vence_em date);
  create table public.contrato_encerramento_pedidos (contrato_id uuid, status text);
  create table public.chamados (id uuid primary key default gen_random_uuid(), usuario_id uuid, status text);
  create table public.visitas_video (id uuid primary key default gen_random_uuid(), owner_id uuid, tenant_id uuid, status text,
    motivo_recusa text, atualizado_em timestamptz);
  create table public.propostas (id uuid primary key default gen_random_uuid(), owner_id uuid, tenant_id uuid, status text, atualizada_em timestamptz);
  create table public.avisos (id uuid primary key default gen_random_uuid(), usuario_id uuid, evento text, prioridade text, titulo text);
  create table public.messages (id serial primary key, conversation_id text, sender_id uuid, receiver_id uuid,
    property_id uuid references public.properties on delete set null, body text);
  create table public.avaliacoes (id serial primary key, autor_id uuid, alvo_id uuid, contrato_id uuid);
  create table public.triagem_vinculos (user_id uuid, path text);
  create table public.documentos_inquilino (tenant_id uuid, lead_id uuid, caminho text, arquivo_eliminado_em timestamptz);
  create table public.tenant_verifications (tenant_id uuid);
  create table public.favorites (tenant_id uuid, property_id uuid);
  create table public.buscas_salvas (usuario_id uuid);
  create table public.pedidos_moradia (inquilino_id uuid);
  create table public.push_tokens (user_id uuid);
  create table public.eventos (id serial primary key, usuario_id uuid, nome text);
  create function public.delete_user_account() returns void language sql as $f$ select $f$;
  revoke all on function public.delete_user_account() from public, anon;
  grant execute on function public.delete_user_account() to authenticated;

  insert into public.profiles (id, role, full_name, email, avatar_url, bio, cidade, phone) values
    ('${A}', 'tenant', 'Ana Morador', 'ana@lab.test', 'https://x/avatars/a.webp', 'bio da Ana', 'Recife', '81999990000'),
    ('${B}', 'owner', 'Bruno Dono', 'bruno@lab.test', null, null, null, null),
    ('${C}', 'owner', 'Clara Dona', 'clara@lab.test', null, null, null, null),
    ('${D}', 'admin', 'Daniel Equipe', 'daniel@lab.test', null, null, null, null),
    ('${E}', 'tenant', 'Eva Ativa', 'eva@lab.test', null, null, null, null),
    ('${F}', 'owner', 'Fabio Dono', 'fabio@lab.test', null, null, null, null);
  insert into public.properties (id, owner_id, status, draft_data) values
    ('${P1}', '${B}', 'active', null), ('${P2}', '${C}', 'active', null),
    ('${P3}', '${F}', 'active', '{"photos":[{"url":"https://x/storage/v1/object/public/property-photos/f/rascunho.webp"}]}'),
    ('${P4}', '${F}', 'active', null), ('${P5}', '${B}', 'active', null);
  insert into public.property_photos (property_id, url) values
    ('${P3}', 'https://x/storage/v1/object/public/property-photos/f/p3.webp'),
    ('${P4}', 'https://x/storage/v1/object/public/property-photos/f/p4.webp');
  insert into public.leads (id, property_id, owner_id, tenant_id, status) values
    ('20000000-0000-4000-8000-000000000001', '${P1}', '${B}', '${A}', 'accepted'),
    ('20000000-0000-4000-8000-000000000002', '${P2}', '${C}', '${A}', 'new');
  insert into public.contratos (property_id, tenant_id, status, lead_id) values
    ('${P1}', '${A}', 'concluido', '20000000-0000-4000-8000-000000000001'),
    ('${P5}', '${E}', 'ativo', null),
    ('${P4}', '${B}', 'concluido', null);
  insert into public.messages (conversation_id, sender_id, receiver_id, property_id, body) values
    ('conv-ab', '${A}', '${B}', '${P1}', 'oi B'), ('conv-ab', '${B}', '${A}', '${P1}', 'oi A'),
    ('conv-ac', '${A}', '${C}', '${P2}', 'oi C'), ('conv-ac', '${C}', '${A}', '${P2}', 'oi A');
  insert into public.avaliacoes (autor_id, alvo_id) values ('${A}', '${B}');
  insert into public.triagem_vinculos values ('${A}', '${A}/vinculo.pdf');
  insert into public.documentos_inquilino values ('${A}', '20000000-0000-4000-8000-000000000001', '${A}/doc-contrato.pdf', null),
    ('${A}', null, '${A}/doc-solto.pdf', null);
  insert into public.tenant_verifications values ('${A}');
  insert into public.favorites values ('${A}', '${P2}');
  insert into public.buscas_salvas values ('${A}');
  insert into public.avisos (usuario_id, evento, prioridade, titulo) values ('${A}', 'x', 'normal', 'aviso da Ana');
  insert into public.pedidos_moradia values ('${A}');
  insert into public.push_tokens values ('${A}');
  insert into public.eventos (usuario_id, nome) values ('${A}', 'entrou'), ('${B}', 'entrou');
  update public.profiles set cpf = '52998224725', cnpj = '11222333000181', linkedin_url = 'https://linkedin.com/in/ana',
    cidade_frase = 'Recife é casa', company_name = 'Ana Ltda' where id = '${A}';

  -- ORDEM-DUET-1993: uma pendência de cada tipo, o dono com contrato ativo, a QA da equipe, o que se lê depois de apagar.
  insert into public.profiles (id, role, qa_admin, full_name, email) values
    ('${G1}', 'tenant', false, 'G1', 'g1@lab.test'), ('${G2}', 'tenant', false, 'G2', 'g2@lab.test'),
    ('${G3}', 'tenant', false, 'G3', 'g3@lab.test'), ('${G4}', 'tenant', false, 'G4', 'g4@lab.test'),
    ('${G5}', 'tenant', false, 'G5', 'g5@lab.test'), ('${G6}', 'owner', false, 'G6', 'g6@lab.test'),
    ('${Q}', 'tenant', true, 'Quésia QA', 'qa@lab.test'), ('${X}', 'tenant', false, 'Xavier', 'x@lab.test');
  insert into public.properties (id, owner_id, status) values
    ('${P6}', '${C}', 'active'), ('${P7}', '${C}', 'active'), ('${P8}', '${G6}', 'active'), ('${P11}', '${F}', 'active');
  insert into public.contratos (id, property_id, tenant_id, status) values
    ('${K1}', '${P6}', '${G1}', 'concluido'), ('${K3}', '${P6}', '${G3}', 'concluido'), ('${K4}', '${P7}', '${G4}', 'concluido');
  insert into public.caucao_acertos (contrato_id, status) values ('${K1}', 'aguardando_confirmacao');
  insert into public.leads (id, property_id, owner_id, tenant_id, status) values ('${L2}', '${P7}', '${C}', '${G2}', 'expired');
  insert into public.cobrancas_fechamento (lead_id, status) values ('${L2}', 'pendente');
  insert into public.cobranca_mensal_parcelas (contrato_id, confirmado_em, vence_em) values ('${K3}', null, current_date - 3);
  insert into public.contrato_encerramento_pedidos (contrato_id, status) values ('${K4}', 'aberto');
  insert into public.chamados (usuario_id, status) values ('${G5}', 'aberto');
  insert into public.contratos (property_id, tenant_id, status) values ('${P8}', '${X}', 'ativo'), ('${P2}', '${X}', 'concluido');
  insert into public.contracts (property_id) values ('${P11}');
  insert into public.property_photos (property_id, url) values ('${P11}', 'https://x/storage/v1/object/public/property-photos/f/p11.webp');
  update public.profiles set idiomas = array['pt', 'en'], local_trabalho = '{"empresa": "Porto Digital"}'::jsonb where id = '${A}';
  insert into public.visitas_video (owner_id, tenant_id, status) values ('${C}', '${A}', 'pedido');
  insert into public.propostas (owner_id, tenant_id, status) values ('${C}', '${A}', 'enviada');
`;

export async function provarA0385(urlDoServidor: string, migracao: string, aplicar: string, rollback: string): Promise<ProvaDa0385> {
  const banco = `prova_0385_${randomBytes(4).toString("hex")}`;
  const adm = postgres(urlDoServidor, { max: 1, onnotice: () => undefined });
  try {
    await adm.unsafe(`create database ${banco}`);
    const db = postgres(noBanco(urlDoServidor, banco), { max: 1, onnotice: () => undefined });
    try {
      const tentar = async (sql: string): Promise<string | null> => {
        try {
          await db.unsafe(sql);
          return null;
        } catch (e) {
          await db.unsafe("rollback").catch(() => undefined);
          return e instanceof Error ? e.message : String(e);
        }
      };
      const contar = async (sql: string) => (await db.unsafe(sql))[0].n as number;
      const pode = async (papel: string, funcao: string) =>
        (await db.unsafe(`select has_function_privilege('${papel}', '${funcao}', 'execute') as p`))[0].p as boolean;
      await db.unsafe(FORMA_DE_ANTES);
      const erroMigracao = await tentar(migracao);

      const portas = {
        anonApagar: await pode("anon", "public.apagar_conta(uuid)"),
        authApagar: await pode("authenticated", "public.apagar_conta(uuid)"),
        authPendencias: await pode("authenticated", "public.pendencias_para_apagar_conta(uuid)"),
        servicoApagar: await pode("service_role", "public.apagar_conta(uuid)"),
        authAntiga: await pode("authenticated", "public.delete_user_account()"),
        authGravarPendentes: await pode("authenticated", "public.gravar_arquivos_pendentes(uuid, jsonb)").catch(() => true),
        servicoGravarPendentes: await pode("service_role", "public.gravar_arquivos_pendentes(uuid, jsonb)").catch(() => false),
      };

      const recusas = {
        equipe: await tentar(`select public.apagar_conta('${D}')`),
        ativo: await tentar(`select public.apagar_conta('${E}')`),
        pendenciasDoAtivo: (await db.unsafe(`select tipo from public.pendencias_para_apagar_conta('${E}') order by 1`)).map((r) => r.tipo as string),
        qa: await tentar(`select public.apagar_conta('${Q}')`),
      };
      const pendencias: ProvaDa0385["pendencias"] = [];
      for (const [pessoa, id] of [["G1 caução", G1], ["G2 taxa", G2], ["G3 parcela", G3], ["G4 encerramento", G4], ["G5 chamado", G5], ["G6 dono com contrato ativo", G6]]) {
        pendencias.push({
          pessoa,
          erro: await tentar(`select public.apagar_conta('${id}')`),
          tipos: (await db.unsafe(`select tipo from public.pendencias_para_apagar_conta('${id}') order by 1`)).map((r) => r.tipo as string),
        });
      }

      // D11: uma falha no fim da transação (a auditoria recusa) deixa a conta intacta.
      await db.unsafe(`create function public.falha_prova() returns trigger language plpgsql as $f$ begin raise exception 'falha no meio'; end $f$;
        create trigger falha_prova before insert on public.contas_apagadas for each row execute function public.falha_prova();`);
      const erroFalha = await tentar(`select public.apagar_conta('${A}')`);
      const falhaNoMeio = {
        erro: erroFalha,
        nomeIntacto: ((await db.unsafe(`select full_name from public.profiles where id = '${A}'`))[0]?.full_name as string) ?? null,
        favoritos: await contar(`select count(*)::int as n from public.favorites where tenant_id = '${A}'`),
        mensagens: await contar(`select count(*)::int as n from public.messages`),
        auditoria: await contar(`select count(*)::int as n from public.contas_apagadas`),
      };
      await db.unsafe(`drop trigger falha_prova on public.contas_apagadas; drop function public.falha_prova();`);

      let arquivos: { bucket: string; path: string }[] = [];
      let erroApagar: string | null = null;
      try {
        const r = await db.unsafe(`select public.apagar_conta('${A}') as r`);
        arquivos = (r[0].r.arquivos ?? []) as { bucket: string; path: string }[];
      } catch (e) {
        erroApagar = e instanceof Error ? e.message : String(e);
      }
      const p = (await db.unsafe(`select full_name, avatar_url, bio, phone, apagada_em, email, cpf, cnpj, linkedin_url, cidade_frase, company_name,
        cidade, idiomas, local_trabalho, notif_email, notif_whatsapp, notif_categorias_desligadas
        from public.profiles where id = '${A}'`))[0];
      const audit = await db.unsafe(`select contagens from public.contas_apagadas where usuario_id = '${A}'`);
      const lerPendentes = async () =>
        ((await db.unsafe(`select arquivos_pendentes as a from public.contas_apagadas where usuario_id = '${A}'`).catch(() => []))[0]?.a ??
          null) as ProvaDa0385["apagarA"]["pendentesGravados"];
      const pendentesGravados = await lerPendentes();
      const devolve = async () => {
        try {
          return (await db.unsafe(`select public.apagar_conta('${A}') as r`))[0].r as ProvaDa0385["apagarA"]["segundaDevolve"];
        } catch {
          return null;
        }
      };
      const avisoDeC = (await db.unsafe(`select titulo from public.avisos where usuario_id = '${C}'`)).map((r) => ({
        titulo: r.titulo as string,
        temNome: /Ana/.test(r.titulo as string),
      }));
      const apagarA = {
        erro: erroApagar,
        perfil: {
          nome: (p?.full_name as string) ?? null,
          foto: (p?.avatar_url as string) ?? null,
          bio: (p?.bio as string) ?? null,
          telefone: (p?.phone as string) ?? null,
          apagada: p?.apagada_em != null,
          email: (p?.email as string) ?? null,
        },
        documentosDoPerfil: {
          cpf: (p?.cpf as string) ?? null,
          cnpj: (p?.cnpj as string) ?? null,
          linkedin: (p?.linkedin_url as string) ?? null,
          cidadeFrase: (p?.cidade_frase as string) ?? null,
          empresa: (p?.company_name as string) ?? null,
        },
        favoritos: await contar(`select count(*)::int as n from public.favorites where tenant_id = '${A}'`),
        buscas: await contar(`select count(*)::int as n from public.buscas_salvas where usuario_id = '${A}'`),
        avisosDeA: await contar(`select count(*)::int as n from public.avisos where usuario_id = '${A}'`),
        pedidos: await contar(`select count(*)::int as n from public.pedidos_moradia where inquilino_id = '${A}'`),
        aparelhos: await contar(`select count(*)::int as n from public.push_tokens where user_id = '${A}'`),
        eventosComA: await contar(`select count(*)::int as n from public.eventos where usuario_id = '${A}'`),
        eventosTotal: await contar(`select count(*)::int as n from public.eventos`),
        triagem: await contar(`select count(*)::int as n from public.triagem_vinculos where user_id = '${A}'`),
        docsLigadosAoContrato: await contar(`select count(*)::int as n from public.documentos_inquilino where caminho like '%doc-contrato%'`),
        docsSoltos: await contar(`select count(*)::int as n from public.documentos_inquilino where caminho like '%doc-solto%'`),
        verificacoes: await contar(`select count(*)::int as n from public.tenant_verifications where tenant_id = '${A}'`),
        mensagensComContrato: await contar(`select count(*)::int as n from public.messages where conversation_id = 'conv-ab'`),
        mensagensSemContrato: await contar(`select count(*)::int as n from public.messages where conversation_id = 'conv-ac'`),
        avaliacoes: await contar(`select count(*)::int as n from public.avaliacoes where autor_id = '${A}'`),
        contratos: await contar(`select count(*)::int as n from public.contratos where tenant_id = '${A}'`),
        candidaturaAberta: ((await db.unsafe(`select status from public.leads where id = '20000000-0000-4000-8000-000000000002'`))[0]?.status as string) ?? null,
        avisoDeC,
        auditoria: { linhas: audit.length, chaves: audit.length ? Object.keys(audit[0].contagens as object).sort() : [] },
        arquivos,
        pendentesGravados,
        segunda: await tentar(`select public.apagar_conta('${A}')`),
        segundaDevolve: await devolve(),
        depoisDeGravar: await (async () => {
          // O servidor removeu o avatar e enviou o e-mail final; o resto falhou e fica na lista.
          const ficam = JSON.stringify({ arquivos: arquivos.filter((x) => x.bucket !== "avatars"), fotos: [], email_final: false });
          const erro = await tentar(`select public.gravar_arquivos_pendentes('${A}', '${ficam}'::jsonb)`);
          return erro ? { arquivos: [{ bucket: "<erro>", path: erro }] } : await devolve();
        })(),
        // N7 (ORDEM-DUET-1997): o servidor grava com o e-mail final marcado (falhou) e a repetição lê a marca.
        emailMarcadoNaRepeticao: await (async () => {
          const marca = JSON.stringify({ arquivos: [], fotos: [], email_final: true });
          if (await tentar(`select public.gravar_arquivos_pendentes('${A}', '${marca}'::jsonb)`)) return null;
          const r = await devolve();
          await tentar(`select public.gravar_arquivos_pendentes('${A}', '${JSON.stringify({ arquivos: arquivos.filter((x) => x.bucket !== "avatars"), fotos: [], email_final: false })}'::jsonb)`);
          return r?.email_final ?? null;
        })(),
        pendentesNaAuditoria: await contar(
          `select count(*)::int as n from public.contas_apagadas where usuario_id = '${A}' and jsonb_array_length(arquivos_pendentes -> 'arquivos') = 2`,
        ).catch(() => -1),
        perfilDepois: {
          cidade: (p?.cidade as string) ?? null,
          idiomas: (p?.idiomas as string[]) ?? [],
          localTrabalho: p?.local_trabalho ?? null,
          notifEmail: p?.notif_email as boolean,
          notifWhatsapp: p?.notif_whatsapp as boolean,
          categoriasDesligadas: ([...((p?.notif_categorias_desligadas as string[]) ?? [])]).sort(),
        },
        candidaturaAceite: ((await db.unsafe(`select status from public.leads where id = '20000000-0000-4000-8000-000000000001'`))[0]?.status as string) ?? null,
        visita: ((await db.unsafe(`select status from public.visitas_video where tenant_id = '${A}'`))[0]?.status as string) ?? null,
        proposta: ((await db.unsafe(`select status from public.propostas where tenant_id = '${A}'`))[0]?.status as string) ?? null,
        mensagensSemContratoNoImovelComTerceiros: await contar(`select count(*)::int as n from public.messages where property_id = '${P2}'`),
      };

      let fotosDevolvidas: string[] = [];
      try {
        const r = await db.unsafe(`select public.apagar_conta('${F}') as r`);
        fotosDevolvidas = ((r[0].r.fotos_anuncio ?? []) as string[]).sort();
      } catch {
        fotosDevolvidas = ["<erro>"];
      }
      const apagarF = {
        anuncioSemContrato: await contar(`select count(*)::int as n from public.properties where id = '${P3}'`),
        fotosDevolvidas,
        anuncioComContrato: ((await db.unsafe(`select status from public.properties where id = '${P4}'`))[0]?.status as string) ?? null,
        fotosDoComContrato: await contar(`select count(*)::int as n from public.property_photos where property_id = '${P4}'`),
        anuncioDoFormatoAntigo: ((await db.unsafe(`select status from public.properties where id = '${P11}'`))[0]?.status as string) ?? null,
        // N3 (ORDEM-DUET-1997): a repetição de uma conta com fotos de anúncio pendentes devolve as fotos.
        fotosNaRepeticao: await (async () => {
          try {
            const r = await db.unsafe(`select public.apagar_conta('${F}') as r`);
            return ((r[0].r.fotos_anuncio ?? []) as string[]).sort();
          } catch {
            return ["<erro>"];
          }
        })(),
      };

      const reaplicar = await tentar(migracao);
      const erro1 = await tentar(aplicar);
      const erro2 = await tentar(aplicar);
      const reg = await db.unsafe(`select name from supabase_migrations.schema_migrations where version = '${VERSAO}'`);
      const pendentesNoAplicar = await contar(
        `select count(*)::int as n from information_schema.columns where table_name = 'contas_apagadas' and column_name = 'arquivos_pendentes'`,
      );
      const erroRb = await tentar(rollback);
      return {
        erroMigracao,
        portas,
        recusas,
        pendencias,
        falhaNoMeio,
        apagarA,
        apagarF,
        reaplicar,
        aplicar: { erro1, erro2, registos: reg.length, nome: (reg[0]?.name as string | undefined) ?? null },
        pendentesNoAplicar,
        rollback: {
          erro: erroRb,
          registo: await contar(`select count(*)::int as n from supabase_migrations.schema_migrations where version = '${VERSAO}'`),
          funcoes: await contar(`select count(*)::int as n from pg_proc where proname in ('apagar_conta', 'pendencias_para_apagar_conta', 'gravar_arquivos_pendentes')`),
          tabela: await contar(`select count(*)::int as n from information_schema.tables where table_name = 'contas_apagadas'`),
          coluna: await contar(`select count(*)::int as n from information_schema.columns where table_name = 'profiles' and column_name = 'apagada_em'`),
          authAntiga: await pode("authenticated", "public.delete_user_account()"),
        },
      };
    } finally {
      await db.end();
    }
  } finally {
    await adm.unsafe(`drop database if exists ${banco} with (force)`).catch(() => undefined);
    await adm.end();
  }
}
