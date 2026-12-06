/*
  E1247, passo 1 (ORDEM-DUET 1233, decisão do coordenador) — os avisos do site das rotinas que viajam com o evento do
  contrato (caução, parcela mensal, pré-aceite de 72 h). Uma tabela só:
   - o título é o ASSUNTO do e-mail do mesmo evento, lido da mesma constante (ASSUNTOS);
   - o botão leva ao lugar da ação daquele evento, nunca "Assinar o contrato";
   - crítico só quando pede uma ação da pessoa com prazo em até 24 h ou já vencido; o resto é normal.
  O passo 2 (eventos próprios, ref_id, resolução pela ação) é a condição para ligar cada chave.
  E1247 passo 2, PR 1 (ESPEC-E1247-PASSO-2; ORDEM-DUET 1331): a parcela tem os seus eventos (EVENTO_DA_ROTINA); o
  botão e a prioridade continuam a sair desta tabela, lidos pelo EVENTO. As rotinas ainda sem evento próprio (caução e
  pré-aceite: PRs 2 e 3) e os avisos antigos continuam a ler-se pelo título.
  Puro.
*/
import { ASSUNTOS } from "./assuntos.ts";
import type { NotificationEvent } from "./eventos-email.ts";

export type RotinaDoContrato =
  | "caucaoLiberacaoIntegral"
  | "caucaoDevolucaoAtraso"
  | "lembreteParcelaAluguel"
  | "pagamentoRegistradoMorador"
  | "preAceitacaoLembrete"
  | "preAceitacaoExpirou"
  | "preAceitacaoPerdeuVez"
  | "preAceitacaoEncerrada";

export interface AvisoDaRotina {
  titulo: string;
  prioridade: "critico" | "normal";
  botao: string;
}

const VER_CAUCAO = "Ver a caução";
const REGISTRAR_DEVOLUCAO = "Registrar a devolução";
const VER_PAGAMENTOS = "Ver os pagamentos";
const VER_PROPOSTA = "Ver a proposta";
const RESPONDER_PROPOSTA = "Responder à proposta";
const RESPONDER_CANDIDATURA = "Responder à candidatura";

/** O aviso de cada rotina, para cada papel. */
export function avisoDaRotina(chave: RotinaDoContrato, papel: "proprietario" | "inquilino"): AvisoDaRotina {
  const titulo = ASSUNTOS[chave];
  switch (chave) {
    // O prazo da caução aproxima-se (a devolução é devida, com o teto dos 30 dias): normal.
    case "caucaoLiberacaoIntegral":
      return { titulo, prioridade: "normal", botao: VER_CAUCAO };
    // O prazo da caução venceu: crítico para o dono, com o botão da ação (E1247 passo 2, PR 3 — ORDEM-DUET 1316, ponto C).
    // Só o dono o recebe; para o morador seria só informação.
    case "caucaoDevolucaoAtraso":
      return papel === "proprietario" ? { titulo, prioridade: "critico", botao: REGISTRAR_DEVOLUCAO } : { titulo, prioridade: "normal", botao: VER_CAUCAO };
    // O lembrete da próxima parcela, e o pagamento registrado pelo morador (confirmar, sem prazo de 24 h): normal.
    case "lembreteParcelaAluguel":
    case "pagamentoRegistradoMorador":
      return { titulo, prioridade: "normal", botao: VER_PAGAMENTOS };
    // Faltam ≤ 24 h para o morador concluir: crítico para ele; para o dono só informa.
    case "preAceitacaoLembrete":
      return papel === "inquilino" ? { titulo, prioridade: "critico", botao: RESPONDER_PROPOSTA } : { titulo, prioridade: "normal", botao: VER_PROPOSTA };
    // E1247 passo 2, PR 2 (ORDEM-DUET 1345, decisão 1): a janela terminou e a candidatura voltou ao dono — crítico para
    // ELE, que decide no prazo dele (1 dia útil); para o morador só informa.
    case "preAceitacaoExpirou":
      return papel === "proprietario" ? { titulo, prioridade: "critico", botao: RESPONDER_CANDIDATURA } : { titulo, prioridade: "normal", botao: VER_PROPOSTA };
    // A vez passou, a candidatura encerrou: só informa.
    case "preAceitacaoPerdeuVez":
    case "preAceitacaoEncerrada":
      return { titulo, prioridade: "normal", botao: VER_PROPOSTA };
  }
}

const ROTINAS: RotinaDoContrato[] = ["caucaoLiberacaoIntegral", "caucaoDevolucaoAtraso", "lembreteParcelaAluguel", "pagamentoRegistradoMorador", "preAceitacaoLembrete", "preAceitacaoExpirou", "preAceitacaoPerdeuVez", "preAceitacaoEncerrada"];

/** E1247 passo 2: o evento próprio de cada rotina (a parcela, no PR 1; o pré-aceite, no PR 2; a caução, no PR 3). */
export const EVENTO_DA_ROTINA = {
  // E1247 passo 2, PR 3: a caução (os dois avisos da rotina dos prazos).
  caucaoLiberacaoIntegral: "caucao_devolucao_devida",
  caucaoDevolucaoAtraso: "caucao_devolucao_atrasada",
  lembreteParcelaAluguel: "parcela_lembrete",
  pagamentoRegistradoMorador: "parcela_registrada",
  preAceitacaoLembrete: "pre_aceite_prazo",
  preAceitacaoExpirou: "pre_aceite_expirou",
  preAceitacaoPerdeuVez: "pre_aceite_perdeu_vez",
  preAceitacaoEncerrada: "pre_aceite_encerrado",
} as const satisfies Partial<Record<RotinaDoContrato, NotificationEvent>>;

/** As rotinas com evento próprio. */
export type RotinaComEvento = keyof typeof EVENTO_DA_ROTINA;

/** A rotina de um evento próprio (ou null). */
export function rotinaDoEvento(evento: string | null | undefined): RotinaDoContrato | null {
  return (Object.keys(EVENTO_DA_ROTINA) as RotinaComEvento[]).find((k) => EVENTO_DA_ROTINA[k] === evento) ?? null;
}

/** O botão da faixa pelo EVENTO próprio da rotina (o do papel que vê o crítico, como botaoDaRotina). */
export function botaoDoEvento(evento: string | null | undefined): string | null {
  const k = rotinaDoEvento(evento);
  return k ? botaoDaChave(k) : null;
}

const botaoDaChave = (k: RotinaDoContrato) => (avisoDaRotina(k, "inquilino").prioridade === "critico" ? avisoDaRotina(k, "inquilino").botao : avisoDaRotina(k, "proprietario").botao);

/**
 * O aviso já gravado é de uma destas rotinas? Pelo título (o assunto da constante; o nome do imóvel pode vir depois).
 * O botão da faixa é o do papel que vê o crítico: só o morador recebe o lembrete do pré-aceite como crítico.
 */
export function rotinaDoTitulo(titulo: string | null | undefined): RotinaDoContrato | null {
  const t = String(titulo ?? "");
  return ROTINAS.find((k) => t === ASSUNTOS[k] || t.startsWith(`${ASSUNTOS[k]} ·`)) ?? null;
}

/** O botão da faixa para um aviso de rotina (o do crítico: caução vencida, ou o lembrete do pré-aceite ao morador). */
export function botaoDaRotina(titulo: string | null | undefined): string | null {
  const k = rotinaDoTitulo(titulo);
  return k ? botaoDaChave(k) : null;
}
