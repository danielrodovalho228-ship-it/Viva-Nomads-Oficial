-- Viva Nomads — rollback da 0424 (§83): as duas funções voltam às definições da base (0351 e 0349), sem notas_conduta.
-- Nunca roda sozinho. As telas que leem notas_conduta passam a ver 0 notas (nenhuma média), até a 0424 voltar.
begin;
set local lock_timeout = '5s';

drop function if exists public.avaliadores_publicos();
create or replace function public.avaliadores_publicos()
returns table (numero_credenciado text, nome_curto text, cidade text, avaliacoes_feitas integer, nota_conduta numeric, teste boolean)
language sql
stable
security definer
set search_path = public
as $$
  select c.numero_credenciado,
         -- E1084: o primeiro nome vem da CONTA (sem as marcas "[TESTE QA]" do começo; sem nome ou com e-mail no lugar,
         -- o nome público do parceiro) — a mesma fonte da lista de escolha, do laudo e do admin.
         split_part(
           case
             when nullif(btrim(regexp_replace(btrim(pf.full_name), '^(\[[^\]]*\]\s*)+', '')), '') is not null
              and position('@' in pf.full_name) = 0
               then btrim(regexp_replace(btrim(pf.full_name), '^(\[[^\]]*\]\s*)+', ''))
             else btrim(p.nome_publico)
           end, ' ', 1),
         c.cidade,
         (select count(*)::integer from public.vistoria_pedidos v where v.avaliador_id = c.id and v.status = 'laudo_emitido' and not v.teste),
         (select round(avg((k.pontualidade + k.cordialidade + k.cuidado) / 3.0), 1) from public.vistoria_conduta k
           where k.avaliador_id = c.id and k.autor = 'dono' and k.publicada_em is not null),
         coalesce(pf.is_teste, false)
    from public.avaliadores_credenciamento c
    join public.parceiros p on p.id = c.parceiro_id
    left join public.profiles pf on pf.id = p.user_id
   where c.status in ('ativo', 'em_teste')
$$;
revoke all on function public.avaliadores_publicos() from public;
grant execute on function public.avaliadores_publicos() to anon, authenticated, service_role;

drop function if exists public.avaliador_perfil_publico(text);
create or replace function public.avaliador_perfil_publico(p_numero text)
returns table (numero text, nome_publico text, cidade text, selo text, avaliacoes_feitas integer, nota_conduta numeric)
language sql
stable
security definer
set search_path = public
as $$
  select p.numero,
         btrim(p.nome_publico),
         p.cidade,
         p.selo,
         coalesce((select count(*)::integer from public.vistoria_pedidos v
                    where v.avaliador_id = p.credenciamento_id and v.status = 'laudo_emitido' and not v.teste), 0),
         (select round(avg((k.pontualidade + k.cordialidade + k.cuidado) / 3.0), 1) from public.vistoria_conduta k
           where k.avaliador_id = p.credenciamento_id and k.autor = 'dono' and k.publicada_em is not null)
    from public.avaliadores_perfil_publico p
   where p.numero = p_numero and p.publicado
$$;
revoke all on function public.avaliador_perfil_publico(text) from public;
grant execute on function public.avaliador_perfil_publico(text) to anon, authenticated;

delete from supabase_migrations.schema_migrations where version = '20261219000424';
commit;
