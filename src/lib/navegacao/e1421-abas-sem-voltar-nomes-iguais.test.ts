/*
  E1421 (ordem 2397) — tela de aba é destino: sem o "← Voltar" (que levava ao /dashboard e lia como volta em
  círculo) e sem a seta do cabeçalho do app. O nome é um só: a aba (ou subaba), o cabeçalho do app e o título
  da página dizem a mesma coisa. Vale para todas as abas e subabas do morador e do proprietário.
  Roda: node --test src/lib/navegacao/e1421-abas-sem-voltar-nomes-iguais.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ABAS_MORADOR, ABAS_PROPRIETARIO } from "../../config/abas-painel.ts";
import { ehAbaRaizApp, tituloDaTelaApp } from "../nav-mobile.ts";
import { painelMostraVoltar } from "./voltar-painel.ts";
import { tituloDoLadoMorador } from "../contratos/area-dono.ts";

type Papel = "morador" | "proprietario";
const ABAS: Record<Papel, typeof ABAS_MORADOR> = { morador: ABAS_MORADOR, proprietario: ABAS_PROPRIETARIO };

/** Cada tela de aba do papel: o caminho (sem a busca) e o nome que ela mostra — o da subaba quando há subaba. */
function telasDoPapel(papel: Papel): { caminho: string; nome: string }[] {
  return ABAS[papel]
    .filter((aba) => aba.id !== "inicio") // o Início é a saudação do painel, não uma tela com título de aba
    .flatMap((aba) => (aba.subabas?.length ? aba.subabas : [aba]))
    .map((s) => ({ caminho: s.href.split("?")[0], nome: s.rotulo }));
}
function telasDeAba(): { caminho: string; nome: string; papel: Papel }[] {
  return (["morador", "proprietario"] as const).flatMap((papel) => telasDoPapel(papel).map((t) => ({ ...t, papel })));
}

test("E1421: nenhuma tela de aba mostra o '← Voltar' nem a seta do cabeçalho", () => {
  for (const { caminho } of telasDeAba()) {
    assert.equal(painelMostraVoltar(caminho), false, `voltar do painel em ${caminho}`);
    assert.equal(ehAbaRaizApp(caminho), true, `seta do cabeçalho em ${caminho}`);
  }
});

test("E1421: as telas de fluxo e de detalhe guardam o seu voltar", () => {
  assert.equal(painelMostraVoltar("/dashboard/pedidos/novo"), true);
  assert.equal(painelMostraVoltar("/dashboard/imoveis/x/desempenho"), true);
  assert.equal(ehAbaRaizApp("/dashboard/estadia/abc"), false);
  assert.equal(ehAbaRaizApp("/dashboard/visitas/abc"), false);
  assert.equal(ehAbaRaizApp("/dashboard/imoveis/novo"), false);
});

test("E1421: o cabeçalho do app diz o nome da aba do papel (Contrato para o morador, Contratos para o dono)", () => {
  // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026): a exceção da tela 7 (#4738) sai; o cabeçalho volta a
  // dizer o nome da aba em todas as telas de aba.
  for (const { caminho, nome, papel } of telasDeAba()) assert.equal(tituloDaTelaApp(caminho, ABAS[papel]), nome, `${papel} ${caminho}`);
  // ASSERÇÃO ALTERADA (E1488, decisão do coordenador de 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
  assert.equal(tituloDaTelaApp("/dashboard/imoveis", ABAS.proprietario), "Anúncios");
  assert.equal(tituloDaTelaApp("/dashboard/contratos", ABAS_MORADOR), "Contrato");
  assert.equal(tituloDaTelaApp("/dashboard/contratos", ABAS_PROPRIETARIO), "Contratos");
});

const PAGINAS = "src/app/(dashboard)/dashboard/";
/** O arquivo onde mora o título (PageTitle) de cada tela de aba. */
const ARQUIVO_DO_TITULO: Record<string, string> = {
  "/dashboard/favoritos": "favoritos/page.tsx",
  "/dashboard/buscas": "buscas/page.tsx",
  "/dashboard/pedidos": "pedidos/pedidos-client.tsx",
  "/dashboard/candidaturas": "candidaturas/page.tsx",
  "/dashboard/propostas": "propostas/page.tsx",
  "/dashboard/visitas": "visitas/page.tsx",
  "/dashboard/mensagens": "mensagens/messages-client.tsx",
  "/dashboard/locacoes": "locacoes/locacoes-client.tsx",
  "/dashboard/contratos": "contratos/page.tsx",
  "/dashboard/solicitacoes": "solicitacoes/page.tsx",
  "/dashboard/servicos": "servicos/page.tsx",
  "/dashboard/imoveis": "imoveis/imoveis-client.tsx",
  "/dashboard/leads": "leads/leads-client.tsx",
  "/dashboard/orcamentos": "orcamentos/orcamentos-client.tsx",
  "/dashboard/fechamento": "fechamento/closing-client.tsx",
  "/dashboard/pedidos-cidade": "pedidos-cidade/pedidos-dono-client.tsx",
  "/dashboard/ganhos": "ganhos/page.tsx",
  "/dashboard/garantias": "garantias/garantias-client.tsx",
  "/dashboard/recibos": "recibos/page.tsx",
};

function titulosDaPagina(arquivo: string): string[] {
  const fonte = readFileSync(arquivo, "utf8");
  return [...fonte.matchAll(/<PageTitle\s+title=(?:"([^"]*)"|\{([^}]*)\})/g)].map((m) => m[1] ?? m[2]);
}

/** Telas cujo título mora num arquivo por papel (o mesmo endereço, duas telas). */
const ARQUIVO_POR_PAPEL: Partial<Record<Papel, Record<string, string>>> = {
  proprietario: { "/dashboard/contratos": "contratos/contratos-client.tsx" },
};

/**
 * Contratos: a seção do morador diz "Contrato"; mas quem está no papel de dono e ainda não tem imóvel também vê essa
 * seção (E167) — aí o título é o da aba do dono ("Contratos"), o mesmo da subaba e do cabeçalho. Quem escolhe é o
 * ContratosPorModo, pelo papel em uso — o mesmo que escolhe o lado.
 */
const POR_MODO = PAGINAS + "contratos/contratos-por-modo.tsx";
function tituloDoMoradorEmContratos(): string[] {
  const fonte = readFileSync(POR_MODO, "utf8");
  return /data-testid="secao-contratos-inquilino">\s*<PageTitle title=\{tituloDoLadoMorador\(mode\)\}/.test(fonte) ? [tituloDoLadoMorador("tenant")] : [];
}

test("E1421: dono sem imóvel em /dashboard/contratos vê a lista do morador com o nome da aba do dono", () => {
  assert.equal(tituloDoLadoMorador("owner"), tituloDaTelaApp("/dashboard/contratos", ABAS_PROPRIETARIO));
  assert.equal(tituloDoLadoMorador("tenant"), tituloDaTelaApp("/dashboard/contratos", ABAS_MORADOR));
  // O título decide no mesmo sítio e pelo mesmo modo que o lado — nunca pelo modo do servidor só.
  assert.match(readFileSync(POR_MODO, "utf8"), /<PageTitle title=\{tituloDoLadoMorador\(mode\)\}/);
  assert.doesNotMatch(readFileSync(PAGINAS + "contratos/page.tsx", "utf8"), /<PageTitle/);
});

test("E1421: o título da página diz o nome da aba do papel", () => {
  for (const { caminho, nome, papel } of telasDeAba().filter((t) => t.caminho.startsWith("/dashboard/"))) {
    const arquivo = ARQUIVO_POR_PAPEL[papel]?.[caminho] ?? ARQUIVO_DO_TITULO[caminho];
    assert.ok(arquivo, `sem arquivo de título para ${caminho}`);
    // Contratos: a seção do morador mora no contratos-por-modo; a do dono no contratos-client.
    const titulos = caminho === "/dashboard/contratos" && papel === "morador" ? tituloDoMoradorEmContratos() : titulosDaPagina(PAGINAS + arquivo);
    assert.ok(titulos.length > 0, `sem PageTitle em ${arquivo}`);
    // Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026): a exceção da tela 7 (#4738) sai; o título da página
    // volta a ser o nome da aba em todas as telas de aba.
    for (const t of titulos) assert.equal(t, nome, `${papel} ${arquivo}`);
  }
});

test("E1421: no app, a tela de aba não repete o título (o cabeçalho já diz o nome)", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  assert.match(css, /html\[data-app\] main\[data-tela-aba\] h1\[data-titulo-pagina\] \{[^}]*clip: rect\(0, 0, 0, 0\)/);
  assert.match(readFileSync("src/components/dashboard/primitives.tsx", "utf8"), /<h1 [^>]*data-titulo-pagina>/);
  const casca = readFileSync("src/components/layout/dashboard-shell.tsx", "utf8");
  assert.match(casca, /data-tela-aba=\{TELAS_DE_ABA\.includes\(/);
  assert.match(casca, /<AppHeader direita=.* abas=\{abasTopo\} \/>/);
});
