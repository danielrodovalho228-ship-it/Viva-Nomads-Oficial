-- Viva Nomads — rollback da 0379 (E1284): a política de inserção do dono volta à forma da 0367, letra a letra (sem exigir
-- as assinaturas). Nunca roda sozinho. Não apaga nem anula registro nenhum.
begin;
set local lock_timeout = '5s';
alter policy "proprietário registra recebimento" on public.pagamentos_bloco
  with check (
    marcado_por = (select auth.uid())
    and coalesce(confirmado_pelo_inquilino, false) = false
    and confirmado_em is null
    and anulado_em is null
    and exists (
      select 1 from public.contratos c
        join public.properties p on p.id = c.property_id
       where c.id = pagamentos_bloco.contrato_id and p.owner_id = (select auth.uid())
    )
    and (
      (tipo = 'caucao' and bloco_id is null)
      or (tipo in ('aluguel', 'caucao') and exists (
        select 1 from public.contrato_blocos b
         where b.id = pagamentos_bloco.bloco_id and b.contrato_id = pagamentos_bloco.contrato_id
      ))
    )
  );

delete from supabase_migrations.schema_migrations where version = '20261201000379';
commit;
