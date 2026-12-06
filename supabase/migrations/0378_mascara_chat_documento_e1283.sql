-- 0378 (E1283, lotes 58 e 62 do coordenador; ORDENS-DUET 1581 e 1585): a paridade do chat com a guarda do servidor. A
-- máscara do banco (mask_contact, o gatilho das mensagens) mascarava o número de um documento da plataforma
-- (REC-2026-000123) que a guarda do servidor e a tela deixam inteiro desde o E1277: a tela mostrava o número e o banco
-- gravava-o mascarado. Aqui o banco passa a respeitar a MESMA excepção, no mesmo formato estreito: um prefixo de
-- contador (a lista de PREFIXOS com numeração de contador, src/lib/fiscal/prefixos.ts — uma trava confere que é a
-- mesma), hífen, o ano 20xx, hífen e 6 dígitos, com fronteira de palavra dos dois lados. Com o prefixo e o ano mas uma
-- cauda de 10 a 13 dígitos, a cauda é mascarada (um telefone disfarçado, como na guarda do servidor). Nenhuma outra
-- regra da máscara muda. Só daqui para a frente: nenhuma mensagem já gravada muda.
-- base: public.mask_contact(text) ← 0287 sha256:4f4a4c3d009c
-- chamadores: public.mask_contact(text) ← trg_mask_body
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
