/*
  E84 — Central de Ajuda (mockups ajuda-central-desktop/mobile, aprovados pelo Daniel em 25/10): os quatro cartões de
  tema do hub, cada um com a SUA página (/ajuda/<tema>) e as suas perguntas (lib/atendimento/faq.ts, fonte única das
  respostas) — nenhuma resposta nova aqui. Toda pergunta da FAQ mora em pelo menos um tema (o hub não lista perguntas). Os textos dos mockups que falam de check-in, reserva ou taxa de limpeza não entram (vocabulário
  aprovado). Puro.
*/
import { FAQ } from "../atendimento/faq.ts";
import type { NomeIlustracao } from "../ilustracoes/nomes.ts";

export type IdTema = "morador" | "proprietarios" | "contratos" | "seguranca";

export interface TemaAjuda {
  id: IdTema;
  titulo: string;
  resumo: string;
  /**
   * E1370 (decisão do Daniel, 09/12; mockup amostras-ilustracoes-viva.html): o desenho próprio da Viva do cartão do tema,
   * no lugar da foto do acervo (E84/E505). Um por tema, sem repetir.
   */
  ilustracao: NomeIlustracao;
  /** Perguntas do tema, na ordem em que aparecem. */
  perguntas: readonly string[];
}

export const TEMAS_AJUDA: readonly TemaAjuda[] = [
  {
    id: "morador",
    ilustracao: "busca",
    titulo: "Para quem procura moradia",
    resumo: "Pedido de moradia, prazos e o que você paga",
    perguntas: ["inquilino-paga", "prazo", "cancelar-pedido", "contato"],
  },
  {
    id: "proprietarios",
    ilustracao: "anunciar",
    titulo: "Para proprietários",
    // E1368 (resíduo, 09/12): sem "e parceiros" — no lançamento, a única parceria pública é a do avaliador, com o seu sítio.
    resumo: "Anunciar, taxa de serviço e publicação",
    perguntas: ["custo-anunciar", "anuncio-nao-publica", "contratar-fotografo", "limpeza-estadia", "como-virar-parceiro", "como-ser-avaliador"],
  },
  {
    id: "contratos",
    ilustracao: "contrato",
    titulo: "Contratos e pagamentos",
    resumo: "Caução, renovação e manutenção",
    perguntas: ["caucao", "renovar", "manutencao", "prazo"],
  },
  {
    id: "seguranca",
    ilustracao: "seguranca",
    titulo: "Segurança e conta",
    resumo: "Pagamento fora do contrato, conferir documento, código de acesso, senha, celular perdido e exclusão da conta",
    // E907: o artigo da exclusão da conta mora aqui. E887: e o de como conferir um documento.
    // Segurança F3b: Perdi o celular e Recuperar o acesso, junto do código e da senha.
    perguntas: ["golpe", "nunca-pede-acesso", "conferir-documento", "email-confirmacao", "senha", "perdi-celular", "recuperar-acesso", "contato", "excluir-conta"],
  },
] as const;

export function temaAjuda(id: string | null | undefined): TemaAjuda | null {
  return TEMAS_AJUDA.find((t) => t.id === id) ?? null;
}

/** Endereço da página própria do tema. */
export const hrefDoTema = (id: IdTema) => `/ajuda/${id}`;

/** Perguntas do tema (na ordem do tema); sem tema, todas. */
export function perguntasDoTema(id: string | null | undefined): string[] {
  const tema = temaAjuda(id);
  return tema ? [...tema.perguntas] : FAQ.map((p) => p.id);
}
