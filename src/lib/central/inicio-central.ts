/*
  Central da equipe, fatia 1a (mockup central-equipe-sequencia-completa, tela 1 "Início da Central"): "O dia, de relance".
  Puro, para testar com node --test. As contas de teste e as da equipe nunca entram no número (cerca 3): aparecem à parte.
  As entradas levam às telas que já existem; "Pessoas da equipe e permissões" (fatia 3) e "Investigações e rasto"
  (fatia 4) entram com as suas fatias.
*/
import { diaBRT } from "../datas-brasilia.ts";
import { esperaHa } from "./revisao-anuncio.ts";

export const TEXTO_DIA = "As filas e os alertas, por urgência.";

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** "Sexta, 11 de dezembro", no calendário de Brasília. */
export function diaDeHoje(agora: Date): string {
  // O dia pelo fuso de verdade (diaBRT), nunca a subtracção fixa de −3 h (E1165).
  const [ano, mes, dia] = (diaBRT(agora) ?? "1970-01-01").split("-").map(Number);
  const d = new Date(Date.UTC(ano, mes - 1, dia));
  return `${DIAS[d.getUTCDay()]}, ${dia} de ${MESES[mes - 1]}`;
}

export type ChaveResumo = "revisao" | "documentos" | "fale" | "contestacoes";
export const RESUMO_DO_DIA: readonly ChaveResumo[] = ["revisao", "documentos", "fale", "contestacoes"];

const ROTULOS_RESUMO: Record<ChaveResumo, [string, string]> = {
  revisao: ["anúncio por rever", "anúncios por rever"],
  documentos: ["documento por rever", "documentos por rever"],
  fale: ["mensagem do Fale com a Viva", "mensagens do Fale com a Viva"],
  contestacoes: ["contestação à espera", "contestações à espera"],
};

export function rotuloDoResumo(chave: ChaveResumo, n: number): string {
  const [um, varios] = ROTULOS_RESUMO[chave];
  return n === 1 ? um : varios;
}

export type ChaveEntrada = ChaveResumo | "contas" | "credenciamento" | "dinheiro" | "numeros" | "equipe" | "registo" | "rasto" | "saude";

export interface EntradaCentral {
  chave: ChaveEntrada;
  rotulo: string;
  /** A linha de baixo; null = a espera da fila (a revisão de anúncios). */
  sub: string | null;
  href: string;
}

export const ENTRADAS_CENTRAL: readonly EntradaCentral[] = [
  { chave: "revisao", rotulo: "Revisão de anúncios", sub: null, href: "/admin/revisao-anuncios" },
  { chave: "documentos", rotulo: "Documentos", sub: "Matrículas e documentos de anúncio", href: "/admin/documentos" },
  { chave: "fale", rotulo: "Fale com a Viva", sub: "Atendimento a moradores e proprietários, por assunto", href: "/admin/atendimento/assuntos" },
  { chave: "contestacoes", rotulo: "Contestações", sub: "Divergências por decidir", href: "/admin/pendencias?filtro=conforto_contestacoes" },
  { chave: "contas", rotulo: "Contas e pessoas", sub: "Procurar e ver o estado de uma conta", href: "/admin/usuarios" },
  { chave: "credenciamento", rotulo: "Credenciamento", sub: "Avaliadores que se candidataram", href: "/admin/avaliadores#credenciamento" },
  { chave: "dinheiro", rotulo: "Dinheiro e documentos", sub: "Cauções, pagamentos e recibos por emitir", href: "/admin/dinheiro" },
  { chave: "numeros", rotulo: "Os números da Viva", sub: "Funil, tempos, volume e dinheiro", href: "/admin/funil" },
  { chave: "equipe", rotulo: "Pessoas da equipe e permissões", sub: "Quem entra na Central e o que pode fazer", href: "/admin/equipe" },
  { chave: "registo", rotulo: "Registo de acções", sub: "Quem fez o quê, e quando", href: "/admin/registo" },
  { chave: "rasto", rotulo: "Investigações e rasto", sub: "O caso inteiro de um contrato, por ordem", href: "/admin/rasto" },
  { chave: "saude", rotulo: "Saúde e alertas", sub: "Cópias, sonda de saúde e erros", href: "/admin/sistema" },
];

/** "O mais antigo espera há 4 horas"; sem nada à espera, "Nada à espera". */
export function esperaDaFila(maisAntigoEm: string | null, agora: Date): string {
  return maisAntigoEm ? `O mais antigo espera ${esperaHa(maisAntigoEm, agora)}` : "Nada à espera";
}

/** O que ficou fora do número (contas de teste e da equipe), dito à parte. */
export function notaForaDoNumero(fora: number): string | null {
  return fora > 0 ? `+ ${fora} de teste ou da equipe, fora do número` : null;
}

/** Os alertas abertos da Central (0403): ficam no Início até alguém os fechar com a resolução escrita (fatia 4a). */
export function textoDoAlerta(n: number): string | null {
  if (n <= 0) return null;
  return n === 1 ? "há 1 alerta por fechar." : `há ${n} alertas por fechar.`;
}
