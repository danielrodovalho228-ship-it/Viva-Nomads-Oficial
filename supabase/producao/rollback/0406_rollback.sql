-- Rollback da 0406 (E1470 F1). Apaga a tabela das fotos e o bucket SÓ se estiver vazio (os arquivos ficam se houver).
-- Os valores novos dos enums (chaves_acesso, limpeza, encerrado) NÃO saem: o Postgres não remove valor de enum, e
-- nenhuma linha antiga os usa — ficam inertes. Depois do rollback, o registo da migração sai da lista.
begin;
drop table if exists public.service_order_fotos;
delete from storage.buckets b where b.id = 'chamados-fotos' and not exists (select 1 from storage.objects o where o.bucket_id = b.id);
delete from supabase_migrations.schema_migrations where version = '20261212000406';
commit;
