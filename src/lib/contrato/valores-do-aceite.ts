/*
  ORDEM-2403, adendo (classe B: dinheiro, contrato, defesa do consumidor; decisão do coordenador de 11/12/2026) — os
  valores fixam-se na ACEITAÇÃO, não na primeira assinatura. Puro: sem banco, sem tela.
   - Com proposta: valem os da VERSÃO ACEITE (proposta_versoes: o aluguel já vai para o contrato pelo fecho; aqui o
     condomínio, as contas e as limpezas). A versão aceite não muda depois do aceite.
   - Sem proposta (a candidatura aceite direto): no aceite guarda-se uma cópia do anúncio (valores_do_aceite, 0390).
   - A 1.ª assinatura congela ESSES valores (pets_regras_congeladas.outrosCustosMes / limpezaEstadia), não os do anúncio
     do dia. Editar o anúncio depois do aceite não mexe nas aceites; para mudar um valor aceite, uma proposta nova.
*/
import { MAX_TEXTO_LIMPEZA, MAX_VALOR_LIMPEZA, normalizarLimpezaEstadia, type LimpezaEstadia } from "../anuncio/limpeza-estadia.ts";

/** O aviso do editor do anúncio quando há propostas aceites por assinar (texto do coordenador, 11/12/2026). */
export const TEXTO_AVISO_ACEITES = "Esta mudança vale para novos pedidos. As propostas já aceitas mantêm os valores combinados.";

/** Limpezas por mês que uma proposta pode trazer (validarTermos: no máximo 8). */
export const MAX_LIMPEZAS_PROPOSTA = 8;

/** Os extras que a 1.ª assinatura congela: condomínio + contas fixas (uma soma, como no resumo) e o pacote de limpeza. */
export interface ExtrasDoAceite {
  outrosCustosMes: number;
  limpezaEstadia: LimpezaEstadia | null;
}

const r2 = (v: number) => Math.round(v * 100) / 100;
/** Reais não negativos (lixo, negativo ou acima de um milhão = 0). */
const reais = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 && n <= 1_000_000 ? r2(n) : 0;
};

/** Os extras da versão aceite da proposta: condomínio + consumo; o pacote = limpezas por mês × valor de cada uma. */
export function valoresDaVersao(v: { condominio?: unknown; consumo?: unknown; limpezas_mes?: unknown; valor_limpeza?: unknown }): ExtrasDoAceite {
  const porMes = Math.round(Number(v.limpezas_mes));
  const temLimpeza = Number.isFinite(porMes) && porMes >= 1 && porMes <= MAX_LIMPEZAS_PROPOSTA;
  return {
    outrosCustosMes: r2(reais(v.condominio) + reais(v.consumo)),
    // A proposta não traz o texto "o que inclui": a limpeza aceite é a quantidade e o valor.
    limpezaEstadia: temLimpeza ? { porMes, inclui: "", valorMes: r2(porMes * reais(v.valor_limpeza)) } : null,
  };
}

/** A linha da cópia do anúncio no aceite da candidatura (null = anúncio sem valor mensal: não há o que guardar). */
export function copiaDoAnuncio(p: { monthly_price?: unknown; condo_fee?: unknown; utilities_mode?: unknown; utilities_estimate?: unknown; limpeza_estadia?: unknown }): {
  aluguel_mensal: number;
  condominio: number;
  contas_fixas: number;
  limpeza_estadia: LimpezaEstadia | null;
} | null {
  const aluguel = reais(p.monthly_price);
  if (aluguel <= 0) return null;
  return {
    aluguel_mensal: aluguel,
    condominio: reais(p.condo_fee),
    // Contas medidas (por consumo) não entram: só as fixas, como no resumo (lerOutrosCustosVivos).
    contas_fixas: p.utilities_mode === "fixed" ? reais(p.utilities_estimate) : 0,
    limpeza_estadia: normalizarLimpezaEstadia(p.limpeza_estadia),
  };
}

/** A cópia lida de valores_do_aceite: o aluguel e os extras. */
export function valoresDaCopia(l: { aluguel_mensal?: unknown; condominio?: unknown; contas_fixas?: unknown; limpeza_estadia?: unknown }): ExtrasDoAceite & { aluguelMensal: number } {
  return {
    aluguelMensal: reais(l.aluguel_mensal),
    outrosCustosMes: r2(reais(l.condominio) + reais(l.contas_fixas)),
    limpezaEstadia: normalizarLimpezaDoContrato(l.limpeza_estadia),
  };
}

/**
 * O pacote de limpeza de um CONTRATO (congelado ou do aceite): como o do anúncio, mas com 1 a 8 limpezas por mês — a
 * proposta pode combinar 3, 5, 6, 7 ou 8 (o anúncio só oferece 1, 2 ou 4). Qualquer outra coisa = null.
 */
export function normalizarLimpezaDoContrato(raw: unknown): LimpezaEstadia | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const porMes = Number(r.porMes);
  if (!Number.isInteger(porMes) || porMes < 1 || porMes > MAX_LIMPEZAS_PROPOSTA) return null;
  // As quantidades do anúncio seguem pela regra de sempre (o mesmo texto e o mesmo valor de antes).
  if (porMes === 1 || porMes === 2 || porMes === 4) return normalizarLimpezaEstadia(raw);
  const texto = typeof r.inclui === "string" ? r.inclui.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim() : "";
  if (texto.length > MAX_TEXTO_LIMPEZA) return null;
  const valor = r.valorMes == null || r.valorMes === "" ? 0 : Number(r.valorMes);
  if (!Number.isFinite(valor) || valor < 0 || valor > MAX_VALOR_LIMPEZA) return null;
  return { porMes, inclui: texto, valorMes: r2(valor) };
}

/** Os campos de valor do editor do anúncio (o que entra no total do mês). */
export interface ValoresDoEditor {
  monthlyPrice: string;
  condoFee: string;
  limpeza: unknown;
}

const valorDaLimpeza = (l: unknown) => {
  const n = normalizarLimpezaEstadia(l);
  return n ? `${n.porMes}:${n.valorMes}` : "";
};

/** O editor avisa quando um VALOR muda (aluguel, condomínio ou o pacote de limpeza) e há aceites por assinar. */
export function avisoDosAceites(aceitesPorAssinar: number, antes: ValoresDoEditor, agora: ValoresDoEditor): boolean {
  if (!(aceitesPorAssinar > 0)) return false;
  return (
    reais(antes.monthlyPrice) !== reais(agora.monthlyPrice) ||
    reais(antes.condoFee) !== reais(agora.condoFee) ||
    valorDaLimpeza(antes.limpeza) !== valorDaLimpeza(agora.limpeza)
  );
}
