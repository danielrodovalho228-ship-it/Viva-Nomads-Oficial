/*
  E1471 F6+, tela 18 na forma do mockup (veredito DEFEITO da Pista 4 à F6, 7717579466: "a tela 18 tem os passos"). O
  painel "A sua verificação" do mockup é um ESTADO: um título ("Identidade confirmada") e linhas rótulo → valor
  ("Válida até 11/2027"), não passos numerados com selos. PURO. Lê os passos (passos.ts, E1472 (8)), que leem o estado
  único da identidade: os valores e a ação são os mesmos, só a forma muda. "Confirmada em" e "Checagens regulares" do
  mockup não entram: a casa não guarda nenhum dos dois (dúvida 5 do #4753).
*/
import { passosDaVerificacao, type AcaoDoPasso } from "./passos.ts";
import type { EstadoIdentidade } from "./estado.ts";

export type TomDoEstado = "ok" | "pendente" | "sem_leitura";
export interface EstadoDaVerificacao {
  titulo: string;
  tom: TomDoEstado;
  linhas: { rotulo: string; valor: string }[];
  acao: AcaoDoPasso | null;
}

const TITULO: Record<EstadoIdentidade["estado"], string> = {
  confirmada: "Identidade confirmada",
  vencida: "Identidade vencida",
  simulavel: "Ainda não verificada",
  conferida_equipe: "Documento conferido pela equipe da Viva",
  em_breve: "Ainda não verificada",
  indisponivel: "Não conseguimos ler a sua verificação agora",
};
const ROTULO_DA_LINHA = { documento: "Documento com foto", "prova-de-vida": "Prova de vida", validade: "Validade" } as const;

export function estadoDaVerificacao(id: Pick<EstadoIdentidade, "estado" | "validoAte" | "vencidaEm" | "acao"> | null): EstadoDaVerificacao {
  const passos = passosDaVerificacao(id);
  const chave = id?.estado ?? "indisponivel";
  return {
    titulo: TITULO[chave],
    tom: !id || chave === "indisponivel" ? "sem_leitura" : passos.every((p) => p.estado === "feito") ? "ok" : "pendente",
    linhas: passos.map((p) => ({ rotulo: ROTULO_DA_LINHA[p.id], valor: p.detalhe })),
    acao: passos.find((p) => p.acao)?.acao ?? null,
  };
}
