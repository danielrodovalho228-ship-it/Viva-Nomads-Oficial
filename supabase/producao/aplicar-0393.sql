-- Viva Nomads — aplicar 0393 (E1455: a política "enviar mensagem" perde o caso (c), o 1.º contato sobre anúncio ativo
-- pela sessão) e a porta dos leads fecha (sai "inquilino cria lead"). Idempotente. Aplicada pela Action quando o PR é mesclado.
-- Rollback: supabase/producao/rollback/0393_rollback.sql.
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

insert into supabase_migrations.schema_migrations (version, name)
select '20261212000393', '0393_mensagens_sem_primeiro_contato_e1455'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261212000393');
commit;
