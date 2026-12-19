-- E1387, vistoria guiada, F2 do servidor (contrato f2-servidor.2, docs/vistoria-guiada/f2-contrato-servidor.md).
-- As tabelas da vistoria guiada (prefixo vistoria_guiada_), o bucket privado das mídias e as funções que as rotas do
-- site chamam com a sessão da pessoa. Ninguém lê nem grava as tabelas diretamente: RLS ligada, sem política e sem
-- permissão para authenticated nem anon. Cada função confere a conta (auth.uid()), a parte do contrato, a fase e o
-- papel pela MESMA matriz do contrato (vistoria_guiada_permite = PERMISSOES em src/lib/vistoria-guiada/contrato-f2.ts).
-- Trava 9.1: uma conta que não é a da captura não escreve a captura, nem por fora da rota.
-- Nenhuma coluna de coordenadas em tabela nenhuma; a localização da pessoa não sai do aparelho.

-- ── 1. Tabelas ──

create table if not exists public.vistoria_guiada_vistorias (
  id uuid primary key default gen_random_uuid(),
  contrato_id uuid not null references public.contratos(id) on delete restrict,
  momento text not null check (momento in ('entrada', 'saida')),
  fase text not null default 'captura' check (fase in ('captura', 'conferencia', 'divergencia', 'registro', 'cancelada')),
  conta_captura uuid not null references auth.users(id) on delete restrict,
  conta_conferencia uuid not null references auth.users(id) on delete restrict,
  avaliador_id uuid references auth.users(id) on delete set null,
  minutos_previstos integer not null check (minutos_previstos >= 0),
  primeiro_comodo text not null check (char_length(primeiro_comodo) between 1 and 80),
  capa_ref text,
  enviada_em timestamptz,
  conferida_em timestamptz,
  versao_do_estado integer not null default 1,
  criada_em timestamptz not null default now(),
  atualizada_em timestamptz not null default now(),
  constraint vistoria_guiada_vistorias_contas_chk check (conta_captura <> conta_conferencia),
  constraint vistoria_guiada_vistorias_uma_por_momento unique (contrato_id, momento)
);
comment on table public.vistoria_guiada_vistorias is 'E1387 F2: a vistoria guiada de um contrato, por momento. Fase só muda pelas funções do servidor.';

create table if not exists public.vistoria_guiada_comodos (
  vistoria_id uuid not null references public.vistoria_guiada_vistorias(id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  ordem integer not null,
  nome text not null check (char_length(nome) between 1 and 120),
  minutos integer not null check (minutos >= 0),
  em text not null check (char_length(em) between 1 and 80),
  foto_ref text,
  vagas text[] not null check (cardinality(vagas) > 0),
  -- f2-servidor.5 (§61): a marca do cômodo não vistoriado (o motivo já filtrado pela rota); null sem marca.
  nao_vistoriado_motivo text check (nao_vistoriado_motivo is null or char_length(nao_vistoriado_motivo) between 1 and 280),
  nao_vistoriado_em timestamptz,
  constraint vistoria_guiada_comodos_nao_vistoriado_chk check ((nao_vistoriado_motivo is null) = (nao_vistoriado_em is null)),
  primary key (vistoria_id, id)
);

create table if not exists public.vistoria_guiada_itens (
  vistoria_id uuid not null,
  id text not null check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  comodo_id text not null,
  ordem integer not null,
  nome text not null check (char_length(nome) between 1 and 120),
  modo text check (modo in ('testado', 'observado')),
  como text check (como is null or char_length(como) between 1 and 280),
  incluido_na_leitura boolean not null default false,
  primary key (vistoria_id, id),
  foreign key (vistoria_id, comodo_id) references public.vistoria_guiada_comodos(vistoria_id, id) on delete cascade
);

create table if not exists public.vistoria_guiada_marcas (
  id bigint generated always as identity primary key,
  vistoria_id uuid not null,
  item_id text not null,
  modo text not null check (modo in ('testado', 'observado')),
  estado text check (estado in ('OK', 'Desgaste normal', 'Sujeira', 'Dano', 'Falta', 'Não verificado')),
  nota text check (nota is null or char_length(nota) between 1 and 280),
  marcado_por uuid not null references auth.users(id) on delete restrict,
  tocado_em timestamptz not null,
  criado_em timestamptz not null default now(),
  foreign key (vistoria_id, item_id) references public.vistoria_guiada_itens(vistoria_id, id) on delete cascade
);
create index if not exists vistoria_guiada_marcas_ultima on public.vistoria_guiada_marcas (vistoria_id, item_id, id desc);

create table if not exists public.vistoria_guiada_localizacoes (
  id bigint generated always as identity primary key,
  vistoria_id uuid not null references public.vistoria_guiada_vistorias(id) on delete cascade,
  conta uuid not null references auth.users(id) on delete restrict,
  dentro_do_raio boolean not null,
  precisao_m integer check (precisao_m is null or precisao_m >= 0),
  medida_em timestamptz not null,
  recebida_em timestamptz not null default now()
);
create index if not exists vistoria_guiada_localizacoes_ultima on public.vistoria_guiada_localizacoes (vistoria_id, conta, id desc);

create table if not exists public.vistoria_guiada_divergencias (
  id uuid primary key default gen_random_uuid(),
  vistoria_id uuid not null,
  -- f2-servidor.6 (§63): a divergência é de um item OU de um cômodo marcado não vistoriado, nunca dos dois.
  item_id text,
  comodo_id text,
  etapa text not null default 'contestacao' check (etapa in ('contestacao', 'analise', 'avaliador', 'resolvida')),
  tipo text not null default 'comparacao' check (tipo in ('comparacao', 'pendente')),
  pedido text check (pedido is null or char_length(pedido) between 1 and 280),
  pedido_para uuid references auth.users(id) on delete set null,
  estado_final text check (estado_final in ('OK', 'Desgaste normal', 'Sujeira', 'Dano', 'Falta', 'Não verificado')),
  decidida_por uuid references auth.users(id) on delete set null,
  resolvida_em timestamptz,
  criada_em timestamptz not null default now(),
  unique (vistoria_id, item_id),
  unique (vistoria_id, comodo_id),
  constraint vistoria_guiada_divergencias_alvo_chk check ((item_id is null) <> (comodo_id is null)),
  foreign key (vistoria_id, item_id) references public.vistoria_guiada_itens(vistoria_id, id) on delete cascade,
  foreign key (vistoria_id, comodo_id) references public.vistoria_guiada_comodos(vistoria_id, id) on delete cascade
);

create table if not exists public.vistoria_guiada_midias (
  id uuid primary key default gen_random_uuid(),
  vistoria_id uuid not null references public.vistoria_guiada_vistorias(id) on delete cascade,
  finalidade text not null check (finalidade in ('captura', 'contestacao', 'pedido-da-equipe')),
  fase text not null check (fase in ('captura', 'conferencia', 'divergencia')),
  tipo text not null check (tipo in ('foto', 'video')),
  origem text not null check (origem = 'camera-do-app'),
  som boolean,
  mime text not null check (mime in ('image/jpeg', 'video/mp4', 'video/quicktime')),
  bytes bigint not null check (bytes > 0 and bytes <= 104857600),
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  comodo_id text not null,
  item_id text,
  vaga text,
  divergencia_id uuid references public.vistoria_guiada_divergencias(id) on delete cascade,
  autor uuid not null references auth.users(id) on delete restrict,
  tirada_em timestamptz not null,
  recebida_em timestamptz not null default now(),
  dentro_do_raio boolean not null,
  precisao_m integer check (precisao_m is null or precisao_m >= 0),
  duracao_s numeric check (duracao_s is null or (duracao_s > 0 and duracao_s <= 60)),
  substitui uuid references public.vistoria_guiada_midias(id) on delete set null,
  caminho text not null unique,
  confirmar_ate timestamptz not null,
  confirmada_em timestamptz,
  substituida_em timestamptz,
  constraint vistoria_guiada_midias_som_chk check ((tipo = 'video') = (som is not null) and som is distinct from true),
  constraint vistoria_guiada_midias_tipo_chk check ((tipo = 'foto') = (mime = 'image/jpeg')),
  foreign key (vistoria_id, comodo_id) references public.vistoria_guiada_comodos(vistoria_id, id) on delete cascade
);
create index if not exists vistoria_guiada_midias_pendentes on public.vistoria_guiada_midias (confirmar_ate) where confirmada_em is null;
create index if not exists vistoria_guiada_midias_da_vistoria on public.vistoria_guiada_midias (vistoria_id) where confirmada_em is not null and substituida_em is null;

create table if not exists public.vistoria_guiada_sugestoes (
  id uuid primary key default gen_random_uuid(),
  vistoria_id uuid not null,
  comodo_id text not null,
  item_id text,
  item text not null check (char_length(item) between 1 and 120),
  leitura text not null check (char_length(leitura) between 1 and 280),
  status text not null check (status in ('aberto', 'novo', 'confirmado', 'corrigido', 'descartado')),
  correcao text check (correcao is null or char_length(correcao) between 1 and 280),
  respondida_por uuid references auth.users(id) on delete set null,
  respondida_em timestamptz,
  -- f2-servidor.3: a foto que a leitura automática leu (gravada pelo serviço da F3).
  midia_id uuid references public.vistoria_guiada_midias(id) on delete set null,
  criada_em timestamptz not null default now(),
  foreign key (vistoria_id, comodo_id) references public.vistoria_guiada_comodos(vistoria_id, id) on delete cascade
);

create table if not exists public.vistoria_guiada_conferencias (
  vistoria_id uuid not null,
  item_id text not null,
  estado text not null default 'aberto' check (estado in ('aberto', 'aceito', 'contestado')),
  nota text check (nota is null or char_length(nota) between 1 and 280),
  foto_midia_id uuid references public.vistoria_guiada_midias(id) on delete set null,
  por uuid references auth.users(id) on delete restrict,
  tocado_em timestamptz,
  contestado_em timestamptz,
  atualizado_em timestamptz not null default now(),
  primary key (vistoria_id, item_id),
  constraint vistoria_guiada_conferencias_nota_chk check (estado <> 'contestado' or nota is not null),
  constraint vistoria_guiada_conferencias_contestado_chk check ((estado = 'contestado') = (contestado_em is not null)),
  foreign key (vistoria_id, item_id) references public.vistoria_guiada_itens(vistoria_id, id) on delete cascade
);

-- f2-servidor.6 (§63): a resposta da conferência a um cômodo marcado não vistoriado. Ligada ao cômodo, nunca a um
-- item: os itens desse cômodo ficam fora da conferência item a item.
create table if not exists public.vistoria_guiada_conferencias_comodos (
  vistoria_id uuid not null,
  comodo_id text not null,
  estado text not null check (estado in ('aceito', 'contestado')),
  motivo text check (motivo is null or char_length(motivo) between 1 and 280),
  por uuid not null references auth.users(id) on delete restrict,
  tocado_em timestamptz not null,
  contestado_em timestamptz,
  atualizado_em timestamptz not null default now(),
  primary key (vistoria_id, comodo_id),
  constraint vistoria_guiada_conferencias_comodos_motivo_chk check ((estado = 'contestado') = (motivo is not null)),
  constraint vistoria_guiada_conferencias_comodos_contestado_chk check ((estado = 'contestado') = (contestado_em is not null)),
  foreign key (vistoria_id, comodo_id) references public.vistoria_guiada_comodos(vistoria_id, id) on delete cascade
);

create table if not exists public.vistoria_guiada_registros (
  vistoria_id uuid not null references public.vistoria_guiada_vistorias(id) on delete restrict,
  versao integer not null check (versao >= 1),
  codigo text not null unique,
  motivo text,
  retrato jsonb not null,
  criado_em timestamptz not null default now(),
  primary key (vistoria_id, versao)
);

create table if not exists public.vistoria_guiada_aceites (
  vistoria_id uuid not null,
  versao integer not null,
  conta uuid not null references auth.users(id) on delete restrict,
  papel text not null check (papel in ('captura', 'conferencia')),
  em timestamptz not null default now(),
  primary key (vistoria_id, versao, conta),
  foreign key (vistoria_id, versao) references public.vistoria_guiada_registros(vistoria_id, versao) on delete restrict
);

create table if not exists public.vistoria_guiada_idempotencia (
  conta uuid not null,
  chave uuid not null,
  rota text not null,
  hash text not null,
  estado integer,
  resposta jsonb,
  criado_em timestamptz not null default now(),
  primary key (conta, chave)
);
create index if not exists vistoria_guiada_idempotencia_criado on public.vistoria_guiada_idempotencia (criado_em);

create sequence if not exists public.vistoria_guiada_registro_seq;

-- ── 2. Ninguém lê nem grava direto ──

alter table public.vistoria_guiada_vistorias enable row level security;
alter table public.vistoria_guiada_comodos enable row level security;
alter table public.vistoria_guiada_itens enable row level security;
alter table public.vistoria_guiada_marcas enable row level security;
alter table public.vistoria_guiada_localizacoes enable row level security;
alter table public.vistoria_guiada_midias enable row level security;
alter table public.vistoria_guiada_sugestoes enable row level security;
alter table public.vistoria_guiada_conferencias enable row level security;
alter table public.vistoria_guiada_conferencias_comodos enable row level security;
alter table public.vistoria_guiada_divergencias enable row level security;
alter table public.vistoria_guiada_registros enable row level security;
alter table public.vistoria_guiada_aceites enable row level security;
alter table public.vistoria_guiada_idempotencia enable row level security;

revoke all on public.vistoria_guiada_vistorias from public, anon, authenticated;
revoke all on public.vistoria_guiada_comodos from public, anon, authenticated;
revoke all on public.vistoria_guiada_itens from public, anon, authenticated;
revoke all on public.vistoria_guiada_marcas from public, anon, authenticated;
revoke all on public.vistoria_guiada_localizacoes from public, anon, authenticated;
revoke all on public.vistoria_guiada_midias from public, anon, authenticated;
revoke all on public.vistoria_guiada_sugestoes from public, anon, authenticated;
revoke all on public.vistoria_guiada_conferencias from public, anon, authenticated;
revoke all on public.vistoria_guiada_conferencias_comodos from public, anon, authenticated;
revoke all on public.vistoria_guiada_divergencias from public, anon, authenticated;
revoke all on public.vistoria_guiada_registros from public, anon, authenticated;
revoke all on public.vistoria_guiada_aceites from public, anon, authenticated;
revoke all on public.vistoria_guiada_idempotencia from public, anon, authenticated;
revoke all on sequence public.vistoria_guiada_registro_seq from public, anon, authenticated;

-- O servidor (service_role): só as rotinas que limpam (mídia não confirmada em 15 min, chaves de idempotência de 24 h).
grant select, delete on public.vistoria_guiada_idempotencia to service_role;
grant select, delete on public.vistoria_guiada_midias to service_role;

-- O registro de estado do imóvel e os aceites não se editam nem se apagam.
create or replace function public.vistoria_guiada_imutavel() returns trigger
language plpgsql set search_path = public as $f$
begin
  raise exception 'O registro de estado do imóvel não se edita nem se apaga.' using errcode = '42501';
end;
$f$;
drop trigger if exists vistoria_guiada_registros_imutavel on public.vistoria_guiada_registros;
create trigger vistoria_guiada_registros_imutavel before update or delete on public.vistoria_guiada_registros
  for each row execute function public.vistoria_guiada_imutavel();
drop trigger if exists vistoria_guiada_aceites_imutavel on public.vistoria_guiada_aceites;
create trigger vistoria_guiada_aceites_imutavel before update or delete on public.vistoria_guiada_aceites
  for each row execute function public.vistoria_guiada_imutavel();

-- ── 3. O bucket privado das mídias ──
-- Sem política nenhuma em storage.objects: ninguém lista nem lê; só o servidor emite links assinados (envio e leitura).

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('vistoria-guiada', 'vistoria-guiada', false, 104857600, array['image/jpeg', 'video/mp4', 'video/quicktime'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- ── 4. A matriz e as ajudas ──

-- A MESMA matriz do contrato (PERMISSOES): para cada ação e fase, os papéis que podem.
create or replace function public.vistoria_guiada_permite(p_acao text, p_fase text) returns text[]
language sql immutable set search_path = public as $f$
  select (case p_acao
    when 'acesso' then case p_fase when 'captura' then '{captura,conferencia}' when 'conferencia' then '{captura,conferencia}' when 'divergencia' then '{captura,conferencia}' when 'registro' then '{captura,conferencia}' when 'cancelada' then '{}' end
    when 'lista' then case p_fase when 'captura' then '{captura,conferencia}' when 'conferencia' then '{captura,conferencia}' when 'divergencia' then '{captura,conferencia}' when 'registro' then '{captura,conferencia}' when 'cancelada' then '{captura,conferencia}' end
    when 'vistoria' then case p_fase when 'captura' then '{captura}' when 'conferencia' then '{conferencia}' when 'divergencia' then '{captura,conferencia}' when 'registro' then '{captura,conferencia}' when 'cancelada' then '{}' end
    when 'pontoDoImovel' then case p_fase when 'captura' then '{captura}' when 'conferencia' then '{conferencia}' when 'divergencia' then '{captura,conferencia}' when 'registro' then '{}' when 'cancelada' then '{}' end
    when 'localizacao' then case p_fase when 'captura' then '{captura}' when 'conferencia' then '{conferencia}' when 'divergencia' then '{captura,conferencia}' when 'registro' then '{}' when 'cancelada' then '{}' end
    when 'midiaDaCaptura' then case p_fase when 'captura' then '{captura}' when 'conferencia' then '{}' when 'divergencia' then '{}' when 'registro' then '{}' when 'cancelada' then '{}' end
    when 'midiaDaContestacao' then case p_fase when 'captura' then '{}' when 'conferencia' then '{conferencia}' when 'divergencia' then '{}' when 'registro' then '{}' when 'cancelada' then '{}' end
    when 'midiaPedidaPelaEquipe' then case p_fase when 'captura' then '{}' when 'conferencia' then '{}' when 'divergencia' then '{captura,conferencia}' when 'registro' then '{}' when 'cancelada' then '{}' end
    when 'confirmarMidia' then case p_fase when 'captura' then '{captura}' when 'conferencia' then '{conferencia}' when 'divergencia' then '{captura,conferencia}' when 'registro' then '{}' when 'cancelada' then '{}' end
    when 'marca' then case p_fase when 'captura' then '{captura}' when 'conferencia' then '{}' when 'divergencia' then '{}' when 'registro' then '{}' when 'cancelada' then '{}' end
    when 'respostaDaSugestao' then case p_fase when 'captura' then '{captura}' when 'conferencia' then '{}' when 'divergencia' then '{}' when 'registro' then '{}' when 'cancelada' then '{}' end
    when 'enviarCaptura' then case p_fase when 'captura' then '{captura}' when 'conferencia' then '{}' when 'divergencia' then '{}' when 'registro' then '{}' when 'cancelada' then '{}' end
    when 'naoVistoriado' then case p_fase when 'captura' then '{captura}' when 'conferencia' then '{}' when 'divergencia' then '{}' when 'registro' then '{}' when 'cancelada' then '{}' end
    when 'conferenciaDoItem' then case p_fase when 'captura' then '{}' when 'conferencia' then '{conferencia}' when 'divergencia' then '{}' when 'registro' then '{}' when 'cancelada' then '{}' end
    when 'respostaDoComodo' then case p_fase when 'captura' then '{}' when 'conferencia' then '{conferencia}' when 'divergencia' then '{}' when 'registro' then '{}' when 'cancelada' then '{}' end
    when 'enviarConferencia' then case p_fase when 'captura' then '{}' when 'conferencia' then '{conferencia}' when 'divergencia' then '{}' when 'registro' then '{}' when 'cancelada' then '{}' end
    when 'aceiteDoRegistro' then case p_fase when 'captura' then '{}' when 'conferencia' then '{}' when 'divergencia' then '{}' when 'registro' then '{captura,conferencia}' when 'cancelada' then '{}' end
  end)::text[];
$f$;

-- Erro com o código do contrato: a rota lê "vg:<codigo>" e, em "incompleta", o detalhe com o que falta.
create or replace function public.vistoria_guiada_erro(p_codigo text, p_detalhe jsonb default null) returns void
language plpgsql set search_path = public as $f$
begin
  raise exception using errcode = 'P0001', message = 'vg:' || p_codigo, detail = coalesce(p_detalhe::text, '');
end;
$f$;

-- §68 (cura B): os filtros de texto também na base. As funções das pessoas são security definer e têm execute para
-- authenticated, por isso podem ser chamadas sem a rota; a rota mascara primeiro (guardContactInfo), e aqui RECUSA-SE
-- (nunca se mascara) o texto que ainda traga telefone, e-mail, CPF ou RG, pelas regras das mensagens: o CPF e o RG pela
-- contem_documento (0354, o espelho das regras de documento do contact-guard.ts); o e-mail e o telefone (10 a 13
-- dígitos) pelos padrões do mask_contact (0378). Como no contact-guard.ts, os ids (UUID) e o número de um documento da
-- plataforma (prefixo-20xx-6 dígitos) não são contato; com uma cauda de 10 a 13 dígitos é um telefone disfarçado.
-- Um texto que veio pela rota já não traz nada disto e passa; só a chamada direta com um contato é recusada.
create or replace function public.vistoria_guiada_texto_ok(t text) returns boolean
language plpgsql immutable set search_path = public as $f$
declare
  r text;
  m text;
begin
  if t is null then return true; end if;
  r := regexp_replace(t, '\y[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\y', '§', 'gi');
  if r ~ '\m(REC|CAU|DEV|PRV|CND|PRT|ENC|INF|RPG|RSV|REG|VIS|DOS)-(20\d{2})-\d{10,13}\M' then return false; end if;
  r := regexp_replace(r, '\m(REC|CAU|DEV|PRV|CND|PRT|ENC|INF|RPG|RSV|REG|VIS|DOS)-(20\d{2})-\d{6}\M', '§', 'g');
  if public.contem_documento(r) then return false; end if;
  if r ~ '[[:alnum:]_.+-]+@[[:alnum:]_-]+\.[[:alnum:]_.-]{2,}' then return false; end if;
  for m in select (regexp_matches(r, '\+?\d[[:digit:][:space:]().-]{7,}\d', 'g'))[1] loop
    if length(regexp_replace(m, '\D', '', 'g')) between 10 and 13 then return false; end if;
  end loop;
  return true;
end;
$f$;

create or replace function public.vistoria_guiada_papel(v public.vistoria_guiada_vistorias) returns text
language sql stable set search_path = public as $f$
  select case when auth.uid() = v.conta_captura then 'captura' when auth.uid() = v.conta_conferencia then 'conferencia' end;
$f$;

-- A porta de todas as funções das pessoas: a vistoria existe e a conta é parte (senão o MESMO 404), não está
-- cancelada, e a matriz deixa este papel fazer esta ação nesta fase. p_trancar: as gravações trancam a linha.
create or replace function public.vistoria_guiada_exigir(p_vistoria uuid, p_acao text, p_trancar boolean default false)
returns public.vistoria_guiada_vistorias
language plpgsql set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  v_papel text;
begin
  if p_trancar then
    select * into v from public.vistoria_guiada_vistorias where id = p_vistoria for update;
  else
    select * into v from public.vistoria_guiada_vistorias where id = p_vistoria;
  end if;
  if not found then perform public.vistoria_guiada_erro('nao_encontrada'); end if;
  v_papel := public.vistoria_guiada_papel(v);
  if v_papel is null then perform public.vistoria_guiada_erro('nao_encontrada'); end if;
  if v.fase = 'cancelada' then perform public.vistoria_guiada_erro('vistoria_fechada'); end if;
  if not (v_papel = any (public.vistoria_guiada_permite(p_acao, v.fase))) then
    perform public.vistoria_guiada_erro('fase_nao_permite');
  end if;
  return v;
end;
$f$;

create or replace function public.vistoria_guiada_tocar(p_vistoria uuid) returns integer
language sql set search_path = public as $f$
  update public.vistoria_guiada_vistorias set versao_do_estado = versao_do_estado + 1, atualizada_em = now()
   where id = p_vistoria returning versao_do_estado;
$f$;

-- A última marca de cada item (estado null: desfeita).
create or replace function public.vistoria_guiada_marcas_atuais(p_vistoria uuid)
returns table (item_id text, modo text, estado text, nota text)
language sql stable set search_path = public as $f$
  select distinct on (m.item_id) m.item_id, m.modo, m.estado, m.nota
    from public.vistoria_guiada_marcas m where m.vistoria_id = p_vistoria
   order by m.item_id, m.id desc;
$f$;

-- A conta da sessão tem ação nesta vistoria, nesta fase.
create or replace function public.vistoria_guiada_a_agir(v public.vistoria_guiada_vistorias) returns boolean
language sql stable set search_path = public as $f$
  select case v.fase
    when 'captura' then auth.uid() = v.conta_captura
    when 'conferencia' then auth.uid() = v.conta_conferencia
    when 'divergencia' then exists (
      select 1 from public.vistoria_guiada_divergencias d
       where d.vistoria_id = v.id and d.pedido_para = auth.uid() and d.pedido is not null and d.etapa <> 'resolvida')
    when 'registro' then not exists (
      select 1 from public.vistoria_guiada_aceites a
       where a.vistoria_id = v.id and a.conta = auth.uid()
         and a.versao = (select max(r.versao) from public.vistoria_guiada_registros r where r.vistoria_id = v.id))
    else false end;
$f$;

-- O registro de estado do imóvel: um retrato imutável de cada item, com as contagens.
create or replace function public.vistoria_guiada_novo_registro(p_vistoria uuid, p_motivo text) returns jsonb
language plpgsql set search_path = public as $f$
declare
  v_versao integer;
  v_codigo text;
  v_retrato jsonb;
begin
  select coalesce(max(versao), 0) + 1 into v_versao from public.vistoria_guiada_registros where vistoria_id = p_vistoria;
  v_codigo := 'RE-' || to_char(now() at time zone 'America/Sao_Paulo', 'YYMM') || '-' || lpad(nextval('public.vistoria_guiada_registro_seq')::text, 4, '0');
  select jsonb_build_object(
    'itens', coalesce(jsonb_agg(jsonb_build_object(
      'comodoId', i.comodo_id, 'comodo', c.nome, 'itemId', i.id, 'nome', i.nome, 'modo', m.modo,
      -- f2-servidor.5: os itens de um cômodo marcado não vistoriado ficam «Não verificado», por derivação.
      'estado', coalesce(d.estado_final, case when c.nao_vistoriado_motivo is not null then 'Não verificado' end, m.estado),
      'nota', m.nota, 'conferencia', f.estado,
      'midias', coalesce((select jsonb_agg(x.id order by x.tirada_em) from public.vistoria_guiada_midias x
                           where x.vistoria_id = p_vistoria and x.item_id = i.id and x.confirmada_em is not null and x.substituida_em is null), '[]'::jsonb)
    ) order by c.ordem, i.ordem), '[]'::jsonb),
    'naoVistoriados', coalesce((select jsonb_agg(jsonb_build_object('comodoId', k.id, 'comodo', k.nome, 'motivo', k.nao_vistoriado_motivo,
                                  'conferencia', (select r.estado from public.vistoria_guiada_conferencias_comodos r where r.vistoria_id = p_vistoria and r.comodo_id = k.id)) order by k.ordem)
                                  from public.vistoria_guiada_comodos k where k.vistoria_id = p_vistoria and k.nao_vistoriado_motivo is not null), '[]'::jsonb),
    'contagens', jsonb_build_object(
      'comodos', (select count(*) from public.vistoria_guiada_comodos where vistoria_id = p_vistoria),
      'fotos', (select count(*) from public.vistoria_guiada_midias where vistoria_id = p_vistoria and tipo = 'foto' and confirmada_em is not null and substituida_em is null),
      'videoSegundos', (select coalesce(round(sum(duracao_s)), 0) from public.vistoria_guiada_midias where vistoria_id = p_vistoria and tipo = 'video' and confirmada_em is not null and substituida_em is null)
    ))
    into v_retrato
    from public.vistoria_guiada_itens i
    join public.vistoria_guiada_comodos c on c.vistoria_id = i.vistoria_id and c.id = i.comodo_id
    left join public.vistoria_guiada_marcas_atuais(p_vistoria) m on m.item_id = i.id
    left join public.vistoria_guiada_conferencias f on f.vistoria_id = i.vistoria_id and f.item_id = i.id
    left join public.vistoria_guiada_divergencias d on d.vistoria_id = i.vistoria_id and d.item_id = i.id
   where i.vistoria_id = p_vistoria;
  insert into public.vistoria_guiada_registros (vistoria_id, versao, codigo, motivo, retrato)
    values (p_vistoria, v_versao, v_codigo, p_motivo, v_retrato);
  return public.vistoria_guiada_registro_json(p_vistoria);
end;
$f$;

-- O registro atual (última versão) na forma do contrato, ou null.
create or replace function public.vistoria_guiada_registro_json(p_vistoria uuid) returns jsonb
language sql stable set search_path = public as $f$
  select jsonb_build_object(
    'codigo', r.codigo, 'versao', r.versao, 'motivoDaVersao', r.motivo, 'criadoEm', r.criado_em,
    'aceites', coalesce((select jsonb_agg(jsonb_build_object('papel', a.papel, 'em', a.em) order by a.em)
                           from public.vistoria_guiada_aceites a where a.vistoria_id = r.vistoria_id and a.versao = r.versao), '[]'::jsonb),
    'aceitoPelosDois', (select count(distinct a.papel) = 2 from public.vistoria_guiada_aceites a where a.vistoria_id = r.vistoria_id and a.versao = r.versao))
    from public.vistoria_guiada_registros r
   where r.vistoria_id = p_vistoria
   order by r.versao desc limit 1;
$f$;

-- ── 5. As funções das pessoas (rotas do site, com a sessão da pessoa) ──

-- A fase, o papel e se a conta é o avaliador designado: a rota confere a matriz antes de ler o corpo.
create or replace function public.vistoria_guiada_portao(p_vistoria uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
begin
  select * into v from public.vistoria_guiada_vistorias where id = p_vistoria;
  if not found or (public.vistoria_guiada_papel(v) is null and v.avaliador_id is distinct from auth.uid()) then
    perform public.vistoria_guiada_erro('nao_encontrada');
  end if;
  return jsonb_build_object('fase', v.fase, 'papel', public.vistoria_guiada_papel(v), 'avaliador', v.avaliador_id = auth.uid());
end;
$f$;

create or replace function public.vistoria_guiada_lista(p_momento text) returns jsonb
language plpgsql stable security definer set search_path = public as $f$
begin
  if auth.uid() is null then perform public.vistoria_guiada_erro('nao_encontrada'); end if;
  if p_momento is not null and p_momento not in ('entrada', 'saida') then perform public.vistoria_guiada_erro('pedido_invalido'); end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', v.id, 'momento', v.momento, 'fase', v.fase, 'papel', public.vistoria_guiada_papel(v),
      'aAgir', public.vistoria_guiada_a_agir(v), 'contratoId', v.contrato_id, 'imovelTitulo', p.title,
      'imovelArea', p.approximate_area, 'imovelCidade', p.city,
      'atualizadaEm', v.atualizada_em) order by v.atualizada_em desc)
      from public.vistoria_guiada_vistorias v
      join public.contratos c on c.id = v.contrato_id
      join public.properties p on p.id = c.property_id
     where (v.conta_captura = auth.uid() or v.conta_conferencia = auth.uid())
       and (p_momento is null or v.momento = p_momento)), '[]'::jsonb);
end;
$f$;

-- O detalhe, em bruto: a rota monta a resposta do contrato e assina as URLs das mídias (o caminho nunca sai da rota).
create or replace function public.vistoria_guiada_ler(p_vistoria uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  v_papel text;
begin
  v := public.vistoria_guiada_exigir(p_vistoria, 'vistoria');
  v_papel := public.vistoria_guiada_papel(v);
  return jsonb_build_object(
    'id', v.id, 'fase', v.fase, 'momento', v.momento, 'papel', v_papel, 'aAgir', public.vistoria_guiada_a_agir(v),
    'versaoDoEstado', v.versao_do_estado, 'minutosPrevistos', v.minutos_previstos, 'primeiroComodo', v.primeiro_comodo,
    'capaRef', v.capa_ref, 'enviadaEm', v.enviada_em,
    'contrato', (select jsonb_build_object('id', c.id, 'inicio', lower(c.periodo), 'fim', upper(c.periodo))
                   from public.contratos c where c.id = v.contrato_id),
    'imovel', (select jsonb_build_object('titulo', p.title, 'area', p.approximate_area, 'cidade', p.city)
                 from public.contratos c join public.properties p on p.id = c.property_id where c.id = v.contrato_id),
    'morador', (select jsonb_build_object('nome', pr.full_name) from public.contratos c left join public.profiles pr on pr.id = c.tenant_id where c.id = v.contrato_id),
    'proprietario', (select jsonb_build_object('nome', pr.full_name) from public.contratos c join public.properties p on p.id = c.property_id
                       left join public.profiles pr on pr.id = p.owner_id where c.id = v.contrato_id),
    -- f2-servidor.4 (F): o nome das CONTAS desta vistoria (na entrada a captura é do morador; na saída, do dono).
    -- f2-servidor.7 (§70): e o papel de cada uma, lido das contas comparadas com o contrato (a do morador é
    -- "morador"; a do dono do imóvel, "proprietario"). Não se deduz pelo momento: uma só fonte, as contas.
    'pessoas', jsonb_build_object(
      'captura', jsonb_build_object('nome', (select pr.full_name from public.profiles pr where pr.id = v.conta_captura),
        'papel', (select case when v.conta_captura = c.tenant_id then 'morador' when v.conta_captura = p.owner_id then 'proprietario' end
                  from public.contratos c join public.properties p on p.id = c.property_id where c.id = v.contrato_id)),
      'conferencia', jsonb_build_object('nome', (select pr.full_name from public.profiles pr where pr.id = v.conta_conferencia),
        'papel', (select case when v.conta_conferencia = c.tenant_id then 'morador' when v.conta_conferencia = p.owner_id then 'proprietario' end
                  from public.contratos c join public.properties p on p.id = c.property_id where c.id = v.contrato_id))),
    'comodos', coalesce((select jsonb_agg(jsonb_build_object(
        'id', c.id, 'nome', c.nome, 'minutos', c.minutos, 'em', c.em, 'fotoRef', c.foto_ref, 'vagas', to_jsonb(c.vagas),
        'naoVistoriado', case when c.nao_vistoriado_motivo is null then null else jsonb_build_object('motivo', c.nao_vistoriado_motivo) end,
        'itens', coalesce((select jsonb_agg(jsonb_build_object('id', i.id, 'nome', i.nome, 'modo', i.modo, 'como', i.como,
                                                               'incluidoNaLeitura', i.incluido_na_leitura) order by i.ordem)
                             from public.vistoria_guiada_itens i where i.vistoria_id = v.id and i.comodo_id = c.id), '[]'::jsonb)
      ) order by c.ordem) from public.vistoria_guiada_comodos c where c.vistoria_id = v.id), '[]'::jsonb),
    'marcas', coalesce((select jsonb_object_agg(m.item_id, jsonb_build_object('modo', m.modo, 'estado', m.estado, 'nota', m.nota))
                          from public.vistoria_guiada_marcas_atuais(v.id) m where m.estado is not null), '{}'::jsonb),
    'midias', coalesce((select jsonb_agg(jsonb_build_object(
        'id', x.id, 'tipo', x.tipo, 'finalidade', x.finalidade, 'comodoId', x.comodo_id, 'itemId', x.item_id, 'vaga', x.vaga,
        'autor', case when x.autor = v.conta_captura then 'captura' else 'conferencia' end,
        'tiradaEm', x.tirada_em, 'recebidaEm', x.recebida_em, 'dentroDoRaio', x.dentro_do_raio, 'precisaoM', x.precisao_m,
        'duracaoS', x.duracao_s, 'caminho', x.caminho) order by x.tirada_em)
        from public.vistoria_guiada_midias x
       where x.vistoria_id = v.id and x.confirmada_em is not null and x.substituida_em is null), '[]'::jsonb),
    -- f2-servidor.3: midiaId só se a foto lida é uma mídia confirmada e em vigor desta vistoria; senão null (sem foto).
    'sugestoes', coalesce((select jsonb_agg(jsonb_build_object('id', s.id, 'comodoId', s.comodo_id, 'itemId', s.item_id, 'item', s.item,
        'leitura', s.leitura, 'status', s.status, 'correcao', s.correcao,
        'midiaId', (select x.id from public.vistoria_guiada_midias x
                     where x.id = s.midia_id and x.vistoria_id = v.id and x.confirmada_em is not null and x.substituida_em is null)
      ) order by s.criada_em)
        from public.vistoria_guiada_sugestoes s where s.vistoria_id = v.id and s.status <> 'descartado'), '[]'::jsonb),
    'conferencia', coalesce((select jsonb_object_agg(f.item_id, jsonb_build_object('estado', f.estado, 'nota', f.nota, 'fotoMidiaId', f.foto_midia_id, 'contestadoEm', f.contestado_em))
        from public.vistoria_guiada_conferencias f where f.vistoria_id = v.id), '{}'::jsonb),
    'conferenciaDosComodos', coalesce((select jsonb_object_agg(r.comodo_id, jsonb_build_object('estado', r.estado, 'motivo', r.motivo, 'contestadoEm', r.contestado_em))
        from public.vistoria_guiada_conferencias_comodos r where r.vistoria_id = v.id), '{}'::jsonb),
    'divergencias', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'itemId', d.item_id, 'comodoId', d.comodo_id, 'etapa', d.etapa, 'tipo', d.tipo,
        'pedido', d.pedido, 'paraMim', d.pedido_para = auth.uid() and d.pedido is not null and d.etapa <> 'resolvida',
        'estadoFinal', d.estado_final) order by d.criada_em)
        from public.vistoria_guiada_divergencias d where d.vistoria_id = v.id), '[]'::jsonb),
    'registro', public.vistoria_guiada_registro_json(v.id),
    'dentroDoRaio', coalesce((select l.dentro_do_raio from public.vistoria_guiada_localizacoes l
                               where l.vistoria_id = v.id and l.conta = auth.uid() order by l.id desc limit 1), false)
  );
end;
$f$;

-- Regra 2: o ponto do imóvel é o endereço exato. Porta do A21 (contrato assinado pelas duas partes) e o avaliador
-- designado desta vistoria, só nas fases em que a rota está aberta.
create or replace function public.vistoria_guiada_ponto(p_vistoria uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  v_papel text;
  v_avaliador boolean;
  c public.contratos;
  v_lat double precision;
  v_lng double precision;
begin
  select * into v from public.vistoria_guiada_vistorias where id = p_vistoria;
  if not found then perform public.vistoria_guiada_erro('nao_encontrada'); end if;
  v_papel := public.vistoria_guiada_papel(v);
  v_avaliador := v.avaliador_id is not null and v.avaliador_id = auth.uid();
  if v_papel is null and not v_avaliador then perform public.vistoria_guiada_erro('nao_encontrada'); end if;
  if v.fase = 'cancelada' then perform public.vistoria_guiada_erro('vistoria_fechada'); end if;
  if not ((v_papel is not null and v_papel = any (public.vistoria_guiada_permite('pontoDoImovel', v.fase)))
          or (v_avaliador and v.fase in ('captura', 'conferencia', 'divergencia'))) then
    perform public.vistoria_guiada_erro('fase_nao_permite');
  end if;
  select * into c from public.contratos where id = v.contrato_id;
  if c.assinado_proprietario_em is null or c.assinado_inquilino_em is null then
    perform public.vistoria_guiada_erro('fase_nao_permite');
  end if;
  select p.lat_exata, p.lng_exata into v_lat, v_lng from public.properties p where p.id = c.property_id;
  if v_lat is null or v_lng is null then perform public.vistoria_guiada_erro('indisponivel'); end if;
  return jsonb_build_object('ponto', jsonb_build_object('lat', v_lat, 'lng', v_lng));
end;
$f$;

create or replace function public.vistoria_guiada_localizacao(p_vistoria uuid, p_dentro boolean, p_precisao integer, p_medida timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  v_recebida timestamptz;
begin
  v := public.vistoria_guiada_exigir(p_vistoria, 'localizacao', true);
  if p_dentro is null or p_medida is null or (p_precisao is not null and p_precisao < 0) then
    perform public.vistoria_guiada_erro('pedido_invalido');
  end if;
  insert into public.vistoria_guiada_localizacoes (vistoria_id, conta, dentro_do_raio, precisao_m, medida_em)
    values (v.id, auth.uid(), p_dentro, p_precisao, p_medida) returning recebida_em into v_recebida;
  return jsonb_build_object('dentroDoRaio', p_dentro, 'precisaoM', p_precisao, 'recebidaEm', v_recebida);
end;
$f$;

-- Pede o envio de uma mídia: confere a finalidade pela matriz e grava a linha pendente, com o caminho escolhido aqui
-- ({contrato}/{momento}/{fase}/{id}.{ext}) e o prazo de confirmação de 15 min. O link assinado é a rota que o emite.
create or replace function public.vistoria_guiada_midia_pedir(p_vistoria uuid, p_midia jsonb) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  v_finalidade text := p_midia->>'finalidade';
  v_fase text;
  v_id uuid := gen_random_uuid();
  v_comodo text := p_midia->>'comodoId';
  v_item text := nullif(p_midia->>'itemId', '');
  v_vaga text := nullif(p_midia->>'vaga', '');
  v_div uuid;
  v_subst uuid;
  v_mime text := p_midia->>'mime';
  v_caminho text;
  v_ate timestamptz := now() + interval '15 minutes';
begin
  -- A finalidade escolhe a linha da matriz; uma finalidade desconhecida passa primeiro pela porta (quem não é parte: 404).
  if v_finalidade = 'captura' then
    v := public.vistoria_guiada_exigir(p_vistoria, 'midiaDaCaptura', true);
  elsif v_finalidade = 'contestacao' then
    v := public.vistoria_guiada_exigir(p_vistoria, 'midiaDaContestacao', true);
  elsif v_finalidade = 'pedido-da-equipe' then
    v := public.vistoria_guiada_exigir(p_vistoria, 'midiaPedidaPelaEquipe', true);
  else
    v := public.vistoria_guiada_exigir(p_vistoria, 'confirmarMidia');
    perform public.vistoria_guiada_erro('pedido_invalido');
  end if;
  v_fase := case v_finalidade when 'captura' then 'captura' when 'contestacao' then 'conferencia' else 'divergencia' end;
  if not exists (select 1 from public.vistoria_guiada_comodos where vistoria_id = v.id and id = v_comodo) then
    perform public.vistoria_guiada_erro('nao_encontrada');
  end if;
  if v_item is not null and not exists (select 1 from public.vistoria_guiada_itens where vistoria_id = v.id and id = v_item and comodo_id = v_comodo) then
    perform public.vistoria_guiada_erro('nao_encontrada');
  end if;
  if v_finalidade = 'captura' then
    if v_vaga is not null and not exists (select 1 from public.vistoria_guiada_comodos where vistoria_id = v.id and id = v_comodo and v_vaga = any (vagas)) then
      perform public.vistoria_guiada_erro('pedido_invalido');
    end if;
  elsif v_vaga is not null then
    perform public.vistoria_guiada_erro('pedido_invalido');
  end if;
  if v_finalidade = 'pedido-da-equipe' then
    v_div := nullif(p_midia->>'divergenciaId', '')::uuid;
    if not exists (select 1 from public.vistoria_guiada_divergencias d where d.id = v_div and d.vistoria_id = v.id
                     and d.pedido_para = auth.uid() and d.pedido is not null and d.etapa <> 'resolvida') then
      perform public.vistoria_guiada_erro('fase_nao_permite');
    end if;
  elsif nullif(p_midia->>'divergenciaId', '') is not null then
    perform public.vistoria_guiada_erro('pedido_invalido');
  end if;
  v_subst := nullif(p_midia->>'substitui', '')::uuid;
  if v_subst is not null and not exists (select 1 from public.vistoria_guiada_midias x where x.id = v_subst and x.vistoria_id = v.id
       and x.autor = auth.uid() and x.finalidade = v_finalidade and x.confirmada_em is not null and x.substituida_em is null) then
    perform public.vistoria_guiada_erro('nao_encontrada');
  end if;
  v_caminho := v.contrato_id || '/' || v.momento || '/' || v_fase || '/' || v_id || '.' ||
               case v_mime when 'image/jpeg' then 'jpg' when 'video/mp4' then 'mp4' when 'video/quicktime' then 'mov' else 'x' end;
  insert into public.vistoria_guiada_midias (id, vistoria_id, finalidade, fase, tipo, origem, som, mime, bytes, sha256, comodo_id,
      item_id, vaga, divergencia_id, autor, tirada_em, dentro_do_raio, precisao_m, duracao_s, substitui, caminho, confirmar_ate)
    values (v_id, v.id, v_finalidade, v_fase, p_midia->>'tipo', p_midia->>'origem', (p_midia->>'som')::boolean, v_mime,
      (p_midia->>'bytes')::bigint, p_midia->>'sha256', v_comodo, v_item, v_vaga, v_div, auth.uid(),
      (p_midia->>'tiradaEm')::timestamptz, (p_midia->>'dentroDoRaio')::boolean, (p_midia->>'precisaoM')::integer,
      (p_midia->>'duracaoS')::numeric, v_subst, v_caminho, v_ate);
  return jsonb_build_object('midiaId', v_id, 'caminho', v_caminho, 'confirmarAte', v_ate);
exception
  when check_violation or not_null_violation or invalid_text_representation or invalid_datetime_format or datetime_field_overflow then
    perform public.vistoria_guiada_erro('pedido_invalido');
end;
$f$;

-- A mídia pendente da própria conta, para a rota conferir o arquivo. Só o autor.
create or replace function public.vistoria_guiada_midia_pendente(p_vistoria uuid, p_midia uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  m public.vistoria_guiada_midias;
begin
  v := public.vistoria_guiada_exigir(p_vistoria, 'confirmarMidia');
  select * into m from public.vistoria_guiada_midias
   where id = p_midia and vistoria_id = v.id and autor = auth.uid() and confirmada_em is null;
  if not found then perform public.vistoria_guiada_erro('nao_encontrada'); end if;
  -- A rota apaga e recusa (regra 1) quando o prazo passou ou o arquivo não é da fase aberta: por isso devolve, não levanta.
  return jsonb_build_object('caminho', m.caminho, 'mime', m.mime, 'tipo', m.tipo, 'bytes', m.bytes, 'sha256', m.sha256,
                            'expirada', now() > m.confirmar_ate, 'faseAberta', m.fase = v.fase, 'confirmarAte', m.confirmar_ate);
end;
$f$;

create or replace function public.vistoria_guiada_midia_confirmar(p_vistoria uuid, p_midia uuid, p_duracao numeric) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  m public.vistoria_guiada_midias;
begin
  v := public.vistoria_guiada_exigir(p_vistoria, 'confirmarMidia', true);
  select * into m from public.vistoria_guiada_midias
   where id = p_midia and vistoria_id = v.id and autor = auth.uid() and confirmada_em is null for update;
  if not found then perform public.vistoria_guiada_erro('nao_encontrada'); end if;
  if m.fase <> v.fase then perform public.vistoria_guiada_erro('fase_nao_permite'); end if;
  if now() > m.confirmar_ate then perform public.vistoria_guiada_erro('envio_expirado'); end if;
  if m.tipo = 'video' and (p_duracao is null or p_duracao <= 0 or p_duracao > 60) then perform public.vistoria_guiada_erro('arquivo_invalido'); end if;
  update public.vistoria_guiada_midias set confirmada_em = now(), duracao_s = case when m.tipo = 'video' then p_duracao end
   where id = m.id;
  -- "Refazer": a anterior fica guardada, fora do registro. Uma vaga tem uma só foto em vigor.
  update public.vistoria_guiada_midias set substituida_em = now()
   where vistoria_id = v.id and id <> m.id and confirmada_em is not null and substituida_em is null
     and (id = m.substitui or (m.vaga is not null and comodo_id = m.comodo_id and vaga = m.vaga));
  -- f2-servidor.5 (§61): uma mídia da captura confirmada no cômodo tira a marca de não vistoriado, sozinha.
  if m.finalidade = 'captura' then
    update public.vistoria_guiada_comodos set nao_vistoriado_motivo = null, nao_vistoriado_em = null
     where vistoria_id = v.id and id = m.comodo_id and nao_vistoriado_motivo is not null;
  end if;
  perform public.vistoria_guiada_tocar(v.id);
  select * into m from public.vistoria_guiada_midias where id = p_midia;
  return jsonb_build_object('id', m.id, 'tipo', m.tipo, 'finalidade', m.finalidade, 'comodoId', m.comodo_id, 'itemId', m.item_id,
    'vaga', m.vaga, 'autor', case when m.autor = v.conta_captura then 'captura' else 'conferencia' end, 'tiradaEm', m.tirada_em,
    'recebidaEm', m.recebida_em, 'dentroDoRaio', m.dentro_do_raio, 'precisaoM', m.precisao_m, 'duracaoS', m.duracao_s);
end;
$f$;

-- Recusa da confirmação (arquivo que não confere): apaga a linha pendente e devolve o caminho para a rota apagar o arquivo.
create or replace function public.vistoria_guiada_midia_recusar(p_vistoria uuid, p_midia uuid) returns text
language plpgsql security definer set search_path = public as $f$
declare
  v_caminho text;
begin
  delete from public.vistoria_guiada_midias
   where id = p_midia and vistoria_id = p_vistoria and autor = auth.uid() and confirmada_em is null
  returning caminho into v_caminho;
  return v_caminho;
end;
$f$;

create or replace function public.vistoria_guiada_marca(p_vistoria uuid, p_item text, p_modo text, p_estado text, p_nota text, p_tocado timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  v_versao integer;
begin
  v := public.vistoria_guiada_exigir(p_vistoria, 'marca', true);
  if not exists (select 1 from public.vistoria_guiada_itens where vistoria_id = v.id and id = p_item) then
    perform public.vistoria_guiada_erro('nao_encontrada');
  end if;
  if not public.vistoria_guiada_texto_ok(p_nota) then perform public.vistoria_guiada_erro('pedido_invalido'); end if;
  insert into public.vistoria_guiada_marcas (vistoria_id, item_id, modo, estado, nota, marcado_por, tocado_em)
    values (v.id, p_item, p_modo, p_estado, case when p_estado is null then null else p_nota end, auth.uid(), p_tocado);
  v_versao := public.vistoria_guiada_tocar(v.id);
  return jsonb_build_object('itemId', p_item,
    'marca', case when p_estado is null then null else jsonb_strip_nulls(jsonb_build_object('modo', p_modo, 'estado', p_estado, 'nota', p_nota)) end,
    'versaoDoEstado', v_versao);
exception
  when check_violation or not_null_violation then perform public.vistoria_guiada_erro('pedido_invalido');
end;
$f$;

create or replace function public.vistoria_guiada_sugestao(p_vistoria uuid, p_sugestao uuid, p_resposta text, p_correcao text, p_tocado timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  s public.vistoria_guiada_sugestoes;
  v_item text;
  v_versao integer;
begin
  v := public.vistoria_guiada_exigir(p_vistoria, 'respostaDaSugestao', true);
  select * into s from public.vistoria_guiada_sugestoes where id = p_sugestao and vistoria_id = v.id and status <> 'descartado' for update;
  if not found then perform public.vistoria_guiada_erro('nao_encontrada'); end if;
  if p_resposta = 'corrigir' and (p_correcao is null or char_length(p_correcao) = 0) then perform public.vistoria_guiada_erro('pedido_invalido'); end if;
  if not public.vistoria_guiada_texto_ok(p_correcao) then perform public.vistoria_guiada_erro('pedido_invalido'); end if;
  if p_resposta = 'incluir' and (s.status <> 'novo' or s.item_id is not null) then perform public.vistoria_guiada_erro('pedido_invalido'); end if;
  if p_resposta = 'confirmar' and s.item_id is null then perform public.vistoria_guiada_erro('pedido_invalido'); end if;
  if p_resposta = 'incluir' then
    v_item := 'incluido-' || left(replace(s.id::text, '-', ''), 12);
    insert into public.vistoria_guiada_itens (vistoria_id, id, comodo_id, ordem, nome, incluido_na_leitura)
      values (v.id, v_item, s.comodo_id, 1000 + (select count(*) from public.vistoria_guiada_itens where vistoria_id = v.id), s.item, true);
  end if;
  update public.vistoria_guiada_sugestoes set
      status = case p_resposta when 'confirmar' then 'confirmado' when 'incluir' then 'confirmado' when 'corrigir' then 'corrigido'
                               when 'descartar' then 'descartado' end,
      item_id = coalesce(v_item, item_id),
      correcao = case when p_resposta = 'corrigir' then p_correcao end,
      respondida_por = auth.uid(), respondida_em = coalesce(p_tocado, now())
   where id = s.id returning * into s;
  if s.status is null then perform public.vistoria_guiada_erro('pedido_invalido'); end if;
  v_versao := public.vistoria_guiada_tocar(v.id);
  return jsonb_build_object('sugestao', jsonb_build_object('id', s.id, 'comodoId', s.comodo_id, 'itemId', s.item_id, 'item', s.item,
    'leitura', s.leitura, 'status', s.status, 'correcao', s.correcao,
    'midiaId', (select x.id from public.vistoria_guiada_midias x
                 where x.id = s.midia_id and x.vistoria_id = v.id and x.confirmada_em is not null and x.substituida_em is null)),
    'versaoDoEstado', v_versao);
exception
  when check_violation or not_null_violation then perform public.vistoria_guiada_erro('pedido_invalido');
end;
$f$;

create or replace function public.vistoria_guiada_enviar_captura(p_vistoria uuid) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  v_faltam jsonb;
  v_versao integer;
begin
  v := public.vistoria_guiada_exigir(p_vistoria, 'enviarCaptura', true);
  select coalesce(jsonb_agg(f), '[]'::jsonb) into v_faltam from (
    select jsonb_build_object('tipo', 'vaga', 'comodoId', c.id, 'vaga', g.vaga) as f
      from public.vistoria_guiada_comodos c cross join lateral unnest(c.vagas) as g(vaga)
     where c.vistoria_id = v.id and c.nao_vistoriado_motivo is null and not exists (
       select 1 from public.vistoria_guiada_midias x where x.vistoria_id = v.id and x.comodo_id = c.id and x.vaga = g.vaga
          and x.finalidade = 'captura' and x.confirmada_em is not null and x.substituida_em is null)
    union all
    select jsonb_build_object('tipo', 'marca', 'comodoId', i.comodo_id, 'itemId', i.id)
      from public.vistoria_guiada_itens i
      join public.vistoria_guiada_comodos k on k.vistoria_id = i.vistoria_id and k.id = i.comodo_id
      left join public.vistoria_guiada_marcas_atuais(v.id) m on m.item_id = i.id
     where i.vistoria_id = v.id and m.estado is null and k.nao_vistoriado_motivo is null
    union all
    select jsonb_build_object('tipo', 'sugestao', 'sugestaoId', s.id)
      from public.vistoria_guiada_sugestoes s where s.vistoria_id = v.id and s.status in ('aberto', 'novo')
  ) q;
  if jsonb_array_length(v_faltam) > 0 then perform public.vistoria_guiada_erro('incompleta', v_faltam); end if;
  update public.vistoria_guiada_vistorias set fase = 'conferencia', enviada_em = now() where id = v.id;
  -- f2-servidor.6: os itens de um cômodo marcado não vistoriado ficam fora da conferência item a item.
  insert into public.vistoria_guiada_conferencias (vistoria_id, item_id)
    select v.id, i.id from public.vistoria_guiada_itens i
      join public.vistoria_guiada_comodos k on k.vistoria_id = i.vistoria_id and k.id = i.comodo_id
     where i.vistoria_id = v.id and k.nao_vistoriado_motivo is null
  on conflict do nothing;
  v_versao := public.vistoria_guiada_tocar(v.id);
  return jsonb_build_object('fase', 'conferencia', 'enviadaEm', (select enviada_em from public.vistoria_guiada_vistorias where id = v.id),
                            'versaoDoEstado', v_versao);
end;
$f$;

-- f2-servidor.5 (§56 e §61): o cômodo não vistoriado. Uma marca NO CÔMODO, só da captura e só na fase captura, e só
-- num cômodo sem mídia da captura confirmada (a confirmação de uma tira a marca). p_motivo null desfaz. O motivo chega
-- já pelos filtros das mensagens (a rota); aqui confere-se de novo o tamanho e recusa-se um contato (§68, texto_ok).
create or replace function public.vistoria_guiada_nao_vistoriado(p_vistoria uuid, p_comodo text, p_motivo text) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  v_motivo text := nullif(btrim(p_motivo), '');
  v_versao integer;
begin
  v := public.vistoria_guiada_exigir(p_vistoria, 'naoVistoriado', true);
  perform 1 from public.vistoria_guiada_comodos where vistoria_id = v.id and id = p_comodo for update;
  if not found then perform public.vistoria_guiada_erro('nao_encontrada'); end if;
  if p_motivo is not null then
    if v_motivo is null or char_length(v_motivo) > 280 then perform public.vistoria_guiada_erro('pedido_invalido'); end if;
    if not public.vistoria_guiada_texto_ok(v_motivo) then perform public.vistoria_guiada_erro('pedido_invalido'); end if;
    if exists (select 1 from public.vistoria_guiada_midias x where x.vistoria_id = v.id and x.comodo_id = p_comodo
                 and x.finalidade = 'captura' and x.confirmada_em is not null and x.substituida_em is null) then
      perform public.vistoria_guiada_erro('fase_nao_permite');
    end if;
  end if;
  update public.vistoria_guiada_comodos
     set nao_vistoriado_motivo = v_motivo, nao_vistoriado_em = case when v_motivo is null then null else now() end
   where vistoria_id = v.id and id = p_comodo;
  v_versao := public.vistoria_guiada_tocar(v.id);
  return jsonb_build_object('comodoId', p_comodo,
    'naoVistoriado', case when v_motivo is null then null else jsonb_build_object('motivo', v_motivo) end,
    'versaoDoEstado', v_versao);
end;
$f$;

create or replace function public.vistoria_guiada_conferir(p_vistoria uuid, p_item text, p_estado text, p_nota text, p_foto uuid, p_tocado timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  v_versao integer;
begin
  v := public.vistoria_guiada_exigir(p_vistoria, 'conferenciaDoItem', true);
  if not exists (select 1 from public.vistoria_guiada_itens where vistoria_id = v.id and id = p_item) then
    perform public.vistoria_guiada_erro('nao_encontrada');
  end if;
  -- f2-servidor.6 (§63): o item de um cômodo marcado não vistoriado não se confere item a item; responde-se ao cômodo.
  if exists (select 1 from public.vistoria_guiada_itens i join public.vistoria_guiada_comodos k on k.vistoria_id = i.vistoria_id and k.id = i.comodo_id
              where i.vistoria_id = v.id and i.id = p_item and k.nao_vistoriado_motivo is not null) then
    perform public.vistoria_guiada_erro('fase_nao_permite');
  end if;
  if p_estado not in ('aberto', 'aceito', 'contestado') or (p_estado = 'contestado' and (p_nota is null or char_length(p_nota) = 0)) then
    perform public.vistoria_guiada_erro('pedido_invalido');
  end if;
  if not public.vistoria_guiada_texto_ok(p_nota) then perform public.vistoria_guiada_erro('pedido_invalido'); end if;
  if p_foto is not null and not exists (select 1 from public.vistoria_guiada_midias x where x.id = p_foto and x.vistoria_id = v.id
       and x.autor = auth.uid() and x.finalidade = 'contestacao' and x.confirmada_em is not null and x.substituida_em is null) then
    perform public.vistoria_guiada_erro('nao_encontrada');
  end if;
  -- f2-servidor.4 (K): contestado_em é a hora do SERVIDOR em que o item passou a contestado; uma edição da nota não a
  -- muda; voltar a aceito ou aberto apaga-a.
  insert into public.vistoria_guiada_conferencias (vistoria_id, item_id, estado, nota, foto_midia_id, por, tocado_em, contestado_em, atualizado_em)
    values (v.id, p_item, p_estado, case when p_estado = 'contestado' then p_nota end, case when p_estado = 'contestado' then p_foto end,
            auth.uid(), p_tocado, case when p_estado = 'contestado' then now() end, now())
  on conflict (vistoria_id, item_id) do update set estado = excluded.estado, nota = excluded.nota, foto_midia_id = excluded.foto_midia_id,
    por = excluded.por, tocado_em = excluded.tocado_em,
    contestado_em = case when excluded.estado <> 'contestado' then null
                         when vistoria_guiada_conferencias.estado = 'contestado' then vistoria_guiada_conferencias.contestado_em
                         else now() end,
    atualizado_em = now();
  v_versao := public.vistoria_guiada_tocar(v.id);
  return (select jsonb_build_object('itemId', f.item_id, 'estado', f.estado, 'nota', f.nota, 'fotoMidiaId', f.foto_midia_id, 'versaoDoEstado', v_versao)
            from public.vistoria_guiada_conferencias f where f.vistoria_id = v.id and f.item_id = p_item);
exception
  when check_violation or not_null_violation then perform public.vistoria_guiada_erro('pedido_invalido');
end;
$f$;

-- f2-servidor.6 (§63): a resposta da conferência a um cômodo marcado. aceito: os itens ficam «Não verificado»;
-- contestado: motivo obrigatório (já filtrado pela rota) e a hora do servidor, que fica enquanto contestado.
create or replace function public.vistoria_guiada_responder_comodo(p_vistoria uuid, p_comodo text, p_estado text, p_motivo text, p_tocado timestamptz) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  v_motivo text := case when p_estado = 'contestado' then nullif(btrim(p_motivo), '') end;
  v_versao integer;
begin
  v := public.vistoria_guiada_exigir(p_vistoria, 'respostaDoComodo', true);
  if not exists (select 1 from public.vistoria_guiada_comodos where vistoria_id = v.id and id = p_comodo
                   and nao_vistoriado_motivo is not null) then
    perform public.vistoria_guiada_erro('nao_encontrada');
  end if;
  if p_estado is null or p_estado not in ('aceito', 'contestado') or p_tocado is null
     or (p_estado = 'contestado' and v_motivo is null) or char_length(v_motivo) > 280 then
    perform public.vistoria_guiada_erro('pedido_invalido');
  end if;
  if not public.vistoria_guiada_texto_ok(v_motivo) then perform public.vistoria_guiada_erro('pedido_invalido'); end if;
  insert into public.vistoria_guiada_conferencias_comodos (vistoria_id, comodo_id, estado, motivo, por, tocado_em, contestado_em, atualizado_em)
    values (v.id, p_comodo, p_estado, v_motivo, auth.uid(), p_tocado, case when p_estado = 'contestado' then now() end, now())
  on conflict (vistoria_id, comodo_id) do update set estado = excluded.estado, motivo = excluded.motivo, por = excluded.por,
    tocado_em = excluded.tocado_em,
    contestado_em = case when excluded.estado <> 'contestado' then null
                         when vistoria_guiada_conferencias_comodos.estado = 'contestado' then vistoria_guiada_conferencias_comodos.contestado_em
                         else now() end,
    atualizado_em = now();
  v_versao := public.vistoria_guiada_tocar(v.id);
  return (select jsonb_build_object('comodoId', r.comodo_id, 'estado', r.estado, 'motivo', r.motivo, 'contestadoEm', r.contestado_em, 'versaoDoEstado', v_versao)
            from public.vistoria_guiada_conferencias_comodos r where r.vistoria_id = v.id and r.comodo_id = p_comodo);
end;
$f$;

create or replace function public.vistoria_guiada_enviar_conferencia(p_vistoria uuid) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  v_faltam jsonb;
  v_registro jsonb;
  v_fase text;
  v_versao integer;
begin
  v := public.vistoria_guiada_exigir(p_vistoria, 'enviarConferencia', true);
  -- f2-servidor.6 (§63): os itens dos cômodos marcados não contam; cada cômodo marcado precisa da sua resposta.
  select coalesce(jsonb_agg(q.f), '[]'::jsonb) into v_faltam from (
    select jsonb_build_object('tipo', 'conferencia', 'itemId', i.id) as f
      from public.vistoria_guiada_itens i
      join public.vistoria_guiada_comodos k on k.vistoria_id = i.vistoria_id and k.id = i.comodo_id
      left join public.vistoria_guiada_conferencias f on f.vistoria_id = i.vistoria_id and f.item_id = i.id
     where i.vistoria_id = v.id and coalesce(f.estado, 'aberto') = 'aberto' and k.nao_vistoriado_motivo is null
    union all
    select jsonb_build_object('tipo', 'comodo', 'comodoId', k.id)
      from public.vistoria_guiada_comodos k
     where k.vistoria_id = v.id and k.nao_vistoriado_motivo is not null
       and not exists (select 1 from public.vistoria_guiada_conferencias_comodos r where r.vistoria_id = v.id and r.comodo_id = k.id)
  ) q;
  if jsonb_array_length(v_faltam) > 0 then perform public.vistoria_guiada_erro('incompleta', v_faltam); end if;
  if exists (select 1 from public.vistoria_guiada_conferencias where vistoria_id = v.id and estado = 'contestado')
     or exists (select 1 from public.vistoria_guiada_conferencias_comodos where vistoria_id = v.id and estado = 'contestado') then
    insert into public.vistoria_guiada_divergencias (vistoria_id, item_id)
      select v.id, f.item_id from public.vistoria_guiada_conferencias f where f.vistoria_id = v.id and f.estado = 'contestado'
    on conflict do nothing;
    -- Cada cômodo contestado abre uma divergência DESSE cômodo, do tipo pendente.
    insert into public.vistoria_guiada_divergencias (vistoria_id, comodo_id, tipo)
      select v.id, r.comodo_id, 'pendente' from public.vistoria_guiada_conferencias_comodos r where r.vistoria_id = v.id and r.estado = 'contestado'
    on conflict do nothing;
    v_fase := 'divergencia';
  else
    v_registro := public.vistoria_guiada_novo_registro(v.id, null);
    v_fase := 'registro';
  end if;
  update public.vistoria_guiada_vistorias set fase = v_fase, conferida_em = now() where id = v.id;
  v_versao := public.vistoria_guiada_tocar(v.id);
  return jsonb_build_object('fase', v_fase, 'versaoDoEstado', v_versao, 'registro', v_registro);
end;
$f$;

create or replace function public.vistoria_guiada_aceitar(p_vistoria uuid, p_versao integer) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  v public.vistoria_guiada_vistorias;
  v_atual integer;
begin
  v := public.vistoria_guiada_exigir(p_vistoria, 'aceiteDoRegistro', true);
  select max(versao) into v_atual from public.vistoria_guiada_registros where vistoria_id = v.id;
  if v_atual is null or p_versao > v_atual or p_versao < 1 then perform public.vistoria_guiada_erro('nao_encontrada'); end if;
  if p_versao < v_atual then perform public.vistoria_guiada_erro('versao_superada'); end if;
  insert into public.vistoria_guiada_aceites (vistoria_id, versao, conta, papel)
    values (v.id, p_versao, auth.uid(), public.vistoria_guiada_papel(v))
  on conflict do nothing;
  perform public.vistoria_guiada_tocar(v.id);
  return jsonb_build_object('registro', public.vistoria_guiada_registro_json(v.id));
end;
$f$;

-- ── 5b. Idempotência das gravações, com a sessão da pessoa (a conta é sempre auth.uid()) ──
-- reservar: primeira vez → {novo:true}; a mesma chave com o mesmo corpo e já respondida → {novo:false, estado, resposta};
-- outro corpo → idempotencia_reutilizada; ainda em curso → indisponivel. As chaves valem 24 h.
create or replace function public.vistoria_guiada_idem_reservar(p_chave uuid, p_rota text, p_hash text) returns jsonb
language plpgsql security definer set search_path = public as $f$
declare
  r public.vistoria_guiada_idempotencia;
begin
  if auth.uid() is null or p_chave is null or p_rota is null or p_hash !~ '^[0-9a-f]{64}$' then
    perform public.vistoria_guiada_erro('pedido_invalido');
  end if;
  delete from public.vistoria_guiada_idempotencia
   where conta = auth.uid() and chave = p_chave and criado_em < now() - interval '24 hours';
  insert into public.vistoria_guiada_idempotencia (conta, chave, rota, hash) values (auth.uid(), p_chave, p_rota, p_hash)
  on conflict do nothing;
  if found then return jsonb_build_object('novo', true); end if;
  select * into r from public.vistoria_guiada_idempotencia where conta = auth.uid() and chave = p_chave;
  if r.rota <> p_rota or r.hash <> p_hash then perform public.vistoria_guiada_erro('idempotencia_reutilizada'); end if;
  if r.estado is null then
    -- Uma reserva presa há mais de 2 min (o servidor caiu a meio): o mesmo pedido retoma-a.
    if r.criado_em < now() - interval '2 minutes' then
      update public.vistoria_guiada_idempotencia set criado_em = now() where conta = auth.uid() and chave = p_chave;
      return jsonb_build_object('novo', true);
    end if;
    perform public.vistoria_guiada_erro('indisponivel');
  end if;
  return jsonb_build_object('novo', false, 'estado', r.estado, 'resposta', r.resposta);
end;
$f$;

-- gravar: guarda a resposta 2xx da chave; soltar: um erro não fica guardado (o mesmo pedido pode tentar de novo).
create or replace function public.vistoria_guiada_idem_gravar(p_chave uuid, p_estado integer, p_resposta jsonb) returns void
language sql security definer set search_path = public as $f$
  update public.vistoria_guiada_idempotencia set estado = p_estado, resposta = p_resposta
   where conta = auth.uid() and chave = p_chave and estado is null;
$f$;

create or replace function public.vistoria_guiada_idem_soltar(p_chave uuid) returns void
language sql security definer set search_path = public as $f$
  delete from public.vistoria_guiada_idempotencia where conta = auth.uid() and chave = p_chave and estado is null;
$f$;

-- ── 6. Só o servidor: criar a vistoria (o roteiro é a cópia congelada) ──
-- p_roteiro: [{ id, nome, minutos, em, fotoRef?, vagas: [texto], itens: [{ id, nome, modo?, como? }] }], na ordem.
create or replace function public.vistoria_guiada_criar(p_contrato uuid, p_momento text, p_roteiro jsonb, p_minutos integer) returns uuid
language plpgsql security definer set search_path = public as $f$
declare
  c public.contratos;
  v_dono uuid;
  v_id uuid;
  v_capa text;
  v_comodo jsonb;
  v_item jsonb;
  v_ordem integer := 0;
  v_ordem_item integer;
begin
  select * into c from public.contratos where id = p_contrato;
  if not found then raise exception 'Contrato não encontrado.'; end if;
  if c.assinado_proprietario_em is null or c.assinado_inquilino_em is null then
    raise exception 'A vistoria guiada só nasce com o contrato assinado pelas duas partes.';
  end if;
  if p_momento not in ('entrada', 'saida') then raise exception 'Momento inválido.'; end if;
  if jsonb_typeof(p_roteiro) <> 'array' or jsonb_array_length(p_roteiro) = 0 then raise exception 'Roteiro vazio.'; end if;
  select owner_id into v_dono from public.properties where id = c.property_id;
  select url into v_capa from public.property_photos where property_id = c.property_id order by sort_order nulls last, id limit 1;
  insert into public.vistoria_guiada_vistorias (contrato_id, momento, conta_captura, conta_conferencia, minutos_previstos, primeiro_comodo, capa_ref)
    values (c.id, p_momento,
            case when p_momento = 'entrada' then c.tenant_id else v_dono end,
            case when p_momento = 'entrada' then v_dono else c.tenant_id end,
            coalesce(p_minutos, (select sum((x->>'minutos')::integer) from jsonb_array_elements(p_roteiro) x)),
            p_roteiro->0->>'id', v_capa)
    returning id into v_id;
  for v_comodo in select * from jsonb_array_elements(p_roteiro) loop
    v_ordem := v_ordem + 1;
    insert into public.vistoria_guiada_comodos (vistoria_id, id, ordem, nome, minutos, em, foto_ref, vagas)
      values (v_id, v_comodo->>'id', v_ordem, v_comodo->>'nome', (v_comodo->>'minutos')::integer, v_comodo->>'em',
              coalesce(v_comodo->>'fotoRef', v_capa), array(select jsonb_array_elements_text(v_comodo->'vagas')));
    v_ordem_item := 0;
    for v_item in select * from jsonb_array_elements(coalesce(v_comodo->'itens', '[]'::jsonb)) loop
      v_ordem_item := v_ordem_item + 1;
      insert into public.vistoria_guiada_itens (vistoria_id, id, comodo_id, ordem, nome, modo, como)
        values (v_id, v_item->>'id', v_comodo->>'id', v_ordem_item, v_item->>'nome', v_item->>'modo', v_item->>'como');
    end loop;
  end loop;
  return v_id;
end;
$f$;

-- A rotina (regra 1): os arquivos do bucket sem mídia nenhuma na base, com mais de 15 min. O link de envio vale 2 h
-- (limite do armazenamento), por isso um arquivo pode chegar depois de a mídia ter sido recusada ou apagada.
create or replace function public.vistoria_guiada_orfaos(p_limite integer default 200) returns setof text
language sql stable security definer set search_path = public as $f$
  select o.name from storage.objects o
   where o.bucket_id = 'vistoria-guiada' and o.created_at < now() - interval '15 minutes'
     and not exists (select 1 from public.vistoria_guiada_midias m where m.caminho = o.name)
   order by o.created_at
   limit greatest(1, least(coalesce(p_limite, 200), 1000));
$f$;

-- ── 7. Permissões das funções ──

revoke all on function public.vistoria_guiada_permite(text, text) from public, anon;
grant execute on function public.vistoria_guiada_permite(text, text) to authenticated, service_role;
revoke all on function public.vistoria_guiada_texto_ok(text) from public, anon, authenticated;
revoke all on function public.vistoria_guiada_erro(text, jsonb) from public, anon, authenticated;
revoke all on function public.vistoria_guiada_papel(public.vistoria_guiada_vistorias) from public, anon, authenticated;
revoke all on function public.vistoria_guiada_exigir(uuid, text, boolean) from public, anon, authenticated;
revoke all on function public.vistoria_guiada_tocar(uuid) from public, anon, authenticated;
revoke all on function public.vistoria_guiada_marcas_atuais(uuid) from public, anon, authenticated;
revoke all on function public.vistoria_guiada_a_agir(public.vistoria_guiada_vistorias) from public, anon, authenticated;
revoke all on function public.vistoria_guiada_novo_registro(uuid, text) from public, anon, authenticated;
revoke all on function public.vistoria_guiada_registro_json(uuid) from public, anon, authenticated;
revoke all on function public.vistoria_guiada_imutavel() from public, anon, authenticated;

revoke all on function public.vistoria_guiada_portao(uuid) from public, anon;
grant execute on function public.vistoria_guiada_portao(uuid) to authenticated;
revoke all on function public.vistoria_guiada_lista(text) from public, anon;
grant execute on function public.vistoria_guiada_lista(text) to authenticated;
revoke all on function public.vistoria_guiada_ler(uuid) from public, anon;
grant execute on function public.vistoria_guiada_ler(uuid) to authenticated;
revoke all on function public.vistoria_guiada_ponto(uuid) from public, anon;
grant execute on function public.vistoria_guiada_ponto(uuid) to authenticated;
revoke all on function public.vistoria_guiada_localizacao(uuid, boolean, integer, timestamptz) from public, anon;
grant execute on function public.vistoria_guiada_localizacao(uuid, boolean, integer, timestamptz) to authenticated;
revoke all on function public.vistoria_guiada_midia_pedir(uuid, jsonb) from public, anon;
grant execute on function public.vistoria_guiada_midia_pedir(uuid, jsonb) to authenticated;
revoke all on function public.vistoria_guiada_midia_pendente(uuid, uuid) from public, anon;
grant execute on function public.vistoria_guiada_midia_pendente(uuid, uuid) to authenticated;
revoke all on function public.vistoria_guiada_midia_confirmar(uuid, uuid, numeric) from public, anon;
grant execute on function public.vistoria_guiada_midia_confirmar(uuid, uuid, numeric) to authenticated;
revoke all on function public.vistoria_guiada_midia_recusar(uuid, uuid) from public, anon;
grant execute on function public.vistoria_guiada_midia_recusar(uuid, uuid) to authenticated;
revoke all on function public.vistoria_guiada_marca(uuid, text, text, text, text, timestamptz) from public, anon;
grant execute on function public.vistoria_guiada_marca(uuid, text, text, text, text, timestamptz) to authenticated;
revoke all on function public.vistoria_guiada_sugestao(uuid, uuid, text, text, timestamptz) from public, anon;
grant execute on function public.vistoria_guiada_sugestao(uuid, uuid, text, text, timestamptz) to authenticated;
revoke all on function public.vistoria_guiada_enviar_captura(uuid) from public, anon;
grant execute on function public.vistoria_guiada_enviar_captura(uuid) to authenticated;
revoke all on function public.vistoria_guiada_nao_vistoriado(uuid, text, text) from public, anon;
grant execute on function public.vistoria_guiada_nao_vistoriado(uuid, text, text) to authenticated;
revoke all on function public.vistoria_guiada_conferir(uuid, text, text, text, uuid, timestamptz) from public, anon;
grant execute on function public.vistoria_guiada_conferir(uuid, text, text, text, uuid, timestamptz) to authenticated;
revoke all on function public.vistoria_guiada_enviar_conferencia(uuid) from public, anon;
grant execute on function public.vistoria_guiada_enviar_conferencia(uuid) to authenticated;
revoke all on function public.vistoria_guiada_responder_comodo(uuid, text, text, text, timestamptz) from public, anon;
grant execute on function public.vistoria_guiada_responder_comodo(uuid, text, text, text, timestamptz) to authenticated;
revoke all on function public.vistoria_guiada_aceitar(uuid, integer) from public, anon;
grant execute on function public.vistoria_guiada_aceitar(uuid, integer) to authenticated;

revoke all on function public.vistoria_guiada_idem_reservar(uuid, text, text) from public, anon;
grant execute on function public.vistoria_guiada_idem_reservar(uuid, text, text) to authenticated;
revoke all on function public.vistoria_guiada_idem_gravar(uuid, integer, jsonb) from public, anon;
grant execute on function public.vistoria_guiada_idem_gravar(uuid, integer, jsonb) to authenticated;
revoke all on function public.vistoria_guiada_idem_soltar(uuid) from public, anon;
grant execute on function public.vistoria_guiada_idem_soltar(uuid) to authenticated;

revoke all on function public.vistoria_guiada_orfaos(integer) from public, anon, authenticated;
grant execute on function public.vistoria_guiada_orfaos(integer) to service_role;

revoke all on function public.vistoria_guiada_criar(uuid, text, jsonb, integer) from public, anon, authenticated;
grant execute on function public.vistoria_guiada_criar(uuid, text, jsonb, integer) to service_role;
