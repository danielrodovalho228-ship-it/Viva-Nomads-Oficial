/*
  E1471, fatia 5 (aditamento do Gerente de 12/12/2026: o conjunto de mockups foi UNIDO com a página viva — 22 telas de
  celular e 8 de computador, docs/mockups no ramo mockups). A tela 1 passa a ter os quatro grupos da página viva, com as
  20 ferramentas; a tela 11 é o estado sem casas. A fonte única (config/ferramentas-dono.ts) continua a servir os três
  caminhos: o cartão do Início, o grupo Ferramentas do menu e a página.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { GRUPOS_FERRAMENTAS, FERRAMENTAS_DONO, ferramentasVisiveis, ATALHOS_DO_INICIO, SEM_CASA_DIA } from "../../config/ferramentas-dono.ts";
import { ATALHOS_INICIO_DONO } from "../painel/inicio-dono.ts";
import { folhas, menuDoPainel } from "../../config/menu-painel.ts";
import { LIMITE_RESPOSTAS } from "../respostas/regras.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const DONO = { temImovel: true, admin: false, estadiaAtiva: false, modo: "owner" } as const;
const caminho = (h: string) => h.split("#")[0];

const ORDEM: [string, string[]][] = [
  ["Análise e cálculo", ["Simulador do imóvel", "Retorno da mobília", "Impostos: PF ou PJ?", "Análise da carteira", "Comparar as minhas casas", "Preço Justo", "Desempenho do anúncio"]],
  ["Fechamento e documentos", ["Orçamentos", "Fechamento", "Contratos e blocos", "Recibos e documentos", "Agenda e calendário"]],
  ["Proteção e garantias", ["Garantia locatícia", "Verificação de identidade", "Solicitações de manutenção", "Seguro incêndio"]],
  ["Para operar", ["Ganhos", "Resumo do mês", "Respostas rápidas", "Mensagens programadas"]],
];

test("Q1 tela 1: os quatro grupos da página viva, nesta ordem, com as 20 ferramentas do mockup", () => {
  assert.deepEqual(GRUPOS_FERRAMENTAS.map((g) => g.titulo), ORDEM.map(([t]) => t));
  for (const g of GRUPOS_FERRAMENTAS) {
    const esperado = ORDEM.find(([t]) => t === g.titulo)![1];
    assert.deepEqual(FERRAMENTAS_DONO.filter((f) => f.grupo === g.id).map((f) => f.rotulo), esperado, g.titulo);
  }
  assert.equal(FERRAMENTAS_DONO.length, 20);
  assert.equal(new Set(FERRAMENTAS_DONO.map((f) => f.id)).size, 20);
});

test("Q2 cada ferramenta abre uma tela que existe; o seguro incêndio fica sem link, marcado em estruturação; Ganhos em Para operar", () => {
  for (const f of FERRAMENTAS_DONO) {
    if (!f.href) continue;
    assert.ok(existsSync(`src/app/(dashboard)${caminho(f.href)}/page.tsx`), `tela existe: ${f.href}`);
  }
  // ASSERÇÃO ALTERADA (E1472, ponto 1): o seguro incêndio ganha a sua página, com o estado em estruturação; os Ganhos
  // abrem na URL própria dentro de Ferramentas.
  const seguro = FERRAMENTAS_DONO.find((f) => f.id === "seguro-incendio")!;
  assert.equal(seguro.href, "/dashboard/ferramentas/seguro-incendio");
  assert.equal(seguro.status, "Em estruturação");
  const ganhos = FERRAMENTAS_DONO.filter((f) => f.href === "/dashboard/ferramentas/ganhos");
  assert.equal(ganhos.length, 1);
  assert.equal(ganhos[0].grupo, "operar");
});

test("Q3 tela 11: sem casa, só as três de decidir funcionam (simulador, mobília, impostos); as outras nascem com a primeira casa", () => {
  assert.deepEqual(FERRAMENTAS_DONO.filter((f) => !f.soComCasa).map((f) => f.id), ["simulador", "mobilia", "impostos"]);
  assert.deepEqual(ferramentasVisiveis({ temImovel: false }).map((f) => f.id), ["simulador", "mobilia", "impostos"]);
  assert.equal(ferramentasVisiveis({ temImovel: true }).length, 20);
  for (const f of ferramentasVisiveis({ temImovel: false })) assert.ok(f.textoSemCasa && f.textoSemCasa.length > 10, f.id);
  assert.match(SEM_CASA_DIA, /primeira casa/);
});

test("Q4 o cartão do Início: os atalhos curtos da fonte (com os Ganhos) e a porta para Todas as ferramentas", () => {
  assert.deepEqual([...ATALHOS_DO_INICIO], ["simulador", "ganhos", "agenda", "recibos"]);
  assert.deepEqual(ATALHOS_INICIO_DONO.map((a) => a.href), ATALHOS_DO_INICIO.map((id) => FERRAMENTAS_DONO.find((f) => f.id === id)!.href));
  assert.match(ler("src/components/painel/inicio-dono.tsx"), /href="\/dashboard\/ferramentas"[^>]*data-testid="inicio-dono-todas-ferramentas"/);
});

test("Q5 o menu: nenhuma ferramenta escondida (cada tela das 20 está no menu) e nenhuma entrada repetida; Ganhos dentro de Ferramentas", () => {
  const todas = folhas(menuDoPainel(DONO));
  const hrefs = todas.map((f) => f.href ?? "");
  for (const f of FERRAMENTAS_DONO) if (f.href) assert.ok(hrefs.some((h) => caminho(h) === caminho(f.href!)), `no menu: ${f.rotulo}`);
  assert.equal(new Set(hrefs).size, hrefs.length, "nenhum link repetido no menu");
  const grupo = menuDoPainel(DONO).find((i) => i.id === "ferramentas")!;
  assert.equal(grupo.filhos![0].href, "/dashboard/ferramentas");
  // ASSERÇÃO ALTERADA (E1472, ponto 1): os Ganhos das ferramentas na URL própria.
  assert.ok(grupo.filhos!.some((f) => f.href === "/dashboard/ferramentas/ganhos"));
});

test("Q6 a página: os quatro grupos da fonte, a frase de que nada fica escondido, e a tela 11 sem casas", () => {
  const p = ler("src/app/(dashboard)/dashboard/ferramentas/page.tsx");
  assert.match(p, /GRUPOS_FERRAMENTAS\.map\(\(g\) =>/);
  // ASSERÇÃO ALTERADA (cura da Pista 3, #4662): os grupos filtram a fonte pela regra do contexto; a tela 11 sai da
  // leitura do menu (temImovelAnunciado).
  assert.match(p, /ferramentasVisiveis\(\{ temImovel \}\)\.filter\(\(f\) => f\.grupo === g\.id\)/);
  assert.match(p, /const temImovel = await temImovelAnunciado\(\{ exigir: true \}\)\.catch\(\(\) => true\);/);
  assert.doesNotMatch(p, /const TAMBEM\b|const OPERAR\b/);
  assert.match(p, /Nenhuma ferramenta fica escondida: o que está aqui está também no menu, no grupo Ferramentas\./);
  assert.match(p, /data-testid="ferramentas-sem-casa"/);
  assert.match(p, /ferramentasVisiveis\(\{ temImovel: false \}\)/);
  assert.match(p, /\{SEM_CASA_DIA\}/);
  assert.match(p, /Anunciar a minha casa/);
});

test("Q7 as descrições seguem as regras da casa: o limite real das respostas, a caução sem 'guardada na Viva', sem números de exemplo", () => {
  const respostas = FERRAMENTAS_DONO.find((f) => f.id === "respostas")!;
  assert.match(respostas.descricao, new RegExp(`Até ${LIMITE_RESPOSTAS} respostas`));
  for (const f of FERRAMENTAS_DONO) {
    assert.doesNotMatch(f.descricao, /R\$\s?\d/, `sem valor de exemplo: ${f.id}`);
    assert.doesNotMatch(f.descricao, /guardada(s)? na Viva|entra na Viva/, `texto regulado: ${f.id}`);
  }
});
