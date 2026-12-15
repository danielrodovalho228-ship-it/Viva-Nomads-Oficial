import { ABAS_MORADOR, ABAS_PROPRIETARIO } from "../../config/abas-painel.ts";
import { voltarDaFerramenta } from "../../config/ferramentas-dono.ts";

/*
  E720 — "← Voltar" em TODAS as telas internas do painel. Puro (node --test).
  O painel (casca do /dashboard) mostra o mesmo "← Voltar" no topo de toda tela interna, exceto onde já existe um
  voltar próprio (as telas da Conta, as filhas de estadia/contrato/visita e as de fluxo) e na página inicial.
*/
export const ROTULO_VOLTAR_PAINEL = "Voltar";
export const DESTINO_VOLTAR_PAINEL = "/dashboard";

/** Telas que já trazem o próprio voltar (CascaConta, VoltarLista, fluxo do fechamento, verificação). */
const PREFIXOS_COM_VOLTAR_PROPRIO = ["/dashboard/conta", "/dashboard/notificacoes", "/dashboard/verificacao", "/dashboard/fechamento"];
/** Listas cujas telas de detalhe (um nível abaixo) trazem o "← lista" próprio (E176). */
const LISTAS_COM_DETALHE_PROPRIO = ["/dashboard/estadia", "/dashboard/visitas", "/dashboard/contratos", "/dashboard/leads"];
/** Telas de fluxo ou edição com o "Voltar" próprio no rodapé ou no topo. */
/** E1391 (D13): começou nas abas do pedido de moradia — a fileira de subabas fica logo acima e já é a navegação. */
/** E1421 (ordem 2397): a regra vale para TODA tela de aba ou subaba — é destino, não passo de fluxo; o voltar ao
    /dashboard lia como volta em círculo. Sai da fonte única das abas (config/abas-painel.ts). */
export const TELAS_DE_ABA: readonly string[] = [
  ...new Set(
    [...ABAS_MORADOR, ...ABAS_PROPRIETARIO]
      .flatMap((a) => [a, ...(a.subabas ?? [])])
      .map((i) => i.href.split(/[?#]/)[0])
      .filter((h) => h.startsWith("/dashboard/")),
  ),
];
const TELAS_COM_VOLTAR_PROPRIO = [/^\/dashboard\/imoveis\/novo$/, /^\/dashboard\/imoveis\/[^/]+\/editar$/, /^\/dashboard\/parceiro\/avaliacao\/[^/]+$/, /^\/dashboard\/avaliacoes$/];

export function painelMostraVoltar(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (!p.startsWith("/dashboard/")) return false; // inclui "/dashboard" (início) e "/admin"
  if (p === "/dashboard/conta") return true; // o menu da Conta (celular) não tinha voltar
  if (p === "/dashboard/qa" || p.startsWith("/dashboard/qa/")) return false; // páginas internas de teste
  // E1472 (2): toda página de ferramenta (e o índice) tem o Voltar, para a página que anuncia (não o histórico).
  if (voltarDaFerramenta(p)) return true;
  if (PREFIXOS_COM_VOLTAR_PROPRIO.some((x) => p === x || p.startsWith(x + "/"))) return false;
  if (LISTAS_COM_DETALHE_PROPRIO.some((x) => p.startsWith(x + "/"))) return false;
  if (TELAS_COM_VOLTAR_PROPRIO.some((r) => r.test(p))) return false;
  if (TELAS_DE_ABA.includes(p)) return false;
  return true;
}

/** MU-10 (E1427, decisão do Gerente, 14/12): nas telas do fim do menu (15 a 18) e na escolha da casa do Editar anúncio
    (6), o "← Voltar" leva a letra e a cor do mockup aprovado (13,5 px, #0A5C63); o peso fica o 600 da casa. */
// Menu, tela 5 (As minhas verificações): o mesmo mockup, o mesmo "← Voltar".
export const TELAS_DO_FIM_COM_VOLTAR: readonly string[] = ["/dashboard/fale-com-a-viva", "/dashboard/avalie-o-aplicativo", "/dashboard/configuracoes", "/dashboard/sair", "/dashboard/imoveis/editar", "/dashboard/verificacoes"];

export function voltarDoFim(pathname: string): boolean {
  return TELAS_DO_FIM_COM_VOLTAR.includes(pathname.replace(/\/+$/, "") || "/");
}
