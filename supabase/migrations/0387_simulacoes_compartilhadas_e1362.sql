-- E1362 (perna do compartilhamento, ordem do Gerente 10/12): o link só de leitura da simulação do simulador.
-- simulacoes_compartilhadas guarda o token (128 bits em base64url), a folha (o retrato que o SERVIDOR calculou: os
-- números e o resultado, nada da pessoa) e o autor. O autor nunca sai na página pública: serve só para o link morrer
-- quando a conta é apagada (a página confere profiles.apagada_em) e para o delete em cascata do perfil.
-- Fechada a todos menos ao service_role (a rota grava e a página lê pelo servidor). Sem funções. Sem NOTICE.

create table if not exists public.simulacoes_compartilhadas (
  id uuid primary key default gen_random_uuid(),
  token text not null unique check (token ~ '^[A-Za-z0-9_-]{22}$'),
  folha jsonb not null,
  autor_id uuid not null references public.profiles(id) on delete cascade,
  criado_em timestamptz not null default now()
);
create index if not exists simulacoes_compartilhadas_autor_idx on public.simulacoes_compartilhadas (autor_id);
alter table public.simulacoes_compartilhadas enable row level security;
revoke all on table public.simulacoes_compartilhadas from public, anon, authenticated;
grant select, insert, delete on table public.simulacoes_compartilhadas to service_role;
