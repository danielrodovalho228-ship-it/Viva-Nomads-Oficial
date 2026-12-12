import type { Metadata } from "next";

/*
  E1472 (1): "Solicitações de manutenção" tem a página e a URL próprias, dentro de Ferramentas. Mostra a mesma tela de
  /dashboard/solicitacoes (uma fonte só para o conteúdo), mas com o cabeçalho das ferramentas: o Voltar para Todas as
  ferramentas, o nome do cartão como título e o topo estável (lidos da fonte pelo caminho, na casca e no PageTitle).
*/
export { default } from "../../solicitacoes/page";

export const metadata: Metadata = { title: "Solicitações de manutenção", robots: { index: false, follow: false } };
