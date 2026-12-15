import { readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

/**
 * Telas logadas (src/app/(dashboard)/**\/page.tsx) que o t183 percorre a 390 e 1280 px.
 * Lista ESTÁTICA de propósito (a ordem e as subtelas ficam visíveis no código), com uma guarda:
 * `telasForaDaLista()` compara com o disco e acusa tela nova esquecida ou tela da lista que não existe mais.
 * Roda no `npm test` (tests/laboratorio/telas-logadas.test.ts) e no próprio t183.
 */
export const TELAS_PAINEL = [
  "/dashboard",
  "/dashboard/agenda",
  "/dashboard/anunciar", // menu tela 14
  "/dashboard/assinatura",
  "/dashboard/avaliacoes",
  "/dashboard/buscas",
  "/dashboard/candidaturas",
  "/dashboard/carteira",
  "/dashboard/comparar",
  "/dashboard/ganhos",
  "/dashboard/conta",
  "/dashboard/configuracoes", // E1427 produção: tela 17 do menu
  "/dashboard/fale-com-a-viva", // E1427 produção: tela 15 do menu
  "/dashboard/avalie-o-aplicativo", // E1427 produção: tela 16 do menu
  "/dashboard/sair", // E1427 produção: tela 18 do menu (a confirmação; abrir não sai)
  "/dashboard/conta/seguranca",
  "/dashboard/conta/taxas-e-pagamentos", // menu, tela 10
  "/dashboard/conta/documentos-e-verificacao", // menu, tela 12
  "/dashboard/conta/dados-fiscais", // menu, tela 13
  "/dashboard/conta/excluir",
  "/dashboard/conta/apagar", // E1349
  "/dashboard/conta/avaliacoes",
  "/dashboard/contratos",
  "/dashboard/favoritos",
  "/dashboard/fechamento",
  "/dashboard/ferramentas",
  "/dashboard/garantias",
  "/dashboard/imoveis",
  "/dashboard/imoveis/editar", // E1425: a escolha da casa em "Editar anúncio"
  "/dashboard/imoveis/novo",
  "/dashboard/indicacoes",
  "/dashboard/leads",
  "/dashboard/locacoes",
  "/dashboard/mensagens",
  "/dashboard/notificacoes",
  "/dashboard/orcamentos",
  "/dashboard/orcamentos/nova",
  "/dashboard/pedidos",
  "/dashboard/pedidos/novo",
  "/dashboard/pedidos-cidade",
  "/dashboard/propostas",
  "/dashboard/recibos",
  "/dashboard/respostas-rapidas",
  "/dashboard/reembolsos",
  "/dashboard/roi-imovel",
  "/dashboard/simulador",
  "/dashboard/mobilia",
  "/dashboard/comparar-casas",
  "/dashboard/ferramentas/agenda-e-calendario",
  "/dashboard/ferramentas/contratos-e-blocos",
  "/dashboard/ferramentas/desempenho-do-anuncio",
  "/dashboard/ferramentas/fechamento",
  "/dashboard/ferramentas/ganhos",
  "/dashboard/ferramentas/garantia-locaticia",
  "/dashboard/ferramentas/importar-calendario",
  "/dashboard/ferramentas/mensagens-programadas",
  "/dashboard/ferramentas/orcamentos",
  "/dashboard/ferramentas/preco-justo",
  "/dashboard/ferramentas/recibos-e-documentos",
  "/dashboard/ferramentas/respostas-rapidas",
  "/dashboard/ferramentas/resumo-do-mes",
  "/dashboard/ferramentas/seguro-incendio",
  "/dashboard/ferramentas/solicitacoes-de-manutencao",
  "/dashboard/ferramentas/verificacao-de-identidade",
  "/dashboard/tributacao",
  "/dashboard/servicos",
  "/dashboard/servicos/avaliacao",
  "/dashboard/parceiro",
  "/dashboard/parceiro/avaliacao",
  "/dashboard/solicitacoes",
  "/dashboard/verificacao",
  "/dashboard/verificacoes", // menu, tela 5
  "/dashboard/viabilidade",
  "/dashboard/visitas",
  "/qualificar",
] as const;

/** Só o admin abre (os outros papéis seriam só redirecionados). */
export const TELAS_ADMIN = [
  "/admin",
  "/admin/agentes",
  "/admin/atendimento",
  "/admin/avaliacoes",
  "/admin/documentos",
  "/admin/emails-teste",
  "/admin/financeiro",
  "/admin/fotografos",
  "/admin/fotos-perfil",
  "/admin/marketing",
  "/admin/moderacao/ofensas",
  "/admin/parceiros",
  "/admin/parceiros/pedidos",
  "/admin/servicos",
  "/admin/ajuda-publicacao",
  "/admin/cidades",
  "/admin/destinos",
  "/admin/avaliadores",
  "/admin/conforto",
  "/admin/pendencias",
  "/admin/retencao",
  "/admin/sistema",
  "/admin/dados-de-teste",
  "/admin/pedidos",
  "/admin/socios",
  "/admin/usuarios",
  "/admin/imoveis",
  "/admin/contratos",
  "/admin/contratos/encerramentos",
  "/admin/solicitacoes",
  "/admin/candidaturas",
  "/admin/eventos",
  "/admin/funil",
  "/admin/qualidade",
  "/admin/registo",
] as const;

/**
 * Rotas com parâmetro: ou ficam de fora (precisam de um registro que a persona pode não ter) ou entram com os
 * valores conhecidos (subtelas da Conta no app, `conta/[secao]/page.tsx`).
 */
export const ROTAS_COM_PARAMETRO: Record<string, readonly string[]> = {
  "/admin/atendimento/[id]": [],
  "/admin/contratos/[id]": [],
  "/admin/parceiros/pedidos/[id]": [],
  "/dashboard/contratos/[id]": [],
  "/dashboard/contratos/[id]/ficha": [],
  "/dashboard/leads/[id]": [],
  "/dashboard/visitas/[id]": [],
  "/dashboard/estadia/[contratoId]": [],
  "/dashboard/estadia/[contratoId]/alteracao": [],
  "/dashboard/estadia/[contratoId]/conferencia/[tipo]": [],
  "/dashboard/estadia/[contratoId]/conferencia/[tipo]/roteiro": [],
  "/dashboard/estadia/[contratoId]/confirmada": [],
  "/dashboard/estadia/[contratoId]/pagar": [],
  "/dashboard/estadia/[contratoId]/encerrar": [],
  "/dashboard/estadia/[contratoId]/ocupantes": [],
  "/dashboard/estadia/[contratoId]/mensagens": [],
  "/dashboard/estadia/[contratoId]/convidado": [],
  "/dashboard/estadia/[contratoId]/contrato": [],
  "/dashboard/estadia/[contratoId]/chamados": [],
  "/dashboard/estadia/[contratoId]/chamados/novo": [],
  "/dashboard/imoveis/[id]/cartao": [],
  "/dashboard/imoveis/[id]/parceiros": [],
  "/dashboard/imoveis/[id]/conforto": [],
  "/dashboard/avaliacao-imovel/[id]": [],
  "/dashboard/parceiro/avaliacao/[pedido]": [],
  "/dashboard/imoveis/[id]/nivel": [],
  "/dashboard/imoveis/[id]/desempenho": [],
  "/dashboard/imoveis/[id]/editar": [],
  "/dashboard/imoveis/[id]/publicar": [],
  "/dashboard/locacoes/[id]": [],
  "/dashboard/propostas/[id]": [],
  "/dashboard/servicos/pedidos/[id]": [],
  "/dashboard/conta/[secao]": ["/dashboard/conta/perfil", "/dashboard/conta/notificacoes", "/dashboard/conta/ajuda"],
};

/**
 * Telas que NENHUMA persona da varredura abre (404 de propósito para quem não tem a marca): ficam fora do t183 e têm
 * spec próprio. /dashboard/qa/emails só abre para conta de teste com qa_leitor (QA-CAIXA-B, t470); /admin/premissas só
 * para o admin observador da QA (E591, t604) — o admin comum vai ao /simulacao.
 */
export const TELAS_RESTRITAS: readonly string[] = ["/dashboard/qa/emails", "/admin/premissas"];

/** Telas que cada persona visita (o admin também abre o painel comum). */
export function telasDaPersona(persona: "inquilino" | "proprietario" | "admin"): string[] {
  const comParametro = Object.values(ROTAS_COM_PARAMETRO).flat();
  const comuns = [...TELAS_PAINEL, ...comParametro];
  return persona === "admin" ? [...comuns, ...TELAS_ADMIN] : comuns;
}

function varrer(dir: string, acc: string[] = []): string[] {
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) varrer(p, acc);
    else if (nome === "page.tsx") acc.push(p);
  }
  return acc;
}

/** Rotas do grupo (dashboard) como aparecem na URL (mesma conversão do scripts/lab/gerar-cobertura.mjs). */
export function telasDoDisco(raiz = process.cwd()): string[] {
  const app = join(raiz, "src", "app");
  return varrer(join(app, "(dashboard)"))
    .map((p) => "/" + relative(app, p).split(sep).join("/").replace(/\/?page\.tsx$/, ""))
    .map((r) => r.replace(/\/\([^)]+\)/g, "").replace(/^\(dashboard\)/, "") || "/")
    .sort();
}

/** `faltando`: tela no disco que não está na lista; `sobrando`: tela da lista que não existe mais no disco. */
export function telasForaDaLista(raiz = process.cwd()): { faltando: string[]; sobrando: string[] } {
  const disco = telasDoDisco(raiz);
  const conhecidas = new Set<string>([...TELAS_PAINEL, ...TELAS_ADMIN, ...Object.keys(ROTAS_COM_PARAMETRO), ...TELAS_RESTRITAS]);
  const noDisco = new Set(disco);
  return {
    faltando: disco.filter((r) => !conhecidas.has(r)),
    sobrando: [...conhecidas].filter((r) => !noDisco.has(r)),
  };
}
