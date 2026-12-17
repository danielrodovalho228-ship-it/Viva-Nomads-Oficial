-- 0401 (Central da equipe, fatia 2b — mockup central-equipe-sequencia-completa, tela 5 "Contestações", aprovado pelo
-- Daniel em 12/12/2026): decidir a contestação do padrão mínimo passa pelo registo de acções (0396), na mesma transação,
-- e sempre com o motivo, que os dois lados leem.
--   • Coluna nova conforto_pendencias.motivo_decisao (até 500): o motivo da decisão da Viva.
--   • decidir_contestacao(autor, pendência, decisão, motivo): só o servidor executa; só "procedente" ou "improcedente".
--     Trava a pendência ainda contestada: outra decisão no meio dá erro e nada muda. O dono do imóvel nunca decide,
--     mesmo que seja admin (a mesma regra que o código já tinha).
--   • Escreve "contestacao_decidida" no registo com o motivo (o registo recusa sem motivo, de 3 a 500) ANTES de mudar a
--     pendência; grava a decisão, quando, quem e o motivo sem espaços nas pontas.
-- Os efeitos da decisão (avisos, foto do nível recusada na procedente, nível recalculado) continuam no servidor.
-- Não mexe em dados (a coluna nasce vazia). Idempotente.
alter table public.conforto_pendencias add column if not exists motivo_decisao text;
alter table public.conforto_pendencias drop constraint if exists conforto_pendencias_motivo_decisao_chk;
alter table public.conforto_pendencias
  add constraint conforto_pendencias_motivo_decisao_chk check (motivo_decisao is null or char_length(motivo_decisao) <= 500);

create or replace function public.decidir_contestacao(p_autor uuid, p_pendencia uuid, p_decisao text, p_motivo text) returns bigint
language plpgsql security definer set search_path = public
as $f$
declare
  r record;
  v_registo bigint;
begin
  if p_decisao is null or p_decisao not in ('procedente', 'improcedente') then
    raise exception 'decisão de contestação desconhecida' using errcode = '22023';
  end if;
  select p.id, pr.owner_id, pr.title
    into r
    from public.conforto_pendencias p
    join public.properties pr on pr.id = p.property_id
   where p.id = p_pendencia and p.status = 'contestada'
   for update of p;
  if not found then
    raise exception 'a contestação já foi decidida' using errcode = 'P0002';
  end if;
  if r.owner_id = p_autor then
    raise exception 'Ninguém decide a contestação do próprio imóvel' using errcode = '42501';
  end if;
  v_registo := public.registar_acao_equipe(
    p_autor,
    'contestacao_decidida',
    'contestacao',
    p_pendencia::text,
    left('Contestação · ' || coalesce(nullif(btrim(r.title), ''), 'imóvel'), 160),
    p_motivo);
  update public.conforto_pendencias
     set status = p_decisao,
         decidido_em = now(),
         decidido_por = p_autor,
         motivo_decisao = btrim(p_motivo)
   where id = p_pendencia;
  return v_registo;
end;
$f$;
revoke all on function public.decidir_contestacao(uuid, uuid, text, text) from public, anon, authenticated;
grant execute on function public.decidir_contestacao(uuid, uuid, text, text) to service_role;
