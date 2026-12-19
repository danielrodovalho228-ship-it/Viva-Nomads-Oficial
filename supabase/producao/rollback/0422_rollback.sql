-- Viva Nomads — rollback da 0422 (vistoria guiada, F2 do servidor). Tira as tabelas vistoria_guiada_*, a sequência e
-- as funções. ATENÇÃO: as vistorias guiadas, as marcas, as mídias registadas e os registros de estado perdem-se.
-- Nunca roda sozinho: o rollback do código vem junto (as rotas /api/vistoria-guiada deixam de existir).
-- O bucket vistoria-guiada fica: os arquivos apagam-se pelo painel do armazenamento, nunca por SQL.
begin;
set local lock_timeout = '5s';
-- §61 (B1): o rollback não apaga a prova. Com um registro de estado ou uma mídia confirmada, recusa-se: exportar antes.
-- Sem dados (ou com as tabelas já fora), corre como antes. Os exists ficam dentro do if da tabela: tabela ausente não falha.
do $$
begin
  if to_regclass('public.vistoria_guiada_registros') is not null then
    if exists (select 1 from public.vistoria_guiada_registros) then
      raise exception 'há vistorias guiadas registadas: exportar antes';
    end if;
  end if;
  if to_regclass('public.vistoria_guiada_midias') is not null then
    if exists (select 1 from public.vistoria_guiada_midias where confirmada_em is not null) then
      raise exception 'há vistorias guiadas registadas: exportar antes';
    end if;
  end if;
end $$;
-- As duas funções que recebem a linha da vistoria saem antes da tabela, pelo nome (não pelo cascade).
drop function if exists public.vistoria_guiada_a_agir(public.vistoria_guiada_vistorias);
drop function if exists public.vistoria_guiada_papel(public.vistoria_guiada_vistorias);
drop table if exists public.vistoria_guiada_aceites;
drop table if exists public.vistoria_guiada_registros;
drop table if exists public.vistoria_guiada_conferencias_comodos;
drop table if exists public.vistoria_guiada_conferencias;
drop table if exists public.vistoria_guiada_sugestoes;
drop table if exists public.vistoria_guiada_midias;
drop table if exists public.vistoria_guiada_divergencias;
drop table if exists public.vistoria_guiada_localizacoes;
drop table if exists public.vistoria_guiada_marcas;
drop table if exists public.vistoria_guiada_itens;
drop table if exists public.vistoria_guiada_comodos;
drop table if exists public.vistoria_guiada_idempotencia;
drop table if exists public.vistoria_guiada_vistorias cascade;
drop sequence if exists public.vistoria_guiada_registro_seq;
drop function if exists public.vistoria_guiada_orfaos(integer);
drop function if exists public.vistoria_guiada_idem_soltar(uuid);
drop function if exists public.vistoria_guiada_idem_gravar(uuid, integer, jsonb);
drop function if exists public.vistoria_guiada_idem_reservar(uuid, text, text);
drop function if exists public.vistoria_guiada_criar(uuid, text, jsonb, integer);
drop function if exists public.vistoria_guiada_aceitar(uuid, integer);
drop function if exists public.vistoria_guiada_responder_comodo(uuid, text, text, text, timestamptz);
drop function if exists public.vistoria_guiada_texto_ok(text);
drop function if exists public.vistoria_guiada_enviar_conferencia(uuid);
drop function if exists public.vistoria_guiada_conferir(uuid, text, text, text, uuid, timestamptz);
drop function if exists public.vistoria_guiada_nao_vistoriado(uuid, text, text);
drop function if exists public.vistoria_guiada_enviar_captura(uuid);
drop function if exists public.vistoria_guiada_sugestao(uuid, uuid, text, text, timestamptz);
drop function if exists public.vistoria_guiada_marca(uuid, text, text, text, text, timestamptz);
drop function if exists public.vistoria_guiada_midia_recusar(uuid, uuid);
drop function if exists public.vistoria_guiada_midia_confirmar(uuid, uuid, numeric);
drop function if exists public.vistoria_guiada_midia_pendente(uuid, uuid);
drop function if exists public.vistoria_guiada_midia_pedir(uuid, jsonb);
drop function if exists public.vistoria_guiada_localizacao(uuid, boolean, integer, timestamptz);
drop function if exists public.vistoria_guiada_ponto(uuid);
drop function if exists public.vistoria_guiada_ler(uuid);
drop function if exists public.vistoria_guiada_lista(text);
drop function if exists public.vistoria_guiada_portao(uuid);
drop function if exists public.vistoria_guiada_registro_json(uuid);
drop function if exists public.vistoria_guiada_novo_registro(uuid, text);
drop function if exists public.vistoria_guiada_marcas_atuais(uuid);
drop function if exists public.vistoria_guiada_tocar(uuid);
drop function if exists public.vistoria_guiada_exigir(uuid, text, boolean);
drop function if exists public.vistoria_guiada_erro(text, jsonb);
drop function if exists public.vistoria_guiada_permite(text, text);
drop function if exists public.vistoria_guiada_imutavel();
delete from supabase_migrations.schema_migrations where version = '20261221000422';
commit;
