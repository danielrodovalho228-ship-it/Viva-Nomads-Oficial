/**
 * PAPEL-B — as ÁREAS exclusivas de cada papel (rotas do painel). Abrir uma delas troca o papel ativo para o da área e
 * grava (o selo e o menu sempre batem com a página). O que não está aqui é página comum (Visão geral, mensagens,
 * conta, ajuda, verificação…) e não muda o papel. A casca (DashboardShell, Pista A) tem cópias destas listas no guarda de
 * rota; o teste papel-ativo.test.ts confere que continuam iguais.
 */
/**
 * §44, cura da troca silenciosa: as ferramentas partilhadas (Todas as ferramentas, Simulador, Análise da carteira e os
 * endereços antigos que redirecionam para elas) saíram desta lista. Moram no grupo comum do menu ("Mensagens e
 * Ferramentas"); abri-las no modo Morador mudava o modo para Proprietário sem toque nem aviso. A lista delas:
 * FERRAMENTAS_PARTILHADAS (lib/papel/modo-da-entrada.ts); o teste e44-troca-silenciosa.test.ts confere que nenhuma volta.
 */
export const AREA_PROPRIETARIO = [
  "/qualificar",
  "/dashboard/imoveis",
  "/dashboard/ganhos",
  "/dashboard/leads",
  "/dashboard/orcamentos",
  "/dashboard/fechamento",
  "/dashboard/reembolsos",
  "/dashboard/assinatura",
  "/dashboard/pedidos-cidade",
  "/dashboard/garantias",
] as const;

/** E701: "Meus pedidos" e "Candidaturas" são só do morador (o menu do dono nem as lista): a URL decide, nunca o modo guardado. */
export const AREA_MORADOR = ["/dashboard/favoritos", "/dashboard/comparar", "/dashboard/buscas", "/dashboard/locacoes", "/dashboard/pedidos", "/dashboard/candidaturas"] as const;

/** Só vale como área de parceiro com a parceria aprovada (antes disso, é a página do convite). */
export const AREA_PARCEIRO = ["/dashboard/parceiro"] as const;
