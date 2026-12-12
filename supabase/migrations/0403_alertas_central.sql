-- 0403 (Central da equipe, fatia 4a — mockup central-equipe-sequencia-completa, tela 8 "Saúde e alertas", aprovado pelo
-- Daniel em 12/12/2026): "Quando um alerta abre, ele fica aqui e no Início da Central até alguém o fechar com a
-- resolução escrita."
--   • alertas_central: um alerta por origem (a mesma falha não abre dois). Hoje só a cópia noturna que falha abre um
--     (tipo 'backup_copia', origem 'backup_copia:<id da execução>'). Sem dado de usuário: título e detalhe da falha.
--     Só o admin lê (RLS is_admin()); ninguém da sessão escreve.
--   • abrir_alerta_central: só o servidor; a origem repetida devolve null.
--   • fechar_alerta_central(autor, alerta, resolução): só o servidor; trava o alerta aberto; escreve "alerta_fechado"
--     no registo de acções (0396: o motivo é obrigatório, de 3 a 500) ANTES de fechar; a resolução fica no alerta.
-- Idempotente. Rollback: supabase/producao/rollback/0403_rollback.sql.
create table if not exists public.alertas_central (
  id bigint generated always as identity primary key,
  origem text not null unique check (char_length(origem) between 1 and 200),
  tipo text not null check (tipo in ('backup_copia')),
  titulo text not null check (char_length(titulo) between 1 and 160),
  detalhe text check (detalhe is null or (char_length(detalhe) <= 300 and position('@' in detalhe) = 0)),
  aberto_em timestamptz not null default now(),
  fechado_em timestamptz,
  fechado_por uuid references public.profiles(id) on delete set null,
  resolucao text check (resolucao is null or char_length(btrim(resolucao)) between 3 and 500),
  constraint alertas_central_fecho_com_resolucao check ((fechado_em is null) = (resolucao is null))
);
create index if not exists alertas_central_abertos_idx on public.alertas_central (aberto_em) where fechado_em is null;

alter table public.alertas_central enable row level security;
revoke all on public.alertas_central from public, anon, authenticated;
grant select on public.alertas_central to authenticated;
grant all on public.alertas_central to service_role;
drop policy if exists alertas_central_admin_le on public.alertas_central;
create policy alertas_central_admin_le on public.alertas_central for select to authenticated
  using (public.is_admin());
comment on table public.alertas_central is 'Central da equipe, fatia 4a: os alertas da Saúde e alertas. Abertos até alguém da equipe os fechar com a resolução escrita (no registo de acções).';

create or replace function public.abrir_alerta_central(p_origem text, p_tipo text, p_titulo text, p_detalhe text) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  v_id bigint;
begin
  insert into public.alertas_central (origem, tipo, titulo, detalhe)
  values (p_origem, p_tipo, left(p_titulo, 160), left(p_detalhe, 300))
  on conflict (origem) do nothing
  returning id into v_id;
  return v_id;
end;
$f$;
revoke all on function public.abrir_alerta_central(text, text, text, text) from public, anon, authenticated;
grant execute on function public.abrir_alerta_central(text, text, text, text) to service_role;

create or replace function public.fechar_alerta_central(p_autor uuid, p_alerta bigint, p_resolucao text) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  r record;
  v_registo bigint;
begin
  select a.id, a.titulo
    into r
    from public.alertas_central a
   where a.id = p_alerta and a.fechado_em is null
   for update;
  if not found then
    raise exception 'o alerta já foi fechado' using errcode = 'P0002';
  end if;
  v_registo := public.registar_acao_equipe(
    p_autor,
    'alerta_fechado',
    'alerta',
    p_alerta::text,
    r.titulo,
    p_resolucao);
  update public.alertas_central
     set fechado_em = now(),
         fechado_por = p_autor,
         resolucao = btrim(p_resolucao)
   where id = p_alerta;
  return v_registo;
end;
$f$;
revoke all on function public.fechar_alerta_central(uuid, bigint, text) from public, anon, authenticated;
grant execute on function public.fechar_alerta_central(uuid, bigint, text) to service_role;
