-- Viva Nomads — aplicar 0379 (E1284: o pagamento só depois das duas assinaturas — a política de inserção do dono passa
-- a exigir as duas assinaturas no contrato). Idempotente (alter policy reescreve a mesma forma).
-- Aplicada pela Action quando o PR é mesclado. NÃO regrava, apaga nem anula linha nenhuma.
-- Rollback: supabase/producao/rollback/0379_rollback.sql.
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
         and c.assinado_proprietario_em is not null
         and c.assinado_inquilino_em is not null
    )
    and (
      (tipo = 'caucao' and bloco_id is null)
      or (tipo in ('aluguel', 'caucao') and exists (
        select 1 from public.contrato_blocos b
         where b.id = pagamentos_bloco.bloco_id and b.contrato_id = pagamentos_bloco.contrato_id
      ))
    )
  );

insert into supabase_migrations.schema_migrations (version, name)
select '20261201000379', '0379_pagamento_so_assinado_e1284'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261201000379');
commit;
