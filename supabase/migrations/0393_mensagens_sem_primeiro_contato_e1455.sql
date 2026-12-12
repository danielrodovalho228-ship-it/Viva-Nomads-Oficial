-- 0393 — E1455 (#4585), veredito da Pista 3 e cura decidida pelo Gerente: fecha-se a porta do "1.º contato" em
-- public.messages. O caso (c) da política "enviar mensagem" (0054) deixava qualquer conta com sessão escrever direto ao
-- dono de um anúncio ativo, com a chave pública. Por aí passava a pergunta sem a CAF dos dois lados, sem os tectos e
-- sem o tapar dos contactos. Ficam os caminhos próprios:
--   (a) um lead entre as partes (dúvida, visita ou candidatura, criado pelo servidor nos seus degraus);
--   (b) uma resposta a Pedido de Moradia entre as partes;
--   (d) a resposta a quem já te escreveu na mesma conversa e sobre o mesmo imóvel.
-- O pedido de reserva e o pedido de visita (mensagens fixas, sem texto livre) gravam agora pelo acesso de serviço.
-- Porta dos leads (decisão do Gerente: FECHA): a política "inquilino cria lead" (0057) deixava o morador criar pela
-- sessão um lead direto sobre um anúncio ativo e, com ele, entrar no caso (a) acima e escrever ao dono fora da regra da
-- pergunta. Sai a permissão: o lead (dúvida, visita e candidatura) nasce no requestLead pelo acesso de serviço, que
-- confere o que a política conferia. Ler e decidir não mudam ("leads das partes", "admin lê leads").
-- Idempotente (alter policy; drop policy if exists). Rollback: supabase/producao/rollback/0393_rollback.sql.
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
