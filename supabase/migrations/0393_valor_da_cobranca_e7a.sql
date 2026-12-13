-- 0393 — ponto 7a do coordenador (ordem do Gerente): o valor de cada cobrança da taxa regista-se à CRIAÇÃO.
-- Antes, cobrancas_fechamento guardava só o id da cobrança no Asaas: o valor cobrado não ficava em lado nenhum cá
-- dentro, e a linha da taxa no cartão do dinheiro do proprietário não tinha fonte.
--   • valor (numeric, não negativo) e valor_origem: 'criacao' (gravado quando a cobrança nasce) ou 'fornecedor'
--     (recuperado depois, só de leitura, junto do Asaas — scripts/cobrancas/recuperar-valores.ts);
--   • os dois andam juntos (os dois nulos, ou os dois preenchidos);
--   • o valor registado nunca muda: o gatilho recusa trocar um valor ou a origem já gravados (preencher o que falta,
--     sim).
-- Aditiva: as linhas que já existem ficam com o valor nulo até à recuperação. Sem dado pessoal.
-- Rollback: supabase/producao/rollback/0393_rollback.sql.
alter table public.cobrancas_fechamento add column if not exists valor numeric(12,2);
alter table public.cobrancas_fechamento add column if not exists valor_origem text;
alter table public.cobrancas_fechamento drop constraint if exists cobrancas_fechamento_valor_check;
alter table public.cobrancas_fechamento add constraint cobrancas_fechamento_valor_check
  check (valor is null or valor >= 0);
alter table public.cobrancas_fechamento drop constraint if exists cobrancas_fechamento_valor_origem_check;
alter table public.cobrancas_fechamento add constraint cobrancas_fechamento_valor_origem_check
  check (valor_origem is null or valor_origem in ('criacao', 'fornecedor'));
alter table public.cobrancas_fechamento drop constraint if exists cobrancas_fechamento_valor_com_origem_check;
alter table public.cobrancas_fechamento add constraint cobrancas_fechamento_valor_com_origem_check
  check ((valor is null) = (valor_origem is null));

create or replace function public.cobranca_valor_imutavel()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if old.valor is not null and new.valor is distinct from old.valor then
    raise exception 'cobranca: o valor registado não muda' using errcode = '42501';
  end if;
  if old.valor_origem is not null and new.valor_origem is distinct from old.valor_origem then
    raise exception 'cobranca: a origem do valor registado não muda' using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists cobranca_valor_imutavel on public.cobrancas_fechamento;
create trigger cobranca_valor_imutavel
  before update of valor, valor_origem on public.cobrancas_fechamento
  for each row execute function public.cobranca_valor_imutavel();
