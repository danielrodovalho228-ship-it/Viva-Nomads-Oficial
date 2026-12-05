-- E1316 (ORDEM-DUET-1828, decisão 1; ORDEM-DUET-1834): o alerta de busca salva CORTADO pelo interruptor "Avisos por
-- e-mail" fica separado do enviado. O corte continua a gravar enviado_em (foi para o sino e não volta à fila) e passa a
-- gravar também cortado_em, no mesmo instante. As linhas de antes não se reescrevem (cortado_em fica vazio).
-- Sem comandos que gerem NOTICE (reaplicar é seguro).
alter table public.alertas_busca_envios add column if not exists cortado_em timestamptz not null default now();
