-- Viva Nomads — rollback da 0393 (E1455). Repõe a "enviar mensagem" da 0054, com o caso (c) do 1.º contato sobre
-- anúncio ativo. ATENÇÃO: reabre a porta que a Pista 3 provou (pergunta ao dono sem a CAF). Nunca roda sozinho: o
-- rollback do código vem junto.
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
delete from supabase_migrations.schema_migrations where version = '20261212000393';
commit;
