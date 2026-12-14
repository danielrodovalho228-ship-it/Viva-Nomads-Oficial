-- 0396 (Central da equipe, fatia 0 — mockup central-equipe-sequencia-completa, tela 7, aprovado pelo Daniel em 12/12/2026;
-- a fatia nasce antes das outras por decisão do Gerente: o registo é trava de lançamento do dinheiro): o registo de
-- acções da equipe. Cada decisão fica escrita com quem a fez (o id e o nome de então) e quando.
--   • Não se edita nem se apaga: gatilhos antes de update/delete e de truncate, que valem também para a service role.
--   • Sem chave estrangeira para a conta: apagar a conta faria um update ou um delete no registo.
--   • Só o admin lê (RLS com is_admin()). Ninguém grava direto: só registar_acao_equipe, que só o servidor executa e que
--     recusa autor que não seja admin. As acções, os alvos e as que exigem motivo são as de src/lib/central/registo-acoes.ts.
-- Só cria coisas novas; não mexe em dados. Idempotente.
create table if not exists public.registo_acoes_equipe (
  id bigint generated always as identity primary key,
  criado_em timestamptz not null default now(),
  autor_id uuid not null,
  autor_nome text not null check (char_length(autor_nome) between 1 and 120),
  acao text not null,
  alvo_tipo text not null,
  alvo_id text check (alvo_id is null or char_length(alvo_id) <= 80),
  alvo_rotulo text not null check (char_length(alvo_rotulo) between 1 and 160),
  motivo text check (motivo is null or char_length(motivo) between 3 and 500),
  constraint registo_acoes_equipe_acao_chk check (acao in ('anuncio_aprovado', 'anuncio_devolvido', 'documento_aprovado', 'documento_recusado', 'contestacao_decidida', 'item_marcado_urgente', 'atendimento_resolvido', 'credenciamento_aprovado', 'credenciamento_recusado', 'conta_marcada_teste', 'conta_desmarcada_teste', 'permissao_alterada', 'pessoa_convidada', 'pessoa_retirada', 'alerta_fechado', 'acesso_admin')),
  constraint registo_acoes_equipe_alvo_chk check (alvo_tipo in ('anuncio', 'documento', 'contestacao', 'atendimento', 'credenciamento', 'conta', 'equipe', 'alerta', 'admin')),
  constraint registo_acoes_equipe_motivo_chk check (acao not in ('anuncio_devolvido', 'documento_recusado', 'contestacao_decidida', 'item_marcado_urgente', 'credenciamento_recusado', 'alerta_fechado') or motivo is not null)
);
create index if not exists registo_acoes_equipe_recentes on public.registo_acoes_equipe (criado_em desc, id desc);
comment on table public.registo_acoes_equipe is
  'Central, fatia 0: cada decisão da equipe, com quem a fez e quando. Não se edita nem se apaga (gatilhos). Só o admin lê; só registar_acao_equipe grava.';
comment on column public.registo_acoes_equipe.autor_nome is 'O nome do autor no momento da acção: o registo não muda se a conta mudar ou sair.';

create or replace function public.registo_acoes_equipe_imutavel()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  raise exception 'o registo de acções não se edita nem se apaga' using errcode = '42501';
end;
$$;
drop trigger if exists registo_acoes_equipe_imutavel on public.registo_acoes_equipe;
create trigger registo_acoes_equipe_imutavel
  before update or delete on public.registo_acoes_equipe
  for each row execute function public.registo_acoes_equipe_imutavel();
drop trigger if exists registo_acoes_equipe_sem_truncate on public.registo_acoes_equipe;
create trigger registo_acoes_equipe_sem_truncate
  before truncate on public.registo_acoes_equipe
  for each statement execute function public.registo_acoes_equipe_imutavel();

alter table public.registo_acoes_equipe enable row level security;
revoke all on public.registo_acoes_equipe from public, anon, authenticated;
revoke all on public.registo_acoes_equipe from service_role;
grant select on public.registo_acoes_equipe to authenticated;
grant select on public.registo_acoes_equipe to service_role;
drop policy if exists "registo_acoes_equipe: admin le" on public.registo_acoes_equipe;
create policy "registo_acoes_equipe: admin le" on public.registo_acoes_equipe
  for select to authenticated using (public.is_admin());

create or replace function public.registar_acao_equipe(p_autor uuid, p_acao text, p_alvo_tipo text, p_alvo_id text, p_alvo_rotulo text, p_motivo text)
returns bigint
language plpgsql
security definer
set search_path = public
as $f$
declare
  v_nome text;
  v_id bigint;
begin
  select coalesce(nullif(btrim(full_name), ''), 'Equipe') into v_nome
    from public.profiles where id = p_autor and role = 'admin';
  if not found then
    raise exception 'o autor de uma acção da equipe tem de ser admin' using errcode = '42501';
  end if;
  insert into public.registo_acoes_equipe (autor_id, autor_nome, acao, alvo_tipo, alvo_id, alvo_rotulo, motivo)
  values (p_autor, left(v_nome, 120), p_acao, p_alvo_tipo, nullif(btrim(p_alvo_id), ''), btrim(p_alvo_rotulo), nullif(btrim(p_motivo), ''))
  returning id into v_id;
  return v_id;
end;
$f$;
revoke all on function public.registar_acao_equipe(uuid, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.registar_acao_equipe(uuid, text, text, text, text, text) to service_role;
