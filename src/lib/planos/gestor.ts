/**
 * Conta de ADMINISTRADORA (profiles.account_type = 'gestor') e a linha da taxa na Conta. Puro e client-safe.
 *
 * Prompt 078 (decisão do Daniel, 16/11/2026): o Plano Gestor de 4% deixou de ser oferta pública. O TIPO de conta fica —
 * identifica a administradora (por exemplo no filtro "gestor profissional" da busca) e é marcado pelo admin, com
 * auditoria —, mas não dá mais taxa nenhuma: vale a escada de lib/cobranca/regra.ts como para todos. Condição especial é
 * só a taxa fixada pelo admin, com motivo e validade. Saíram daqui gestorElegivel, faltamParaGestor, motivoGestor e
 * textoElegibilidadeGestor.
 */
import { DIAS_PARA_NOVA_TAXA_APOS_QUEDA, pctTexto } from "../cobranca/regra.ts";
import { FRASE_ESCADA_TAXAS } from "../../config/textos-regulados.ts";
import { textoParaOApp } from "./app-sem-planos.ts";
/** A linha das carteiras, também por aqui (telas que não leem @/config/planos, como /modelodenegocio — a mesma porta que o texto do Gestor usava). */
export { TEXTO_CARTEIRAS } from "../../config/planos.ts";

export type AccountType = "individual" | "gestor";

/**
 * A linha de Conta › Plano (proprietário): a taxa de serviço que vale hoje para a conta, a escada e a linha das
 * carteiras (FRASE_ESCADA_TAXAS, fonte única). `origem: "admin"` = taxa combinada com a Viva (fixada pelo admin).
 */
export function textoTaxaNaConta(t: { taxa: number; origem: "admin" | "faixa" | "faixa_com_queda_recente"; imoveisAtivos: number }): string {
  const quantos = t.imoveisAtivos === 1 ? "1 imóvel ativo" : `${t.imoveisAtivos} imóveis ativos`;
  const hoje =
    t.origem === "admin"
      ? `Sua taxa de serviço hoje é de ${pctTexto(t.taxa)}, combinada com a Viva.`
      : t.origem === "faixa_com_queda_recente"
        ? // A carteira caiu de faixa há menos de 30 dias: a taxa de antes ainda vale (sem isto, "8% (2 imóveis ativos)" ao lado da escada pareceria erro).
          `Sua taxa de serviço hoje é de ${pctTexto(t.taxa)}: depois que a sua carteira diminuiu (${quantos}), a taxa anterior vale por mais ${DIAS_PARA_NOVA_TAXA_APOS_QUEDA} dias.`
        : `Sua taxa de serviço hoje é de ${pctTexto(t.taxa)}${t.imoveisAtivos > 0 ? ` (${quantos})` : ""}.`;
  return `${hoje} ${FRASE_ESCADA_TAXAS}`;
}

/**
 * E1340 (decisão do Daniel, 04/12/2026; regra 3.1.1 da Apple): o texto de Conta › Plano pelo modo. No site, o de sempre
 * (a taxa de hoje, a escada e a linha das carteiras). No aplicativo, sem a linha das carteiras ("fale com a Viva"): o
 * app não mostra oferta nem caminho para contratar fora dele. A taxa e a escada ficam — são a comissão do contrato.
 */
export function textoDoPlanoNaConta(
  t: { taxa: number; origem: "admin" | "faixa" | "faixa_com_queda_recente"; imoveisAtivos: number } | null,
  app: boolean,
): string {
  const site = t ? textoTaxaNaConta(t) : FRASE_ESCADA_TAXAS;
  // ORDEM-DUET-1966: o mesmo filtro de todas as superfícies do app (lib/planos/app-sem-planos).
  return app ? textoParaOApp(site) : site;
}

/** E224 — como o admin vê o tipo da conta (os valores são os que definirAccountType aceita). */
export const ROTULO_TIPO_CONTA: Readonly<Record<AccountType, string>> = { individual: "individual", gestor: "administradora" };

/** Motivo da troca de tipo: obrigatório, com pelo menos 5 caracteres de texto. */
export const MOTIVO_TIPO_MIN = 5;
export function motivoTipoValido(m: string | null | undefined): boolean {
  return (m ?? "").trim().length >= MOTIVO_TIPO_MIN;
}
