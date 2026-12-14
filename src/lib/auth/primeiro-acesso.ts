/*
  E1486, peça 1 (ordem do Gerente, 14/12/2026; mockup mockups-onboarding-primeiro-acesso.html, versão 2): o primeiro
  acesso em dois cartões, um toque. Só duas intenções (morar e ter imóvel); tocar no cartão já avança, sem "Continuar".
  O avaliador fica num link discreto em baixo. Quem entrou a meio de uma ação não vê a tela: volta direto à ação. PURO.
*/
import { HREF_COMECAR_CADASTRO } from "../anuncio/entrada-anunciar.ts";
import { primeiroNome } from "../display-name.ts";
import type { Intencao } from "./entrada.ts";

/** Os textos do mockup aprovado, tal como estão. */
export const TEXTOS_PRIMEIRO_ACESSO = {
  selo: "Primeiro acesso",
  saudacaoSemNome: "Olá.",
  promessa: "Moradia mobiliada de 1 a 6 meses, com contrato.",
  pergunta: "O que você quer fazer na Viva?",
  boasVindas: "Bem-vindo à Viva.",
  boasVindasTexto: "Moradia mobiliada de 1 a 6 meses, com contrato. Para quem procura casa e para quem tem uma para alugar.",
  mudarDepois: "Pode mudar quando quiser, em Conta.",
  agoraNao: "Agora não",
  avaliadorPergunta: "É avaliador de imóveis?",
  avaliadorLink: "Candidate-se.",
} as const;

export type CartaoPrimeiroAcesso = "morar" | "anunciar";

/** Os dois cartões, nesta ordem. Sem cartão de serviços. */
export const CARTOES_PRIMEIRO_ACESSO: readonly { chave: CartaoPrimeiroAcesso; titulo: string; confianca: string; acao: string }[] = [
  { chave: "morar", titulo: "Quero morar", confianca: "Taxa da Viva para você: R$ 0. Contrato digital e caução com regra fixa.", acao: "Ir para a busca" },
  { chave: "anunciar", titulo: "Tenho um imóvel", confianca: "Cadastro grátis. Você só paga a taxa quando aluga.", acao: "Anunciar o meu imóvel" },
];

/** O link do avaliador (a página pública de candidatura). */
export const HREF_CANDIDATURA_AVALIADOR = "/parceiros/avaliadores";

/** O destino padrão da entrada: sem ação pendente, a conta nova chega com ele. */
export const DESTINO_SEM_ACAO = "/dashboard";

/**
 * Quem entrou a meio de uma ação (Pedir para morar, Guardar, Anunciar…) traz o destino dela: não vê a tela e volta direto
 * à ação. Só o destino padrão (sem ação) mostra os cartões.
 */
export function saltaPrimeiroAcesso(destino: string): boolean {
  return destino !== DESTINO_SEM_ACAO;
}

/** A busca na cidade que a Viva atende: com uma só cidade liberada, já filtrada nela; com várias (ou nenhuma), a busca. */
export function hrefBuscaAtendida(cidades: readonly { cidade: string; liberada: boolean }[] | null): string {
  const liberadas = (cidades ?? []).filter((c) => c.liberada);
  return liberadas.length === 1 ? `/buscar?cidade=${encodeURIComponent(liberadas[0].cidade)}` : "/buscar";
}

/**
 * Para onde vai cada toque, e o que se grava: "Quero morar" → a busca, modo morador; "Tenho um imóvel" → o cadastro na
 * etapa 1 (Tipo), modo proprietário; "Agora não" (null) → a busca, sem intenção.
 */
export function destinoDoPrimeiroAcesso(
  cartao: CartaoPrimeiroAcesso | null,
  hrefBusca: string,
): { intencao: Intencao[]; destino: string; modo: "owner" | "tenant" | null } {
  if (cartao === "anunciar") return { intencao: ["anunciar"], destino: HREF_COMECAR_CADASTRO, modo: "owner" };
  if (cartao === "morar") return { intencao: ["morar"], destino: hrefBusca, modo: "tenant" };
  return { intencao: [], destino: hrefBusca, modo: null };
}

/** "Olá, Daniel." com o primeiro nome do login; sem nome, "Olá.". */
export function saudacaoPrimeiroAcesso(nomeCompleto: string | null | undefined): string {
  const n = primeiroNome(nomeCompleto);
  return n ? `Olá, ${n}.` : TEXTOS_PRIMEIRO_ACESSO.saudacaoSemNome;
}
