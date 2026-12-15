import { ABAS_PROPRIETARIO } from "../../config/abas-painel.ts";
import { DIAS_PARA_NOVA_TAXA_APOS_QUEDA, brlTaxa, faixaPorExtenso, pctTexto, type TaxaAplicada } from "../cobranca/regra.ts";
import { numeroPublicoContrato } from "../contrato-ref.ts";
import { GRUPOS_DO_MENU } from "../../config/menu-por-papel.ts";
import { itemDaSecao } from "./secoes.ts";

/*
  Menu, tela 10 (mockup menu-destinos-celular.html, aprovado pelo Daniel): Conta › Taxas e pagamentos. Regras puras e
  textos; a leitura mora em lib/data/taxas-e-pagamentos.ts.

  O que o mockup pede e o que é verdade hoje:
  - "O teu plano": não há plano pago (prompt 078). A tela diz que anunciar é grátis e mostra a taxa de hoje pela regra
    única (taxaDoDonoAgora: a mesma leitura que congela a taxa no aceite), com a origem dita como é (faixa, combinada
    com a Viva ou a de antes por 30 dias depois de uma queda). Por isso o nome é "Taxas e pagamentos" e não "Assinaturas".
  - "Cartão para as taxas · Visa final 7523": não há cartão guardado. A taxa é paga por Pix, numa cobrança por contrato
    (payments/asaas.ts, billingType PIX). A linha diz isso, sem um cartão inventado.
  - "Recebimentos": a chave Pix da Conta › Pagamentos (só Pix; não há conta bancária ligada).
  - "Última taxa": a taxa gravada no contrato mais recente do dono, com o número público (VN-CT-…).
*/

// Cura da casca da Conta (SEQ): o nome e o endereço vêm de secoes.ts, a fonte única (o título da tela e o item do menu).
export const HREF_TAXAS_E_PAGAMENTOS = itemDaSecao("taxas-e-pagamentos").href;
export const TITULO_TAXAS_E_PAGAMENTOS = itemDaSecao("taxas-e-pagamentos").rotulo;
export const SUBTITULO_TAXAS_E_PAGAMENTOS = "A taxa da Viva, como ela é paga e para onde vai o que você recebe.";
// Cura CD-2 da Pista 4: um parágrafo só, como o mockup ("sobre o aluguel do período" resume BASE_DA_TAXA).
export const INTRO_PLANO = "Anunciar é grátis. A Viva cobra a taxa de serviço do proprietário uma vez por contrato e uma vez por renovação, sobre o aluguel do período, só com contrato fechado.";
export const PAGAMENTO_DA_TAXA = {
  titulo: "Pagamento da taxa",
  detalhe: "por Pix, numa cobrança a cada contrato ou renovação; o cartão ainda não está disponível",
} as const;
export const SEM_TAXA_AINDA = "Nenhuma taxa ainda: a taxa só é cobrada com contrato fechado.";
/** O caminho do menu de hoje: a folha "Recibos e documentos" mora no grupo Contratos e dinheiro (E1487). */
export const NOTA_RECIBOS = `Os recibos de aluguel e os documentos ficam em ${GRUPOS_DO_MENU.dinheiro} › Recibos e documentos.`;
export const ROTULO_EXTRATO = "Ver o extrato";
export const MSG_TAXA_FALHA = "Não foi possível ler a sua taxa agora. Tente de novo em instantes.";
export const MSG_ULTIMA_FALHA = "Não foi possível ler as taxas dos seus contratos agora.";
export const HREF_RECEBIMENTOS = "/dashboard/conta/pagamentos";

const subDoProprietario = (id: string): string | null =>
  ABAS_PROPRIETARIO.find((a) => a.id === "contratos")?.subabas?.find((s) => s.id === id)?.href ?? null;
/** Recibos e documentos (a mesma folha das Ferramentas do proprietário). */
export const HREF_RECIBOS = subDoProprietario("recibos");
/** O extrato: os Ganhos, com o dinheiro de cada contrato e a taxa dele. Sem a aba (GANHOS_DISPONIVEL), sem botão. */
export const HREF_EXTRATO = subDoProprietario("ganhos");

export type TomLinhaTaxas = "ok" | "atencao" | "neutro";

export interface FaixaHoje {
  taxa: string;
  linha: string;
}

export function faixaDeHoje(t: (Pick<TaxaAplicada, "taxa" | "origem" | "faixaNoFechamento"> & { imoveisAtivos: number }) | null): FaixaHoje | null {
  if (!t) return null;
  const taxa = pctTexto(t.taxa);
  if (t.origem === "admin") return { taxa, linha: "taxa combinada com a Viva" };
  const quantos = t.imoveisAtivos > 0 ? `você tem ${t.imoveisAtivos}` : "você ainda não tem imóvel ativo";
  if (t.origem === "faixa_com_queda_recente")
    return { taxa, linha: `a taxa de antes vale por mais ${DIAS_PARA_NOVA_TAXA_APOS_QUEDA} dias depois que a carteira diminuiu; ${quantos}` };
  return { taxa, linha: `faixa de ${faixaPorExtenso(t.faixaNoFechamento)} imóveis ativos; ${quantos}` };
}

export interface LinhaRecebimentos {
  detalhe: string;
  estado: string;
  tom: TomLinhaTaxas;
  href: string;
}

export function linhaDosRecebimentos(pix: { rotuloTipo: string; mascarada: string } | null | "falha"): LinhaRecebimentos {
  if (pix === "falha") return { detalhe: "a chave Pix em que você recebe", estado: "Não foi possível ler agora", tom: "neutro", href: HREF_RECEBIMENTOS };
  if (!pix)
    return { detalhe: "nenhuma chave Pix: é nela que o morador paga o aluguel direto a você", estado: "Falta cadastrar", tom: "atencao", href: HREF_RECEBIMENTOS };
  return { detalhe: `Chave Pix ${pix.rotuloTipo}: ${pix.mascarada}`, estado: "Cadastrada", tom: "ok", href: HREF_RECEBIMENTOS };
}

export interface UltimaTaxa {
  contrato: string;
  valor: string;
}

export function ultimaTaxa(contratos: readonly { id: string; criadoEm: string; comissaoValor: number }[]): UltimaTaxa | null {
  const u = contratos
    .filter((c) => Number.isFinite(c.comissaoValor) && c.comissaoValor > 0)
    .sort((a, b) => b.criadoEm.localeCompare(a.criadoEm))[0];
  return u ? { contrato: numeroPublicoContrato(u.id), valor: brlTaxa(u.comissaoValor) } : null;
}
