-- V3 (varredura dos avisos): o par busca×imóvel cujo aviso foi DESCARTADO na fila dos proativos (pessoa sem e-mail ou
-- com os avisos desligados, anúncio fora do ar, busca desligada) fica separado do enviado. O fecho continua a gravar
-- enviado_em (não volta ao envio diário) e passa a gravar também descartado_em, no mesmo instante; as contas do admin
-- deixam-no de fora. As linhas de antes não se reescrevem (descartado_em fica vazio).
-- Sem comandos que gerem NOTICE (reaplicar é seguro).
alter table public.alertas_busca_envios add column if not exists descartado_em timestamptz;
