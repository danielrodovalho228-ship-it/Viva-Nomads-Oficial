-- 0420 — respostas rápidas: o teto por dono passa de 20 a 25 (decisão do Gerente de 13/12 sobre o #4685: o limite é o
-- do mockup aprovado das ferramentas, tela 21). Só o número muda no gatilho da 0230; o resto do corpo é o mesmo. O
-- gatilho não é recriado (continua a chamar a mesma função). Sem dado pessoal; nenhuma linha é gravada nem apagada.
-- Rollback: supabase/producao/rollback/0420_rollback.sql (volta a 20; as respostas já salvas acima de 20 ficam).
-- base: public.respostas_rapidas_limite() ← 0230 sha256:154694bd99bb
-- chamadores: public.respostas_rapidas_limite() ← 
-- remove: public.respostas_rapidas_limite() "if (select count(*) from public.respostas_rapidas where owner_id = new.owner_id) >= 20 then" — o teto passa a 25 (decisão do Gerente, 13/12)
-- remove: public.respostas_rapidas_limite() "raise exception 'limite de 20 respostas rápidas' using errcode = 'P0001';" — a mensagem diz o teto novo, 25
create or replace function public.respostas_rapidas_limite() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext('respostas_rapidas:' || new.owner_id::text));
  if (select count(*) from public.respostas_rapidas where owner_id = new.owner_id) >= 25 then
    raise exception 'limite de 25 respostas rápidas' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.respostas_rapidas_limite() from public, anon, authenticated;

comment on table public.respostas_rapidas is
  '55-E2: respostas salvas do dono (até 25, decisão do Gerente de 13/12). Gravação só pelo servidor, com o filtro de contato (bloqueia).';
