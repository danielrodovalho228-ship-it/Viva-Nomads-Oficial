/*
  E1477 (Pista 4, ronda 6 sobre a F0, tela 19 "Solicitações de manutenção"). PURO. A lista compacta dos chamados das
  casas do dono: a mesma fila do E1470 (ordenarFilaDoProprietario: abertos antes dos fechados, urgentes primeiro, depois
  o prazo da 1ª resposta) e UM estado por linha (estadoDoCartao: "Urgente · 4h", "Prazo vencido", "Em atendimento"…).
  A regra dos prazos lê as urgências do chamado (URGENCIAS_CHAMADO).
*/
import { estadoDoCartao, ordenarFilaDoProprietario, URGENCIAS_CHAMADO } from "../chamados-estadia/regras.ts";

export const CTX_MANUTENCAO = "Os chamados das suas casas, urgentes no topo e por prazo. É a mesma fila dos chamados da estadia, do seu lado.";
const horas = (id: "urgente" | "normal") => URGENCIAS_CHAMADO.find((u) => u.id === id)!.horas;
/** PROPOSTA DE TEXTO na última frase ("quem mora", sem supor o género de quem mora). */
export const REGRA_PRAZOS = `Urgente: primeira resposta em até ${horas("urgente")} horas. Normal: em até ${horas("normal")} horas. Quem resolve confirma, e quem mora confirma do seu lado.`;
export const CTA_MANUTENCAO = "Abrir os chamados";
export const HREF_FILA = "/dashboard/solicitacoes";
/** PROPOSTA DE TEXTO: a lista vazia. */
export const SEM_CHAMADOS = "Nenhum chamado nas suas casas.";

const MAX_ASSUNTO = 60;
const curto = (s: string) => (s.length > MAX_ASSUNTO ? `${s.slice(0, MAX_ASSUNTO - 1)}…` : s);

export interface ChamadoDaLista {
  id: string;
  numero?: string;
  property: string;
  tenantName: string;
  description: string;
  priority: "baixa" | "media" | "urgente";
  status: string;
  openedAt: string;
  firstResponseAt?: string;
}

export function linhasManutencao(ordens: readonly ChamadoDaLista[], agora: Date) {
  return ordenarFilaDoProprietario(ordens).map((o) => {
    const e = estadoDoCartao(o, agora);
    return {
      id: o.id,
      titulo: [o.numero, o.property].filter(Boolean).join(" · "),
      detalhe: [curto(o.description.trim()), o.tenantName].filter(Boolean).join(" · "),
      estado: e.rotulo,
      tom: e.tom,
    };
  });
}
