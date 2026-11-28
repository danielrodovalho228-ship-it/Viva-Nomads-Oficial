-- Viva Nomads — aplicar 0372 (E1261 PR 1: o parecer do dono e os itens do desconto). Idempotente.
-- Aplicada pela Action quando o PR é mesclado. Não grava nem regrava linha nenhuma; não muda o acesso.
-- Rollback: supabase/producao/rollback/0372_rollback.sql.
begin;
set local lock_timeout = '5s';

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

insert into supabase_migrations.schema_migrations (version, name)
select '20261128000372', '0372_caucao_parecer_e1261'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261128000372');
commit;
