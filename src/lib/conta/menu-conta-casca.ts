/*
  E1371 — o papel do topo e o menu da Conta (avatar) da casca do painel, numa rotina só e pura. A casca (DashboardShell) chama
  esta função; a trava e1371-parceiro-na-conta.test.ts corre a mesma.
*/
import { itensDaConta, papelDasAbasDaConta, type ItemConta } from "../../config/abas-painel.ts";
import { papelDaBarra, type PapelBarra } from "../nav-mobile.ts";

export function contaDaCasca(p: {
  admin: boolean;
  modo: "owner" | "tenant";
  parceiroAprovado: boolean;
  preferenciaParceiro?: boolean;
  pathname: string;
  temImovel: boolean;
  /** E1495: a conta é de proprietário para as abas (antes de os números chegarem, a casca dá o papel de cadastro). */
  proprietario?: boolean;
}): { papelTopo: PapelBarra | null; itensConta: ItemConta[] } {
  // MENUS-5: no /admin a casca não tem papel no topo (a barra é a do admin).
  const noAdmin = p.pathname.startsWith("/admin");
  // E1495: as abas do topo (e as subabas) são as da CONTA — não mudam com o modo nem com a página aberta.
  const papelTopo = noAdmin
    ? null
    : papelDasAbasDaConta({ admin: p.admin, pathname: p.pathname, proprietario: p.proprietario ?? p.temImovel, parceiroAprovado: p.parceiroAprovado, preferenciaParceiro: p.preferenciaParceiro });
  // O menu da Conta segue o modo (é a página Conta que o mostra, não o painel): o modo decide o Início que abre.
  const papelDoModo = noAdmin ? null : papelDaBarra({ admin: p.admin, modo: p.modo, parceiroAprovado: p.parceiroAprovado, preferenciaParceiro: p.preferenciaParceiro, pathname: p.pathname });
  // E1371: o caminho para o painel do parceiro não depende do papel que a página pede — só da parceria aprovada.
  const itensConta = itensDaConta(papelDoModo, { temImovel: p.temImovel, admin: p.admin, pathname: p.pathname, parceiro: p.parceiroAprovado });
  return { papelTopo, itensConta };
}
