-- Viva Nomads — rollback da 0393 (E1455). Repõe a "enviar mensagem" da 0054, com o caso (c) do 1.º contato sobre
-- anúncio ativo, e a "inquilino cria lead" da 0057. ATENÇÃO: reabre as duas portas que a Pista 3 provou (pergunta ao
-- dono sem a CAF, pela mensagem direta ou pelo lead criado pela sessão). Nunca roda sozinho: o rollback do código vem
-- junto (o requestLead volta a gravar o lead pela sessão).
begin;
set local lock_timeout = '5s';
alter policy "enviar mensagem" on public.messages
  with check (
    sender_id = auth.uid()
    and (
      exists (
        select 1 from public.leads l
        where (l.tenant_id = auth.uid() and l.owner_id = messages.receiver_id)
           or (l.owner_id  = auth.uid() and l.tenant_id = messages.receiver_id)
      )
      or public.tem_relacao_pedido_com(messages.receiver_id)
      or (
        messages.property_id is not null
        and exists (
          select 1 from public.properties p
          where p.id = messages.property_id
            and p.status = 'active'
            and p.owner_id = messages.receiver_id
            and p.owner_id <> auth.uid()
        )
      )
      or (
        messages.conversation_id is not null
        and exists (
          select 1 from public.messages m
          where m.sender_id = messages.receiver_id
            and m.receiver_id = auth.uid()
            and m.conversation_id = messages.conversation_id
            and m.property_id is not distinct from messages.property_id
        )
      )
    )
  );
drop policy if exists "inquilino cria lead" on public.leads;
create policy "inquilino cria lead" on public.leads
  for insert with check (
    tenant_id = auth.uid()
    and status = 'new'
    and accepted_at is null and rejected_at is null and reject_reason is null
    and decided_by is null and accepted_plan is null and accepted_commission_rate is null
    and coalesce(contact_unlocked, false) = false
    and exists (
      select 1 from public.properties p
      where p.id = leads.property_id
        and p.status = 'active'
        and p.owner_id = leads.owner_id
    )
  );
delete from supabase_migrations.schema_migrations where version = '20261212000393';
commit;
