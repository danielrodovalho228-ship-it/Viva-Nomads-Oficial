-- 0395 — ponto 7c do coordenador (ordem do Gerente): a limpeza de preparo também se fixa na ACEITAÇÃO. A 0390 guardou no
-- aceite da candidatura sem proposta o aluguel, o condomínio, as contas fixas e a limpeza da estadia, mas não a limpeza de
-- preparo: o contrato sem proposta lia-a do anúncio do dia (properties.prep_fee), e o dono que a subisse depois do aceite
-- mudava o que o 1.º bloco cobra. Junta-se a coluna à mesma cópia, sem tocar na 0390.
-- Anulável: null = cópia guardada antes da 0395 (o servidor usa então a do anúncio, como antes). Não negativa. Os acessos
-- da 0390 ficam como estão (o service_role só lê e insere; ninguém altera). Idempotente.
-- Rollback: supabase/producao/rollback/0395_rollback.sql.

alter table public.valores_do_aceite add column if not exists limpeza_preparo numeric(12, 2);
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'valores_do_aceite_limpeza_preparo_check') then
    alter table public.valores_do_aceite add constraint valores_do_aceite_limpeza_preparo_check check (limpeza_preparo is null or limpeza_preparo >= 0);
  end if;
end $$;
comment on column public.valores_do_aceite.limpeza_preparo is 'Ponto 7c (0395): a limpeza de preparo do anúncio no aceite. null = cópia anterior à 0395 (vale a do anúncio).';
