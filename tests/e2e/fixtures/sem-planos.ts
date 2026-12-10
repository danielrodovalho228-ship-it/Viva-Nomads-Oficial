/**
 * T12 (ORDEM-DUET-2215, cura aprovada pelo Gerente): a regra "sem planos nem mensalidade" do simulador, numa função só,
 * provada por tests/laboratorio/t12-sem-planos.test.ts.
 * - PROIBIDO: nomes de planos (Recomendado para você, Gratuito, Essencial, Profissional, Plano Gestor) e qualquer OFERTA com
 *   mensalidade — a palavra "mensalidade" como preço, valor ou condição, e plano/assinatura/pacote/taxa mensal.
 * - ACEITE: só a negação da frase aprovada do modelo normal, "Sem mensalidade." (frase inteira, com o ponto final), como em
 *   src/config/compare-precos.ts. "Sem mensalidade no primeiro mês", "com mensalidade de R$ X" e afins continuam a reprovar.
 * O E1361 fez o bloco dos canais (com a frase aprovada) aparecer ao carregar o simulador; antes a página abria vazia.
 */
export const NOMES_DE_PLANO = /Recomendado para você|Gratuito|Essencial|Profissional|Plano Gestor/i;
export const NEGACAO_APROVADA = /(^|[\s.])Sem mensalidade\.(?=\s|$)/g;
const OFERTA_MENSAL = /mensalidade|\b(plano|planos|assinatura|assinaturas|pacote|pacotes|taxa|tarifa|cobrança)\s+mensa(l|is)\b/i;

/** O trecho que viola a regra, ou null se o texto está limpo. */
export function violacaoDePlano(texto: string): string | null {
  const nome = NOMES_DE_PLANO.exec(texto);
  if (nome) return nome[0];
  const semNegacao = texto.replace(NEGACAO_APROVADA, "$1");
  const oferta = OFERTA_MENSAL.exec(semNegacao);
  if (!oferta) return null;
  const i = oferta.index;
  return semNegacao.slice(Math.max(0, i - 30), i + oferta[0].length + 30).trim();
}
