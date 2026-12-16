/*
  E1371 — o papel do topo e o menu da Conta (avatar) da casca do painel, numa rotina só e pura. A casca (DashboardShell) chama
  esta função; a trava e1371-parceiro-na-conta.test.ts corre a mesma.
*/
import { itensDaConta, type ItemConta } from "../../config/abas-painel.ts";
import { papelDaBarra, type PapelBarra } from "../nav-mobile.ts";

export function contaDaCasca(p: {
  admin: boolean;
  modo: "owner" | "tenant";
  parceiroAprovado: boolean;
  preferenciaParceiro?: boolean;
  pathname: string;
  temImovel: boolean;
}): { papelTopo: PapelBarra | null; itensConta: ItemConta[] } {
  const papel = papelDaBarra({ admin: p.admin, modo: p.modo, parceiroAprovado: p.parceiroAprovado, preferenciaParceiro: p.preferenciaParceiro, pathname: p.pathname });
  // MENUS-5: no /admin a casca não tem papel no topo (a barra é a do admin).
  const papelTopo = p.pathname.startsWith("/admin") ? null : papel;
  // E1371: o caminho para o painel do parceiro não depende do papel que a página pede — só da parceria aprovada.
  const itensConta = itensDaConta(papelTopo, { temImovel: p.temImovel, admin: p.admin, pathname: p.pathname, parceiro: p.parceiroAprovado });
  return { papelTopo, itensConta };
}
