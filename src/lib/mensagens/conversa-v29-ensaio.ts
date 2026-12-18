/*
  §29, fatia 2 — os dados de ensaio das telas 7, 9 e 14 do mockup mensagens-sequencia-completa-celular-17-12 (a Marina,
  moradora, a conversar com o Paulo), para o protótipo do laboratório e a prova de fidelidade (t9731). As horas, as
  pílulas, o pino e os cartões saem das REGRAS (conversa-v29.ts) com um "agora" fixo: quinta, 17/12/2026, 15:00. PURO.
*/
import {
  avaliacaoDaEstadia,
  compositorDaConversa,
  horaDaBolhaV29,
  linhaDoDia,
  pilulaDaConversa,
  pinoDaEstadia,
  semRespostaDaPergunta,
  type ItemDoFio,
  type PinoV29,
} from "./conversa-v29.ts";
import { instanteBRT } from "../datas-brasilia.ts";

/** Um instante de Brasília (a regra E1165: nada de fuso escrito à mão). */
const em = (dia: string, hora: string): string => (instanteBRT(dia, hora) as Date).toISOString();


export const AGORA_DO_ENSAIO = new Date(em("2026-12-17", "15:00"));
const DONO = "Paulo Mendes";
const IMOVEL = "Casa 3 quartos · Tibery";

export interface EnsaioConversa {
  nome: string;
  contexto: string;
  pilula: string | null;
  pino: PinoV29 | null;
  itens: ItemDoFio[];
  compositor: { placeholder: string; desligado: boolean; nota: string | null };
}

const bolha = (id: string, lado: "minha" | "dele", texto: string, iso: string): ItemDoFio => ({ tipo: "bolha", id, lado, texto, hora: horaDaBolhaV29(iso, AGORA_DO_ENSAIO) });

/** Tela 7: a conversa da estadia em curso. */
function tela7(): EnsaioConversa {
  const p = pinoDaEstadia({ fim: "2027-04-10", codigo: "VN-2611-0087" });
  return {
    nome: DONO,
    contexto: IMOVEL,
    pilula: null,
    pino: { rotulo: p.rotulo, linha: p.linha, texto: p.texto, acao: { rotulo: p.acao, href: "#chamado" } },
    itens: [
      bolha("b1", "dele", "Marina, o rapaz da internet passa aí na quinta, entre as 9h e as 11h. Tudo bem?", em("2026-12-15", "15:40")),
      bolha("b2", "minha", "Tudo bem, Paulo. Fico em casa nesse horário.", em("2026-12-15", "16:02")),
      { tipo: "linha", id: "l1", texto: linhaDoDia(em("2026-12-16", "10:00"), "A Marina abriu um chamado: a torneira da cozinha", AGORA_DO_ENSAIO) },
      bolha("b3", "minha", "Abri o chamado da torneira por aqui. As fotos já estão lá.", em("2026-12-16", "18:30")),
    ],
    compositor: compositorDaConversa({ nome: DONO, encerrada: false }),
  };
}

/** Tela 9: a conversa encerrada, com a avaliação. */
function tela9(): EnsaioConversa {
  const a = avaliacaoDaEstadia(DONO);
  return {
    nome: DONO,
    contexto: IMOVEL,
    pilula: pilulaDaConversa({ estadiaTerminadaEm: "2026-04-10" }),
    pino: null,
    itens: [
      bolha("b1", "dele", "Foi um prazer, Marina. A casa ficou impecável.", em("2026-04-10", "11:20")),
      bolha("b2", "minha", "Obrigada por tudo, Paulo. Recomendo a casa de olhos fechados.", em("2026-04-10", "11:35")),
      { tipo: "linha", id: "l1", texto: "A estadia terminou e o acerto foi fechado sem descontos" },
      { tipo: "cartao", id: "c1", titulo: a.titulo, texto: a.texto, acao: { rotulo: a.acao, href: "#avaliar" } },
    ],
    compositor: compositorDaConversa({ nome: DONO, encerrada: true }),
  };
}

/** Tela 14: a pergunta sem resposta. */
function tela14(): EnsaioConversa {
  const s = semRespostaDaPergunta(DONO);
  return {
    nome: DONO,
    contexto: IMOVEL,
    pilula: pilulaDaConversa({ perguntaFechadaSemResposta: true }),
    pino: null,
    itens: [
      bolha("b1", "minha", "Bom dia, Paulo. A casa aceita um casal com um cachorro pequeno?", em("2026-12-14", "09:12")),
      { tipo: "linha", id: "l1", texto: s.linha },
      { tipo: "cartao", id: "c1", titulo: s.titulo, texto: s.texto, acao: { rotulo: s.acao, href: "#pedido" }, acaoSecundaria: { rotulo: s.acaoSecundaria, href: "#parecidas" } },
    ],
    compositor: compositorDaConversa({ nome: DONO, encerrada: false }),
  };
}

export const ENSAIO_CONVERSAS: Readonly<Record<"7" | "9" | "14", () => EnsaioConversa>> = { "7": tela7, "9": tela9, "14": tela14 };
