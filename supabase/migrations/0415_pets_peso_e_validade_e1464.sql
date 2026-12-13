-- 0415 (E1464, Minha conta F4): a ficha do pet ganha o peso (opcional) e a validade da carteira de vacinação.
-- Só colunas novas, anuláveis, com checagem de faixa; a RLS da 0121 (só a própria pessoa) continua a valer.
-- A faixa da validade relativa a hoje é conferida no servidor (validarValidadeCarteira); aqui só o absurdo é barrado.
alter table public.pets_inquilino add column if not exists peso_kg numeric(4,1);
alter table public.pets_inquilino add column if not exists carteira_valida_ate date;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'pets_inquilino_peso_faixa') then
    alter table public.pets_inquilino add constraint pets_inquilino_peso_faixa check (peso_kg is null or (peso_kg >= 0.1 and peso_kg <= 150));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'pets_inquilino_validade_faixa') then
    alter table public.pets_inquilino add constraint pets_inquilino_validade_faixa
      check (carteira_valida_ate is null or carteira_valida_ate between date '2000-01-01' and date '2100-12-31');
  end if;
end;
$$;
