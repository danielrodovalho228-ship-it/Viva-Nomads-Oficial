-- 0372 (E1261 PR 1, ESPEC-E1261 v11, secções 4.1 e 8; PRONTIDAO-E1261-PR1-v4, secção 3; ORDENS-DUET 1378 e 1391): o
-- parecer do dono e os itens do desconto.
--   conferencias.aviso_foto_em          : a marca do aviso da foto, gravada quando a conferência de ENTRADA nasce com a
--                                          chave ligada; o regime dos itens lê-a (sem ela, o regime antigo).
--   caucao_desconto_itens.item_saida_id  : o item da conferência de saída de que o desconto parte (o cômodo, a descrição
--                                          e a foto de saída vêm dele).
--   caucao_desconto_itens.item_entrada_id: o item da conferência de entrada de onde vem a foto de entrada.
--   caucao_prazos.aviso_saida_em         : o aviso 1 ao dono ("Dê o parecer da saída"), uma vez só.
--   caucao_prazos.lembrete_parecer_em    : o lembrete do parecer (aviso 2, crítico), uma vez só.
--   caucao_prazos.aviso_parecer_em       : o aviso 5 ao morador; os 5 dias da resposta contam dele (só com prova de envio).
--   e a regra do formato dos três caminhos do item.
-- O que NÃO faz: não grava nem regrava linha nenhuma (as duas tabelas dos prazos estão vazias em produção; as conferências
-- que existem ficam sem marca: o regime antigo, a trava do coordenador); não muda a política nem a RLS; não toca no estado
-- do item (o item retirado é do PR 2). Sem dado pessoal.
-- Rollback: supabase/producao/rollback/0372_rollback.sql (com dados nas colunas novas, falha sem mudar nada).
alter table public.conferencias
  add column if not exists aviso_foto_em timestamptz;

alter table public.caucao_desconto_itens
  add column if not exists item_saida_id uuid references public.conferencia_itens (id),
  add column if not exists item_entrada_id uuid references public.conferencia_itens (id);

alter table public.caucao_prazos
  add column if not exists aviso_saida_em timestamptz,
  add column if not exists lembrete_parecer_em timestamptz,
  add column if not exists aviso_parecer_em timestamptz;

-- Os três caminhos do item: as duas fotos no formato da conferência (são as fotos dela) e o comprovante no formato do
-- comprovante da 0371 (a pasta de quem enviou e um PDF ou imagem). Nunca um endereço de fora.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'caucao_desconto_itens_caminhos_chk' and conrelid = 'public.caucao_desconto_itens'::regclass) then
    alter table public.caucao_desconto_itens add constraint caucao_desconto_itens_caminhos_chk
      check (
        foto_entrada_path ~ '^[0-9a-zA-Z-]+/[0-9a-zA-Z._-]+$'
        and foto_saida_path ~ '^[0-9a-zA-Z-]+/[0-9a-zA-Z._-]+$'
        and comprovante_path ~ '^[0-9a-zA-Z-]+/[0-9a-zA-Z_-]+\.(pdf|jpg|png|webp)$'
      );
  end if;
end $$;
