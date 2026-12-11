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

/** Cada tela de aba: o caminho (sem a busca) e o nome que ela mostra — o da subaba quando há subaba. */
function telasDeAba(): { caminho: string; nome: string }[] {
  const telas = new Map<string, string>();
  for (const aba of [...ABAS_MORADOR, ...ABAS_PROPRIETARIO]) {
    if (aba.id === "inicio") continue; // o Início é a saudação do painel, não uma tela com título de aba
    const itens = aba.subabas?.length ? aba.subabas : [aba];
    for (const s of itens) telas.set(s.href.split("?")[0], s.rotulo);
  }
  return [...telas].map(([caminho, nome]) => ({ caminho, nome }));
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

test("E1421: o cabeçalho do app diz o nome da aba", () => {
  for (const { caminho, nome } of telasDeAba()) assert.equal(tituloDaTelaApp(caminho), nome, caminho);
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

test("E1421: o título da página diz o nome da aba (em todos os papéis)", () => {
  // O proprietário também abre /dashboard/contratos: o título dele mora no contratos-client.
  const extras: [string, string][] = [["contratos/contratos-client.tsx", "Contratos"]];
  const casos: [string, string][] = telasDeAba()
    .filter((t) => t.caminho.startsWith("/dashboard/"))
    .map((t) => {
      assert.ok(ARQUIVO_DO_TITULO[t.caminho], `sem arquivo de título para ${t.caminho}`);
      return [ARQUIVO_DO_TITULO[t.caminho], t.nome];
    });
  for (const [arquivo, nome] of [...casos, ...extras]) {
    const titulos = titulosDaPagina(PAGINAS + arquivo);
    assert.ok(titulos.length > 0, `sem PageTitle em ${arquivo}`);
    for (const t of titulos) assert.equal(t, nome, arquivo);
  }
});
