-- Viva Nomads — rollback da 0378 (E1283): repõe a mask_contact da 0287, tal como estava (o número de documento volta a
-- ser mascarado no chat). Nunca roda sozinho. Não muda mensagem nenhuma.
begin;
set local lock_timeout = '5s';

create or replace function public.mask_contact(t text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  r text := t;
  m text;
  k constant text := '🔒 [contato protegido]';
  kl constant text := '🔒 [link protegido]';
begin
  if r is null then
    return null;
  end if;
  r := regexp_replace(r, '(https?://)?(wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|t\.me|telegram\.me)/\S+', k, 'gi');
  r := regexp_replace(r, '[[:alnum:]_.+-]+@[[:alnum:]_-]+\.[[:alnum:]_.-]{2,}', k, 'g');
  r := regexp_replace(r, '(https?://)?(www\.)?(instagram|facebook|fb|tiktok)\.com/\S+', k, 'gi');
  -- E445: links externos (http/https, www., encurtadores e domínio com terminação comum), exceto o site da Viva.
  for m in
    select (regexp_matches(
      r,
      '(https?://[^[:space:]<>"'']+|\mwww\.[^[:space:]<>"'']+|\m([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+(com\.br|net\.br|org\.br|com|net|org|br|io|me|ly|co|app|link|site|info|biz|xyz|gl|gd|to|tv|online|store|page|ws|cc)\M([/?#][^[:space:]<>"'']*)?)',
      'gi'))[1]
  loop
    if m !~* '^(https?://)?(www\.)?([a-z0-9-]+\.)*vivanomads\.com\.br([/?#:]|[.,;!)]*$)' then
      r := replace(r, m, kl);
    end if;
  end loop;
  for m in select (regexp_matches(r, '\+?\d[[:digit:][:space:]().-]{7,}\d', 'g'))[1] loop
    if length(regexp_replace(m, '\D', '', 'g')) between 10 and 13 then
      r := replace(r, m, k);
    end if;
  end loop;
  r := regexp_replace(r, '(^|[^[:alnum:]_@])@[A-Za-z0-9._]{2,30}', '\1' || k, 'g');
  return r;
end;
$$;

delete from supabase_migrations.schema_migrations where version = '20261201000378';
commit;
