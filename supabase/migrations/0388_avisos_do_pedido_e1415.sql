-- 0388 (E1415; ORDEM-DUET-2370, com a 2374 e a 2376; ordem formal 2378): o modelo de avisos do pedido de moradia.
-- compatibilidade_pedidos (0285) refeita a partir do corpo da 0285, com:
--  1. ORÇAMENTO a 100%: compatível só com total ≤ orçamento; de 100% a 110% é "quase" (o mural mostra, nada avisa);
--     acima de 110% sai. O total é o do CARTÃO — total_mes_do_cartao, nova, espelho de calcularTudoIncluido
--     (src/lib/precos.ts): valor mensal + condomínio + contas fixas + limpeza durante a estadia (o pacote válido da
--     0144). Caução e limpezas avulsas (preparação, saída) nunca entram. Antes faltava a limpeza durante a estadia.
--  2. PERÍODO pela ocupação de UMA função: imovel_ocupado_entre, nova, espelho de lerOcupacao (E1298,
--     src/lib/data/ocupacao.ts): bloqueio do dono ou importado (property_blocks) e contrato ATIVO pelo período
--     (contratos.periodo, a soma dos blocos da 0176). Antes a função lia contrato_blocos à parte.
--  3. CONTAS APAGADAS fora: o morador e o dono com profiles.apagada_em (0385) não entram (o imóvel apagado já não
--     existe; o de conta apagada fica pausado, e só 'active' entra).
--  4. TESTE e REAL nunca se cruzam: o pedido de uma conta de teste só vê imóveis de donos de teste, e o real só reais.
-- O resto do corpo da 0285 fica igual (cidade e UF, vagas, prazo, faixa, pets e crianças, quartos, bairros,
-- necessidades, destino, internet, a nota e o motivo do "quase"). A duração (r5) é a mesma regra de cabeNoPrazo
-- (src/lib/pedidos/prazo.ts), que a busca passa a usar (M10). Nenhuma linha de dados muda nesta migração.
-- Rollback: supabase/producao/rollback/0388_rollback.sql (repõe a 0285 e apaga as duas funções novas).
-- base: public.compatibilidade_pedidos(uuid, uuid, uuid) ← 0285 sha256:2cd754080211
-- chamadores: public.compatibilidade_pedidos(uuid, uuid, uuid) ← rpc:src/lib/data/pedidos-compat.ts, rpc:src/lib/notifications/proativos-servidor.ts
-- remove: public.compatibilidade_pedidos(uuid, uuid, uuid) "case when p.prazo_meses * 30 < 90 then 'temporada' else 'media_estadia' end as faixa" — ganha a vírgula: a coluna ped_teste vem a seguir
-- remove: public.compatibilidade_pedidos(uuid, uuid, uuid) "pr.monthly_price" — o total passa a ser total_mes_do_cartao (o do cartão)
-- remove: public.compatibilidade_pedidos(uuid, uuid, uuid) "+ coalesce(pr.condo_fee, 0)" — o total passa a ser total_mes_do_cartao (o do cartão)
-- remove: public.compatibilidade_pedidos(uuid, uuid, uuid) "+ case when pr.utilities_mode::text = 'fixed' then coalesce(pr.utilities_estimate, 0) else 0 end as total," — o total passa a ser total_mes_do_cartao (o do cartão)
-- remove: public.compatibilidade_pedidos(uuid, uuid, uuid) "(im.total <= ped.orcamento_mensal * 1.10) as r4," — o orçamento corta a 100%
-- remove: public.compatibilidade_pedidos(uuid, uuid, uuid) "(not exists (select 1 from contratos c join contrato_blocos b on b.contrato_id = c.id" — a ocupação passa a imovel_ocupado_entre (E1298)
-- remove: public.compatibilidade_pedidos(uuid, uuid, uuid) "where c.property_id = im.id and c.status = 'ativo'" — a ocupação passa a imovel_ocupado_entre (E1298)
-- remove: public.compatibilidade_pedidos(uuid, uuid, uuid) "and b.status in ('ativo', 'agendado')" — a ocupação passa a imovel_ocupado_entre (E1298)
-- remove: public.compatibilidade_pedidos(uuid, uuid, uuid) "and b.inicio <= ped.saida and b.fim >= ped.data_inicio)" — a ocupação passa a imovel_ocupado_entre (E1298)
-- remove: public.compatibilidade_pedidos(uuid, uuid, uuid) "and not exists (select 1 from property_blocks pb" — a ocupação passa a imovel_ocupado_entre (E1298)
-- remove: public.compatibilidade_pedidos(uuid, uuid, uuid) "where pb.property_id = im.id" — a ocupação passa a imovel_ocupado_entre (E1298)
-- remove: public.compatibilidade_pedidos(uuid, uuid, uuid) "and pb.inicio <= ped.saida and pb.fim >= ped.data_inicio)" — a ocupação passa a imovel_ocupado_entre (E1298)
-- remove: public.compatibilidade_pedidos(uuid, uuid, uuid) "(par.total > par.orc * 1.10 and par.total <= par.orc * 1.20) as q4," — o quase do orçamento passa a ser de 100% a 110%

-- 1. O total por mês do CARTÃO (calcularTudoIncluido). A limpeza durante a estadia só com o pacote válido da 0144
--    (porMes 1, 2 ou 4; valorMes número de 0 a 100.000) — o mesmo que normalizarLimpezaEstadia aceita. CASE dentro de
--    CASE: o Postgres não garante a ordem do AND, e o texto nunca vira número.
create or replace function public.total_mes_do_cartao(
  p_mensal numeric, p_condominio numeric, p_modo_contas text, p_contas numeric, p_limpeza jsonb
)
returns numeric
language sql
immutable
set search_path = public
as $$
  select coalesce(p_mensal, 0)
         + coalesce(p_condominio, 0)
         + case when p_modo_contas = 'fixed' then coalesce(p_contas, 0) else 0 end
         + case when jsonb_typeof(p_limpeza -> 'porMes') = 'number' and jsonb_typeof(p_limpeza -> 'valorMes') = 'number'
                then case when (p_limpeza ->> 'porMes')::numeric in (1, 2, 4)
                               and (p_limpeza ->> 'valorMes')::numeric between 0 and 100000
                          then round((p_limpeza ->> 'valorMes')::numeric, 2) else 0 end
                else 0 end;
$$;
revoke all on function public.total_mes_do_cartao(numeric, numeric, text, numeric, jsonb) from public, anon, authenticated;
grant execute on function public.total_mes_do_cartao(numeric, numeric, text, numeric, jsonb) to service_role;

-- 2. A ocupação de UMA função (lerOcupacao, E1298): bloqueio (do dono ou importado) ou contrato ATIVO pelo período,
--    em qualquer dia de [p_inicio, p_fim] (fins inclusivos). Contrato cancelado ou encerrado não ocupa.
create or replace function public.imovel_ocupado_entre(p_imovel uuid, p_inicio date, p_fim date)
returns boolean
language sql
stable
set search_path = public
as $$
  select exists (select 1 from property_blocks pb
                  where pb.property_id = p_imovel and pb.inicio <= p_fim and pb.fim >= p_inicio)
      or exists (select 1 from contratos c
                  where c.property_id = p_imovel and c.status = 'ativo'
                    and c.periodo is not null and not isempty(c.periodo)
                    and c.periodo && daterange(p_inicio, p_fim, '[]'));
$$;
revoke all on function public.imovel_ocupado_entre(uuid, date, date) from public, anon, authenticated;
grant execute on function public.imovel_ocupado_entre(uuid, date, date) to service_role;

-- 3. compatibilidade_pedidos: orçamento a 100% (quase até 110%), o total do cartão, a ocupação única, contas apagadas
--    fora, teste nunca com real.
create or replace function public.compatibilidade_pedidos(
  p_pedido uuid default null,
  p_imovel uuid default null,
  p_dono uuid default null
)
returns table (
  pedido_id uuid,
  imovel_id uuid,
  dono_id uuid,
  titulo text,
  situacao text,
  nota int,
  motivo text,
  total_mensal numeric,
  orcamento numeric,
  vagas int,
  ocupantes int,
  prazo_dias int,
  min_dias int,
  max_dias int,
  entrada date,
  disponivel_desde date
)
language sql
stable
security definer
set search_path = public
as $$
  with ped as (
    select p.*,
           p.prazo_meses * 30 as dias,
           p.data_inicio + (p.prazo_meses * 30) - 1 as saida,
           case when p.prazo_meses * 30 < 90 then 'temporada' else 'media_estadia' end as faixa,
           coalesce(pi.is_teste, false) as ped_teste
      from pedidos_moradia p
      join profiles pi on pi.id = p.inquilino_id and pi.apagada_em is null
     where p.status = 'ativo'
       and p.expira_em > now()
       and (p_pedido is null or p.id = p_pedido)
  ),
  im as (
    select pr.*,
           public.total_mes_do_cartao(pr.monthly_price, pr.condo_fee, pr.utilities_mode::text, pr.utilities_estimate, pr.limpeza_estadia) as total,
           coalesce(po.is_teste, false) as dono_teste,
           coalesce(pr.min_period_days, 30) as min_d,
           coalesce(pr.max_period_days, 180) as max_d,
           exists (select 1 from property_proximities x
                    where x.property_id = pr.id
                      and (x.category ilike '%hosp%' or x.category ilike '%saud%' or x.category ilike '%saúd%'))
             or coalesce(pr.google_places, '[]'::jsonb) @> '[{"categoria":"hospital"}]' as perto_hospital,
           exists (select 1 from property_proximities x
                    where x.property_id = pr.id
                      and (x.category ilike '%univ%' or x.category ilike '%facul%'))
             or coalesce(pr.google_places, '[]'::jsonb) @> '[{"categoria":"universidade"}]' as perto_universidade,
           (coalesce(pr.tag_home_office, false)
             or exists (select 1 from property_amenities a where a.property_id = pr.id and a.label ilike 'home office%')) as tem_home_office,
           (coalesce(pr.parking_spots, 0) > 0
             or exists (select 1 from property_amenities a where a.property_id = pr.id and a.label ilike 'vaga de garagem%')) as tem_garagem,
           (coalesce(pr.furnished, false)
             or exists (select 1 from property_amenities a where a.property_id = pr.id and a.label ilike 'mobiliado completo%')) as tem_mobiliado,
           exists (select 1 from property_amenities a where a.property_id = pr.id and a.label ilike '%acessív%') as tem_acessibilidade,
           case coalesce(pr.pets_regras ->> 'porteMax', '')
             when 'P' then 1 when 'M' then 2 when 'G' then 3
             else case when coalesce(pr.pets_allowed, false) then 3 else 0 end
           end as porte_aceito
      from properties pr
      join profiles po on po.id = pr.owner_id and po.apagada_em is null
     where pr.status = 'active'
       and (p_imovel is null or pr.id = p_imovel)
       and (p_dono is null or pr.owner_id = p_dono)
       and public.documento_vigente_status(pr.id, pr.owner_id) = 'approved'
  ),
  par as (
    select ped.id as pid, ped.motivo as ped_motivo, ped.orcamento_mensal as orc, ped.qtd_ocupantes as ocup,
           ped.dias, ped.data_inicio as ent, ped.saida, im.*,
           (im.max_guests is not null and im.max_guests >= ped.qtd_ocupantes) as r3,
           (im.total <= ped.orcamento_mensal) as r4,
           (ped.dias between im.min_d and im.max_d) as r5,
           (not public.imovel_ocupado_entre(im.id, ped.data_inicio, ped.saida)
            and (im.available_until is null or im.available_until >= ped.saida)) as livre,
           (im.available_from is null or im.available_from <= ped.data_inicio) as disponivel_na_entrada,
           ((not ped.pets or coalesce(im.pets_allowed, false))
            and (not ped.criancas or coalesce(im.children_allowed, false))
            -- Porte do pet: pequeno=1, médio=2, grande=3; o anúncio aceita até o porte dele.
            and (not ped.pets or ped.porte_pet is null
                 or im.porte_aceito >= case ped.porte_pet when 'pequeno' then 1 when 'medio' then 2 else 3 end)) as r7,
           (coalesce(cardinality(im.faixas_aceitas), 0) = 0 or ped.faixa = any (im.faixas_aceitas)) as r8,
           -- Campos do Prompt 30.
           (ped.quartos_min is null or ped.quartos_min = 0 or coalesce(im.bedrooms, 0) >= ped.quartos_min) as r9,
           (cardinality(ped.bairros) = 0
             or exists (select 1 from unnest(ped.bairros) b
                         where position(chave_cidade(b) in chave_cidade(coalesce(im.address, ''))) > 0)) as r10,
           ((not 'home_office' = any (ped.necessidades) or im.tem_home_office)
            and (not 'garagem' = any (ped.necessidades) or im.tem_garagem)
            and (not 'mobiliado_completo' = any (ped.necessidades) or im.tem_mobiliado)
            and (not 'acessibilidade' = any (ped.necessidades) or im.tem_acessibilidade)
            and ('aceita_dividir' = any (ped.necessidades) or coalesce(im.property_type, '') <> 'quarto')) as r11,
           -- Prompt 37: "até N min" do local de trabalho (tempo do cache, arredondado como a tela mostra).
           (ped.destino is null or (ped.destino ->> 'ate') is null
             or exists (select 1 from tempos_deslocamento t
                         where t.property_id = im.id
                           and t.destino_chave = public.chave_destino(ped.destino)
                           and t.modo = coalesce(ped.destino ->> 'modo_preferido', 'carro')
                           and t.minutos is not null
                           and greatest(5, ceil(t.minutos / 5) * 5) <= (ped.destino ->> 'ate')::int)) as r12,
           -- Prompt 57 fase 2: "internet medida a partir de" — só com medição VÁLIDA do dono que alcança o valor
           -- (a mesma view da busca; internet só informada não conta).
           (ped.internet_min_mbps is null
             or exists (select 1 from public.internet_medida_publica_lista() m
                         where m.property_id = im.id and m.download_mbps >= ped.internet_min_mbps)) as r13
      from ped
      join im
        on chave_cidade(im.city) = chave_cidade(ped.cidade)
       and (im.state is null or ped.uf is null or upper(im.state) = upper(ped.uf))
       and im.owner_id <> ped.inquilino_id
       and im.dono_teste = ped.ped_teste
  ),
  aval as (
    select par.*,
           (par.livre and par.disponivel_na_entrada) as r6,
           (par.total > par.orc and par.total <= par.orc * 1.10) as q4,
           ((par.dias < par.min_d and par.min_d - par.dias <= 30)
             or (par.dias > par.max_d and par.dias - par.max_d <= 30)) as q5,
           (par.livre and not par.disponivel_na_entrada and par.available_from - par.ent <= 15) as q6,
           (par.r3 and par.r7 and par.r8 and par.r9 and par.r10 and par.r11 and par.r12 and par.r13) as fixas
      from par
  ),
  final as (
    select aval.*,
           (case when aval.r4 then 0 else 1 end
            + case when aval.r5 then 0 else 1 end
            + case when aval.r6 then 0 else 1 end) as falhas
      from aval
  )
  select f.pid,
         f.id,
         f.owner_id,
         f.title,
         case
           when f.fixas and f.r4 and f.r5 and f.r6 then 'compativel'
           when f.fixas and f.falhas = 1
                and ((not f.r4 and f.q4) or (not f.r5 and f.q5) or (not f.r6 and f.q6)) then 'quase'
           else 'demais'
         end,
         least(100,
           case when f.orc <= 0 then 0
                when f.total <= f.orc then 40
                else greatest(0, 40 - round(40 * (f.total - f.orc) / (f.orc * 0.2)))::int end
           + case when f.max_guests is null then 0
                  when f.max_guests - f.ocup >= 2 then 20
                  when f.max_guests - f.ocup = 1 then 15
                  when f.max_guests = f.ocup then 10
                  else 0 end
           + case
               when f.ped_motivo in ('trabalho_remoto', 'relocacao_corporativa')
                 then case when f.tem_home_office then 20 else 0 end
               when f.ped_motivo = 'tratamento_medico'
                 then case when f.perto_hospital then 20 else 0 end
               when f.ped_motivo = 'intercambio_pos'
                 then case when f.perto_universidade then 20 else 0 end
               else 10
             end
           + case when coalesce(f.ready_to_live_badge, false) then 10 else 0 end
           + case when f.disponivel_na_entrada then 10 else 0 end
         )::int,
         case
           when not f.fixas or f.falhas <> 1 then null
           when not f.r4 and f.q4 then
             'R$ ' || replace(to_char(round(f.total - f.orc), 'FM999,999,990'), ',', '.') || ' acima do orçamento'
           when not f.r5 and f.q5 and f.dias < f.min_d then
             'prazo ' || (f.min_d - f.dias) || ' dias abaixo do mínimo do anúncio'
           when not f.r5 and f.q5 then
             'prazo ' || (f.dias - f.max_d) || ' dias acima do máximo do anúncio'
           when not f.r6 and f.q6 then
             'começa ' || (f.available_from - f.ent) || ' dias depois'
         end,
         f.total,
         f.orc,
         f.max_guests,
         f.ocup,
         f.dias,
         f.min_d,
         f.max_d,
         f.ent,
         f.available_from
    from final f;
$$;

revoke all on function public.compatibilidade_pedidos(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function public.compatibilidade_pedidos(uuid, uuid, uuid) to service_role;
