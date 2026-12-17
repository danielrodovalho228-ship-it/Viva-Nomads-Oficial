-- Viva Nomads — rollback da 0397 (Central, fatia 1b). Nunca roda sozinho: o rollback do código vem junto (sem ele, o
-- Publicar do anúncio novo chamaria uma função que já não existe). Tira a trava, as funções e a tabela das revisões.
-- Os anúncios à espera continuam rascunho (nada vai ao ar sozinho); o dono volta a publicar pelo caminho antigo.
-- As decisões já tomadas continuam no registo de acções (0396), que não se apaga.
begin;
set local lock_timeout = '5s';
drop trigger if exists trg_properties_zz_revisao_central on public.properties;
drop function if exists public.properties_exige_revisao_central();
drop function if exists public.decidir_revisao_anuncio(uuid, uuid, text, text);
drop function if exists public.enviar_anuncio_para_revisao(uuid, uuid);
drop table if exists public.revisoes_anuncio;
delete from supabase_migrations.schema_migrations where version = '20261212000397';
commit;
