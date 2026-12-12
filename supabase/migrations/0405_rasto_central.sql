-- 0405 (Central da equipe, fatia 4e — mockup central-equipe-sequencia-completa, tela 15 "Investigações e rasto",
-- aprovado pelo Daniel em 12/12/2026): "ver também é um acto". O registo de acções (0396) ganha duas acções sem motivo,
-- caso_consultado (a equipe abriu o rasto de um contrato) e caso_exportado (a equipe tirou o ficheiro do caso), e o
-- alvo contrato. As listas são as de src/lib/central/registo-acoes.ts. A regra do motivo não muda.
-- Só alarga as listas; não mexe em dados (as linhas que já existem cabem nas listas novas). Idempotente.
-- Desfazer: supabase/producao/rollback/0405_rollback.sql.
alter table public.registo_acoes_equipe drop constraint if exists registo_acoes_equipe_acao_chk;
alter table public.registo_acoes_equipe
  add constraint registo_acoes_equipe_acao_chk check (acao in ('anuncio_aprovado', 'anuncio_devolvido', 'documento_aprovado', 'documento_recusado', 'contestacao_decidida', 'item_marcado_urgente', 'atendimento_resolvido', 'credenciamento_aprovado', 'credenciamento_recusado', 'conta_marcada_teste', 'conta_desmarcada_teste', 'permissao_alterada', 'pessoa_convidada', 'pessoa_retirada', 'alerta_fechado', 'acesso_admin', 'caso_consultado', 'caso_exportado'));
alter table public.registo_acoes_equipe drop constraint if exists registo_acoes_equipe_alvo_chk;
alter table public.registo_acoes_equipe
  add constraint registo_acoes_equipe_alvo_chk check (alvo_tipo in ('anuncio', 'documento', 'contestacao', 'atendimento', 'credenciamento', 'conta', 'equipe', 'alerta', 'admin', 'contrato'));
