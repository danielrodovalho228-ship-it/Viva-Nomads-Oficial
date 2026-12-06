-- 0379 (E1284; ORDENS-DUET 1585, 1604 e 1605): o pagamento só depois das duas assinaturas.
-- A política de inserção do dono em pagamentos_bloco ("proprietário registra recebimento", última forma na 0367) passa a
-- exigir, no contrato do dono, as DUAS assinaturas (assinado_proprietario_em e assinado_inquilino_em preenchidas). O resto
-- da política fica igual, letra a letra. A ação recusa antes, com a frase "O pagamento só pode ser registrado depois de o
-- contrato ser assinado pelas duas partes."; esta política é a parede: uma inserção direta (ou uma corrida) também é recusada.
-- O que NÃO faz: não muda, apaga nem anula pagamento nenhum (os já gravados em contratos por assinar ficam, e aparecem na
-- linha 1 da Central do E1283); o service_role não passa por políticas (as sementes e as provas continuam a gravar).
-- Rollback: supabase/producao/rollback/0379_rollback.sql (repõe a política da 0367). Prova executada: t1832.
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
