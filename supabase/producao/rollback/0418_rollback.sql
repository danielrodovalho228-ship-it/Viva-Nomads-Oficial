-- Viva Nomads — rollback da 0418 (Segurança F2a): a sessão volta a gravar a própria chave Pix (como na 0236).
begin;
grant select, insert, update, delete on public.recebimento_pix to authenticated;
drop policy if exists recebimento_pix_dono_cria on public.recebimento_pix;
create policy recebimento_pix_dono_cria on public.recebimento_pix for insert to authenticated with check (user_id = auth.uid());
drop policy if exists recebimento_pix_dono_muda on public.recebimento_pix;
create policy recebimento_pix_dono_muda on public.recebimento_pix for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
drop policy if exists recebimento_pix_dono_apaga on public.recebimento_pix;
create policy recebimento_pix_dono_apaga on public.recebimento_pix for delete to authenticated using (user_id = auth.uid());
delete from supabase_migrations.schema_migrations where version = '20261212000418';
commit;
