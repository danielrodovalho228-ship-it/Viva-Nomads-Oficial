-- 0400 — E1418 F1, o formulário do pedido de moradia: os motivos passam a ser até 3, pela ordem de importância (decisão
-- do Daniel de 12/12/2026), com a partilha desligada por omissão e o motivo de saúde só com autorização expressa.
-- - motivos (text[]): a escolha inteira, só da própria pessoa (a política "inquilino gerencia seus pedidos" já fecha a
--   linha aos outros; o mural lê pelas funções security definer, que não devolvem esta coluna).
-- - motivo (a coluna antiga, que as funções do mural já devolvem) passa a guardar só o partilhado; deixa de ser obrigatória
--   (o passo dos motivos é opcional). Nada nas funções muda: com motivo null, a nota usa o ramo neutro (10).
-- Idempotente. Rollback: supabase/producao/rollback/0400_rollback.sql.

alter table public.pedidos_moradia alter column motivo drop not null;
alter table public.pedidos_moradia add column if not exists motivos text[] not null default '{}';
alter table public.pedidos_moradia add column if not exists motivos_partilhados boolean not null default false;
alter table public.pedidos_moradia add column if not exists saude_autorizada_em timestamptz;

create or replace function public.motivos_pedido_validos(m text[])
returns boolean
language sql
immutable
set search_path = public
as $$
  select coalesce(cardinality(m), 0) <= 3
     and m <@ array['trabalho_remoto', 'tratamento_medico', 'relocacao_corporativa', 'intercambio_pos', 'reforma_transicao',
                    'mudanca_familiar', 'aposentadoria_lifestyle', 'viagem_longa', 'outro']::text[]
     and coalesce(cardinality(m), 0) = (select count(distinct x) from unnest(m) as x)
$$;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pedidos_moradia_motivos_check') then
    alter table public.pedidos_moradia add constraint pedidos_moradia_motivos_check check (public.motivos_pedido_validos(motivos));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pedidos_moradia_saude_autorizada_check') then
    -- A autorização de saúde só existe com a partilha ligada e saúde na escolha.
    alter table public.pedidos_moradia add constraint pedidos_moradia_saude_autorizada_check
      check (saude_autorizada_em is null or (motivos_partilhados and 'tratamento_medico' = any (motivos)));
  end if;
end $$;

-- Os pedidos de antes. Só a lista vazia recebe o motivo antigo (correr duas vezes não muda nada).
-- B1 (coordenador, §38, 18/12): a coluna motivo é o que o mural mostra, também a quem não tem login (pedidos_publicos,
-- 0077). Saúde só sai com autorização expressa, que os pedidos antigos não têm: o motivo de saúde entra na lista
-- privada, a coluna pública fica a null e a partilha desligada. A pessoa volta a partilhar, se quiser, com a autorização.
update public.pedidos_moradia
   set motivos = array[motivo], motivo = null, motivos_partilhados = false
 where motivos = '{}'
   and motivo = 'tratamento_medico';
-- Os outros motivos válidos entram na lista e continuam partilhados, como sempre foram mostrados. Os motivos antigos
-- fora da lista atual (as chaves da 0030) não entram.
update public.pedidos_moradia
   set motivos = array[motivo], motivos_partilhados = true
 where motivos = '{}'
   and motivo is not null
   and motivo <> 'tratamento_medico'
   and public.motivos_pedido_validos(array[motivo]);

-- B2 (§38): o banco segura as regras, não só a tela (a política do morador é "for all" e deixa-o escrever motivo).
-- Antes das regras, arruma-se o que elas recusariam (idempotente):
-- - saúde na coluna pública sem autorização: sai do mural, partilha desligada (fica na lista privada);
update public.pedidos_moradia
   set motivo = null, motivos_partilhados = false
 where motivo = 'tratamento_medico'
   and saude_autorizada_em is null;
-- - motivo público que não é um dos partilhados da lista (as chaves antigas da 0030, ou partilha desligada): sai do
--   mural. O pedido fica; a nota do mural usa o ramo neutro.
update public.pedidos_moradia
   set motivo = null
 where motivo is not null
   and not (motivos_partilhados and motivo = any (motivos));

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pedidos_moradia_motivo_partilhado_check') then
    -- (1) A coluna pública só guarda um motivo partilhado, e da própria lista.
    alter table public.pedidos_moradia add constraint pedidos_moradia_motivo_partilhado_check
      check (motivo is null or (motivos_partilhados and motivo = any (motivos)));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pedidos_moradia_motivo_saude_check') then
    -- (2) Saúde na coluna pública só com a autorização expressa.
    alter table public.pedidos_moradia add constraint pedidos_moradia_motivo_saude_check
      check (motivo is distinct from 'tratamento_medico' or saude_autorizada_em is not null);
  end if;
end $$;

comment on column public.pedidos_moradia.motivos is 'E1418 F1 (0400): até 3 motivos, pela ordem de importância. Só a própria pessoa lê (a política do inquilino).';
comment on column public.pedidos_moradia.motivos_partilhados is 'E1418 F1 (0400): a pessoa escolheu partilhar os motivos com os proprietários. Desligado por omissão.';
comment on column public.pedidos_moradia.saude_autorizada_em is 'E1418 F1 (0400): quando a pessoa autorizou expressamente partilhar o motivo de saúde.';
comment on column public.pedidos_moradia.motivo is 'Desde a 0400: só o que a pessoa partilhou (o primeiro motivo partilhável), ou null. É o que o mural lê.';
