-- Viva Nomads — aplicar 0378 (E1283: a máscara do chat deixa inteiro o número de um documento da plataforma, como a
-- guarda do servidor). Idempotente. Aplicada pela Action quando o PR é mesclado. Não muda mensagem nenhuma.
-- Rollback: supabase/producao/rollback/0378_rollback.sql.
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
  doc text[];
  guardados text[] := '{}';
  i int;
begin
  if r is null then
    return null;
  end if;
  -- E1283 (paridade com a guarda do servidor, E1277): o número de um documento da plataforma — um prefixo de contador,
  -- hífen, o ano 20xx, hífen e 6 dígitos — é guardado inteiro (num marcador, reposto no fim); com o prefixo e o ano mas
  -- uma cauda de 10 a 13 dígitos, a cauda é um telefone disfarçado e é mascarada.
  for doc in select regexp_matches(r, '\m(REC|CAU|DEV|PRV|CND|PRT|ENC|INF|RPG|RSV|REG|VIS|DOS)-(20\d{2})-(\d+)\M', 'g') loop
    if length(doc[3]) = 6 then
      guardados := guardados || (doc[1] || '-' || doc[2] || '-' || doc[3]);
      r := regexp_replace(r, '\m' || doc[1] || '-' || doc[2] || '-' || doc[3] || '\M', chr(57343 + array_length(guardados, 1)), 'g');
    elsif length(doc[3]) between 10 and 13 then
      r := regexp_replace(r, '\m' || doc[1] || '-' || doc[2] || '-' || doc[3] || '\M', doc[1] || '-' || doc[2] || '-' || k, 'g');
    end if;
  end loop;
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
  if array_length(guardados, 1) is not null then
    for i in 1 .. array_length(guardados, 1) loop
      r := replace(r, chr(57343 + i), guardados[i]);
    end loop;
  end if;
  return r;
end;
$$;

insert into supabase_migrations.schema_migrations (version, name)
select '20261201000378', '0378_mascara_chat_documento_e1283'
where not exists (select 1 from supabase_migrations.schema_migrations where version = '20261201000378');
commit;
