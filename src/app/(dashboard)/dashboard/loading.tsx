"use client";

import { usePathname } from "next/navigation";
import { SkeletonLista } from "@/components/ui/skeleton";
import { CascaConta } from "@/components/account/casca-conta";
import { secaoDaRota } from "@/lib/conta/secoes";
import { InicioTopo, InicioPorta, MarcadorSecaoInicio, InicioFixo } from "./visao-geral-client";

/**
 * Carregando qualquer tela do painel: esqueleto, não tela branca.
 * E797 (opção b): no Início, nunca o esqueleto de página inteira — o 1º quadro é a CASCA do Início (topo, o marcador do
 * bloco de dados e as partes fixas), na carga e na navegação até ele.
 */
export default function Loading() {
  if (usePathname() === "/dashboard") {
    return (
      <div data-testid="inicio-secoes">
        <InicioTopo />
        <InicioPorta />
        <MarcadorSecaoInicio />
        <InicioFixo />
      </div>
    );
  }
  return <CarregandoForaDoInicio />;
}

/**
 * E972 (ORDEM-DUET-2163): na Conta, a regra do Início — com a sessão lida no servidor (PAINEL_SESSAO_SERVIDOR=piloto), o
 * 1º quadro era o esqueleto, a tela toda, enquanto o Perfil espera o perfil e a prévia no servidor. Agora é a CASCA da
 * seção (menu da Conta e título); o conteúdo chega pronto, sem cinza no meio. /dashboard/conta (o menu) não pinta nada.
 */
function CarregandoForaDoInicio() {
  const caminho = usePathname() ?? "";
  if (caminho.startsWith("/dashboard/conta")) {
    if (caminho === "/dashboard/conta") return null;
    const secao = secaoDaRota(caminho);
    if (secao) return <CascaConta ativo={secao} topoDireita={secao === "perfil"} provisoria>{null}</CascaConta>;
  }
  return <SkeletonLista />;
}
