/*
  E1480 (Pista 4, ronda 6 sobre a F0, tela 22 "Mensagens programadas"). PURO. A tabela das três mensagens: os momentos
  vêm da regra (respostas/regras.ts: QUANDOS e MODELOS), os assuntos do mockup aprovado.
*/
import { MODELOS, QUANDOS, type Quando } from "../respostas/regras.ts";

export const CTX_PROGRAMADAS = "As mensagens de cada estadia, enviadas sozinhas nas datas certas.";
export const SECAO_PROGRAMADAS = "Em cada estadia, pelos Contratos";
export const NOTA_PROGRAMADAS = "Nada é enviado entre as 22h e as 7h. Você edita o texto de cada mensagem por contrato.";
export const CTA_PROGRAMADAS = "Ver em Contratos";
export const HREF_CONTRATOS = "/dashboard/contratos";

const ASSUNTO: Record<Quando, string> = {
  "7_dias_antes": "Preparar a chegada",
  entrada: "Bem-vindo e vistoria",
  saida: "Conferência e caução",
};

export function linhasProgramadas(): { quando: string; assunto: string }[] {
  return QUANDOS.map((q) => ({ quando: MODELOS[q].rotulo, assunto: ASSUNTO[q] }));
}
