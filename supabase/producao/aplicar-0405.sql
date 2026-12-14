-- Viva Nomads — aplicar 0405 (Central, fatia 4e: investigações e rasto; ver e exportar um caso ficam no registo).
-- Idempotente. Aplicada pela Action quando o PR é mesclado. Alarga as listas de acções e de alvos do registo (0396);
-- não mexe em dados. Rollback: supabase/producao/rollback/0405_rollback.sql.
begin;
set local lock_timeout = '5s';

alter table public.registo_acoes_equipe drop constraint if exists registo_acoes_equipe_acao_chk;
alter table public.registo_acoes_equipe
  add constraint registo_acoes_equipe_acao_chk check (acao in ('anuncio_aprovado', 'anuncio_devolvido', 'documento_aprovado', 'documento_recusado', 'contestacao_decidida', 'item_marcado_urgente', 'atendimento_resolvido', 'credenciamento_aprovado', 'credenciamento_recusado', 'conta_marcada_teste', 'conta_desmarcada_teste', 'permissao_alterada', 'pessoa_convidada', 'pessoa_retirada', 'alerta_fechado', 'acesso_admin', 'caso_consultado', 'caso_exportado'));
alter table public.registo_acoes_equipe drop constraint if exists registo_acoes_equipe_alvo_chk;
alter table public.registo_acoes_equipe
  add constraint registo_acoes_equipe_alvo_chk check (alvo_tipo in ('anuncio', 'documento', 'contestacao', 'atendimento', 'credenciamento', 'conta', 'equipe', 'alerta', 'admin', 'contrato'));

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000405', '0405_rasto_central'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000405');
commit;
