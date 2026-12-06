-- 0383 — E1308 (ORDEM-DUET-1762, dúvida 4): o evento concluir_cadastro com o caminho anotado.
-- A conta nova conta-se nos dois caminhos com o MESMO evento; a coluna diz por onde entrou: 'codigo' (a entrada por
-- código, gravada pelo beacon do navegador) ou 'google' (a volta do provedor, gravada no servidor). 'apple' fica na
-- lista para o mesmo caminho social. Só o concluir_cadastro leva caminho; as linhas de antes ficam sem (null).
-- Idempotente. Não muda linha nenhuma nem as leituras do admin (contam o tipo, como antes).
alter table public.eventos add column if not exists caminho text;
alter table public.eventos drop constraint if exists eventos_caminho_check;
alter table public.eventos add constraint eventos_caminho_check
  check (caminho is null or (tipo = 'concluir_cadastro' and caminho in ('codigo', 'google', 'apple')));
