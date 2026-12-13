-- Viva Nomads — aplicar 0406 (E1470 F1: os chamados da estadia — categorias, estado Encerrado e fotos).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Só cria coisa nova; nada é apagado.
-- Rollback: supabase/producao/rollback/0406_rollback.sql.
begin;
set local lock_timeout = '5s';

alter type public.so_category add value if not exists 'chaves_acesso';
alter type public.so_category add value if not exists 'limpeza';
alter type public.so_status add value if not exists 'encerrado';

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chamados-fotos', 'chamados-fotos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create table if not exists public.service_order_fotos (
  id uuid primary key default gen_random_uuid(),
  service_order_id uuid not null references public.service_orders (id) on delete cascade,
  caminho text not null unique,
  mime text not null check (mime in ('image/jpeg', 'image/png', 'image/webp')),
  tamanho integer not null check (tamanho > 0 and tamanho <= 10485760),
  enviada_por uuid references auth.users (id) on delete set null,
  criada_em timestamptz not null default now()
);
create index if not exists service_order_fotos_ordem_idx on public.service_order_fotos (service_order_id, criada_em);
create index if not exists service_order_fotos_enviada_por_idx on public.service_order_fotos (enviada_por);

comment on table public.service_order_fotos is 'E1470 (0406): as fotos do chamado da estadia. Só o servidor lê e grava; as partes veem por URL assinada.';

alter table public.service_order_fotos enable row level security;
revoke all on public.service_order_fotos from anon, authenticated;
grant all on public.service_order_fotos to service_role;

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000406', '0406_chamados_estadia_e1470'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000406');
commit;
