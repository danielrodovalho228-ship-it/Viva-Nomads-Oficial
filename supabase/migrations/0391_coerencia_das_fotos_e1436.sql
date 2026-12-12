-- 0391 (E1436 — decisão do Daniel, 11/12/2026): a análise das fotos confere também a coerência do conjunto.
-- fotos_coerencia guarda o veredito do modelo por anúncio e por conjunto de fotos (impressao = sha256 dos caminhos, na
-- ordem da galeria) e a confirmação do dono de que são do mesmo imóvel (quem e quando). O servidor grava (service role);
-- o dono só lê o do próprio anúncio. Sem dado pessoal além do id de quem confirmou; nenhuma imagem nem texto do modelo.
-- A publicação (updateProperty) recusa, com a explicação, o conjunto julgado misturado e ainda não confirmado.
create table if not exists public.fotos_coerencia (
  property_id uuid not null references public.properties(id) on delete cascade,
  impressao text not null check (impressao ~ '^[0-9a-f]{64}$'),
  misturado boolean not null,
  suspeitas smallint[] not null default '{}' check (cardinality(suspeitas) <= 40),
  modelo text not null check (char_length(modelo) between 1 and 60),
  conferido_em timestamptz not null default now(),
  confirmado_em timestamptz,
  confirmado_por uuid references auth.users(id) on delete set null,
  primary key (property_id, impressao),
  check ((confirmado_em is null) = (confirmado_por is null))
);

alter table public.fotos_coerencia enable row level security;
revoke all on public.fotos_coerencia from public, anon, authenticated;
grant select on public.fotos_coerencia to authenticated;
grant all on public.fotos_coerencia to service_role;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname='public' and tablename='fotos_coerencia' and policyname='fotos_coerencia: dono le') then
    create policy "fotos_coerencia: dono le" on public.fotos_coerencia for select to authenticated
      using (exists (select 1 from public.properties p where p.id = property_id and p.owner_id = auth.uid()) or public.is_admin());
  end if;
end;
$$;
