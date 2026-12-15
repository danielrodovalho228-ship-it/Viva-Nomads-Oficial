/**
 * E1489 (emenda do Daniel ao E1488; precisões do coordenador, 14/12): nenhuma página fica com dois controlos de busca.
 * Onde a página já tem a sua busca, a caixa de busca da faixa do topo (e o ícone, entre 1024 e 1279 px) NÃO aparece.
 *
 * A fonte única é a DECLARAÇÃO: cada componente com um campo de busca próprio rende `<BuscaPropria />`
 * (src/lib/busca-propria.ts) e a faixa lê só isso (useHaBuscaPropria). A faixa não decide pelo endereço.
 *
 * Esta lista é o inventário escrito (feito por leitura do código, 14/12) e é travada por teste
 * (e1489-busca-propria.test.ts): cada componente daqui declara a busca, e todo o ficheiro de src com um campo de busca
 * (type="search" / role="search") está aqui ou em FORA_DA_REGRA, com o motivo.
 */
export type ComponenteComBusca = { arquivo: string; rotas: readonly string[]; controle: string };

export const COMPONENTES_COM_BUSCA_PROPRIA: readonly ComponenteComBusca[] = [
  { arquivo: "src/components/home/busca-principal.tsx", rotas: ["/"], controle: "o campo do herói \"Para onde você vai?\"" },
  { arquivo: "src/components/busca/barra-pilulas.tsx", rotas: ["/buscar"], controle: "a barra própria da /buscar (cidade, datas e orçamento)" },
  { arquivo: "src/components/ajuda/central-ajuda.tsx", rotas: ["/ajuda/[tema]"], controle: "\"Buscar nas perguntas frequentes\" da Central de ajuda" },
  // E1489-1 (decisão do Gerente, 14/12): o hub da Central de ajuda declara busca própria — as perguntas frequentes e a
  // sua busca são da Central (vivem nas páginas de tema); a caixa da faixa não aparece no hub.
  { arquivo: "src/app/(public)/ajuda/page.tsx", rotas: ["/ajuda"], controle: "a Central de ajuda (hub), cuja busca das perguntas frequentes está em cada tema" },
  { arquivo: "src/components/vistoria/vitrine-avaliadores.tsx", rotas: ["/avaliadores/[numero]"], controle: "a busca de avaliadores por cidade" },
  { arquivo: "src/components/layout/busca-nao-encontrada.tsx", rotas: ["página 404", "/avaliadores/[numero] não encontrado"], controle: "a busca da 404 (cidade ou bairro)" },
  { arquivo: "src/components/avaliacoes/recebidas-lista.tsx", rotas: ["/dashboard/avaliacoes"], controle: "\"Buscar avaliações\"" },
  { arquivo: "src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx", rotas: ["/dashboard/imoveis"], controle: "\"Buscar por nome, bairro ou cidade\"" },
];

/** Ficheiros com um campo de busca que não entram na regra, com o motivo. */
export const FORA_DA_REGRA: readonly { arquivo: string; motivo: string }[] = [
  { arquivo: "src/app/(dashboard)/admin/imoveis/page.tsx", motivo: "a Central (/admin) não tem a faixa do menu único" },
  { arquivo: "src/app/(dashboard)/admin/usuarios/page.tsx", motivo: "a Central (/admin) não tem a faixa do menu único" },
  { arquivo: "src/app/(dashboard)/admin/pedidos/admin-pedidos-client.tsx", motivo: "a Central (/admin) não tem a faixa do menu único" },
  { arquivo: "src/app/(dashboard)/admin/contratos/page.tsx", motivo: "a Central (/admin) não tem a faixa do menu único" },
];
