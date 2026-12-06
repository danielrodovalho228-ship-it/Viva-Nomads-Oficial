/**
 * Comparar imóveis lado a lado (ordem fdd61de0). Puro: sem banco, sem tela.
 * A seleção vive na URL (?comparar=id1,id2) para dar para compartilhar. Só campos públicos —
 * nunca coordenada exata nem dado pessoal. Campo sem dado = "—" (nunca inventar).
 */
import type { Property } from "../types.ts";
import { GARANTIDOR_DIGITAL_ATIVO } from "../guarantees.ts";
import { REGRA_CAUCAO } from "../caucao-regra.ts";
import { textoValorPet } from "../anuncio/pets-regras.ts";
import { calcularTotalMensal, ROTULO_TOTAL_MES } from "../precos.ts";
import { textoNotaDoImovel } from "../imovel/nota-do-imovel.ts";

export const MAX_COMPARAR = 3;
export const MIN_COMPARAR = 2;
export const SEM_DADO = "—";
/** E1345 (julgamento do Gerente, 05/12; texto aprovado): no "Valor pet", quem não aceita pets — o "—" ali não era "não informou". */
export const TEXTO_NAO_ACEITA_PETS = "Não aceita pets";
export const AVISO_LIMITE = `Você pode comparar até ${MAX_COMPARAR} imóveis. Tire um para escolher outro.`;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Anúncios de exemplo (src/lib/properties.ts) têm id "ube-001"… e entram na comparação como os reais.
const EXEMPLO = /^ube-\d{3}$/;

/** Lê ?comparar=id1,id2: só ids válidos, sem repetir, no máximo 3. */
export function idsDeComparar(valor: string | string[] | undefined | null): string[] {
  const bruto = Array.isArray(valor) ? valor.join(",") : valor ?? "";
  const ids: string[] = [];
  for (const parte of bruto.split(",")) {
    const id = parte.trim();
    if ((UUID.test(id) || EXEMPLO.test(id)) && !ids.includes(id)) ids.push(id);
    if (ids.length === MAX_COMPARAR) break;
  }
  return ids;
}

/** Marca/desmarca um imóvel. No 4º, não muda e devolve o aviso amigável. */
export function alternarSelecao(atual: readonly string[], id: string): { ids: string[]; aviso: string | null } {
  if (atual.includes(id)) return { ids: atual.filter((x) => x !== id), aviso: null };
  if (atual.length >= MAX_COMPARAR) return { ids: [...atual], aviso: AVISO_LIMITE };
  return { ids: [...atual, id], aviso: null };
}

/**
 * Endereço do comparativo (com a seleção na URL). E532: `buscaAtual` é o ?… da busca (filtros e ordenação) — vai em
 * `volta`, para "Voltar à busca" devolver a busca como estava (não /buscar limpo).
 */
export function hrefComparar(ids: readonly string[], buscaAtual?: string | null): string {
  const base = `/comparar?comparar=${ids.slice(0, MAX_COMPARAR).join(",")}`;
  const volta = consultaDaBusca(buscaAtual);
  return volta ? `${base}&volta=${encodeURIComponent(volta)}` : base;
}

/** E532: a consulta da busca, limpa (sem "?", sem a seleção do comparar), relida pelo URLSearchParams; "" se vazia/longa. */
export function consultaDaBusca(bruto: string | string[] | null | undefined): string {
  const texto = (Array.isArray(bruto) ? bruto[0] : bruto ?? "").replace(/^\?/, "");
  if (!texto || texto.length > 2000) return "";
  const p = new URLSearchParams(texto);
  p.delete("comparar");
  p.delete("volta");
  return p.toString();
}

/** E532: "Voltar à busca" — a busca com os filtros e a ordenação de antes (só /buscar, nunca outro caminho). */
export function hrefVoltarBusca(volta: string | string[] | null | undefined): string {
  const q = consultaDaBusca(volta);
  return q ? `/buscar?${q}` : "/buscar";
}

const brl = (v: number) => `R$ ${v.toLocaleString("pt-BR", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
const num = (v: number | undefined | null) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? String(v) : SEM_DADO);

export interface LinhaComparar {
  chave: string;
  rotulo: string;
  valores: string[];
}

/** Monta as linhas da tabela, na ordem dos imóveis recebidos (um valor por imóvel). */
/**
 * E1344 (L-067; a regra do E1317): as garantias da linha "Caução". A caução é a regra de todos, dita com REGRA_CAUCAO;
 * o seguro-fiança só entra com a bandeira do garantidor ligada E aceito pelo dono. Chaves aposentadas não aparecem.
 * PROPOSTA DE TEXTO: "Caução: …" e o separador " · Seguro-fiança".
 */
export function garantiasDoComparar(aceitas: readonly string[] | null | undefined, fiancaAtiva: boolean): string {
  const caucao = `Caução: ${REGRA_CAUCAO}`;
  return fiancaAtiva && (aceitas ?? []).includes("seguro_fianca") ? `${caucao} · Seguro-fiança` : caucao;
}

export function montarTabela(imoveis: readonly Property[], opts: { fiancaAtiva: boolean } = { fiancaAtiva: GARANTIDOR_DIGITAL_ATIVO }): LinhaComparar[] {
  const por = (chave: string, rotulo: string, f: (p: Property) => string): LinhaComparar => ({
    chave,
    rotulo,
    valores: imoveis.map(f),
  });
  return [
    // E521: a MESMA base da busca, do mapa e do anúncio — o total por mês com as contas (calcularTotalMensal). Antes a
    // primeira linha era só o aluguel ("Valor mensal R$ 2.000" contra "R$ 2.430" na busca), sem aviso.
    por("total", ROTULO_TOTAL_MES, (p) => (p.monthlyPrice > 0 ? brl(calcularTotalMensal(p).total) : SEM_DADO)),
    por("mensal", "Aluguel (só o valor mensal)", (p) => (p.monthlyPrice > 0 ? brl(p.monthlyPrice) : SEM_DADO)),
    por("quartos", "Quartos", (p) => num(p.bedrooms)),
    por("banheiros", "Banheiros", (p) => num(p.bathrooms)),
    por("area", "Área (m²)", (p) => num(p.areaM2)),
    por("condominio", "Condomínio", (p) => (p.condoFee && p.condoFee > 0 ? `${brl(p.condoFee)}/mês` : SEM_DADO)),
    por("limpeza", "Limpeza de entrada", (p) => (p.prepFee > 0 ? brl(p.prepFee) : SEM_DADO)),
    por("caucao", "Caução", (p) => {
      const r = p.petsRegras?.reforcoCaucao ?? 0;
      if (r > 0) return `Reforço de ${brl(r)} por causa do pet`;
      return garantiasDoComparar(p.garantiasAceitas, opts.fiancaAtiva);
    }),
    por("pet", "Aceita pets", (p) => (p.petsAllowed === undefined ? SEM_DADO : p.petsAllowed ? "Sim" : "Não")),
    por("valorPet", "Valor pet", (p) =>
      p.petsAllowed === false ? TEXTO_NAO_ACEITA_PETS : p.petsAllowed ? textoValorPet(p.petsRegras) ?? SEM_DADO : SEM_DADO,
    ),
    // E1345: a mesma fonte e o mesmo formato da página do imóvel ("4,7 · 11 avaliações do imóvel"; sem avaliações,
    // "Novo na plataforma") — antes os exemplos apareciam com "—" e o formato era outro ("4,5 (8)").
    por("avaliacao", "Avaliação", (p) => textoNotaDoImovel(p)),
  ];
}
