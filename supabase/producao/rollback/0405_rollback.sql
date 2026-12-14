-- Viva Nomads — rollback da 0405 (Central, fatia 4e). Nunca roda sozinho: o rollback do código vem junto (sem ele, o rasto
-- tentaria gravar acções que o banco recusa e não mostraria o caso). Volta às listas da 0396 SEM apagar nada: as linhas
-- que já têm caso_consultado, caso_exportado ou o alvo contrato ficam (o registo não se apaga), e por isso as restrições
-- voltam "not valid" (valem para as linhas novas, não para as que já lá estão).
begin;
set local lock_timeout = '5s';
alter table public.registo_acoes_equipe drop constraint if exists registo_acoes_equipe_acao_chk;
alter table public.registo_acoes_equipe
  add constraint registo_acoes_equipe_acao_chk check (acao in ('anuncio_aprovado', 'anuncio_devolvido', 'documento_aprovado', 'documento_recusado', 'contestacao_decidida', 'item_marcado_urgente', 'atendimento_resolvido', 'credenciamento_aprovado', 'credenciamento_recusado', 'conta_marcada_teste', 'conta_desmarcada_teste', 'permissao_alterada', 'pessoa_convidada', 'pessoa_retirada', 'alerta_fechado', 'acesso_admin')) not valid;
alter table public.registo_acoes_equipe drop constraint if exists registo_acoes_equipe_alvo_chk;
alter table public.registo_acoes_equipe
  add constraint registo_acoes_equipe_alvo_chk check (alvo_tipo in ('anuncio', 'documento', 'contestacao', 'atendimento', 'credenciamento', 'conta', 'equipe', 'alerta', 'admin')) not valid;
delete from supabase_migrations.schema_migrations where version = '20261212000405';
commit;
