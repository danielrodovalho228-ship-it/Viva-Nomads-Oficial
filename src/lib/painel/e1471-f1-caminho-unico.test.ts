/*
  E1471, fatia 1 (ferramentas do proprietário, mockups aprovados pelo Daniel em 12/12/2026): a página "Todas as
  ferramentas" em dois grupos — Para decidir; Para o dia a dia — e o caminho único: o MESMO conjunto chega do cartão do
  Início, do grupo Ferramentas do menu e desta página, todos lidos de uma fonte só (config/ferramentas-dono.ts). Os
  Ganhos estão sempre dentro e levam sempre ao mesmo caminho (a falha da ronda das 12h não pode voltar).
  Vermelho antes (sem a fonte: o import cai); verde depois. Roda: node --test src/lib/painel/e1471-f1-caminho-unico.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { folhas, menuDoPainel } from "../../config/menu-painel.ts";
import { ATALHOS_INICIO_DONO } from "./inicio-dono.ts";

const fonteDono = () => import("../../config/ferramentas-dono.ts");
const RAIZ = new URL("../../../", import.meta.url);
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, RAIZ), "utf8"));
const PAGINA = "src/app/(dashboard)/dashboard/ferramentas/page.tsx";
const DONO = { temImovel: true, admin: false, estadiaAtiva: false } as const;

test("F1a dois grupos, nesta ordem: Para decidir; Para o dia a dia — e os Ganhos dentro do dia a dia", async () => {
  const { GRUPOS_FERRAMENTAS, FERRAMENTAS_DONO } = await fonteDono();
  assert.deepEqual(GRUPOS_FERRAMENTAS.map((g) => g.titulo), ["Para decidir", "Para o dia a dia"]);
  const ganhos = FERRAMENTAS_DONO.filter((f) => f.href === "/dashboard/ganhos");
  assert.equal(ganhos.length, 1, "Ganhos uma vez só no conjunto");
  assert.equal(ganhos[0].rotulo, "Ganhos");
  assert.equal(ganhos[0].grupo, "dia");
  // Cada ferramenta tem grupo conhecido, id único e uma tela que existe.
  assert.equal(new Set(FERRAMENTAS_DONO.map((f) => f.id)).size, FERRAMENTAS_DONO.length);
  for (const f of FERRAMENTAS_DONO) {
    assert.ok(GRUPOS_FERRAMENTAS.some((g) => g.id === f.grupo), f.id);
    assert.ok(existsSync(new URL(`src/app/(dashboard)${f.href.split("#")[0]}/page.tsx`, RAIZ)), `tela existe: ${f.href}`);
  }
});

test("F1b as de decidir funcionam sem casa; as do dia a dia nascem com a primeira casa", async () => {
  const { FERRAMENTAS_DONO, ferramentasVisiveis } = await fonteDono();
  // ASSERÇÃO ALTERADA (Pista 4, ronda 7 do #4662): a tela 11 do mockup não mostra a Análise da carteira sem casa (ela abre
  // com 3 imóveis ativos ou mais) — fica de decidir, mas só com casa. As do dia a dia continuam todas só com casa.
  for (const f of FERRAMENTAS_DONO) if (f.grupo === "dia") assert.equal(f.soComCasa, true, f.id);
  assert.equal(FERRAMENTAS_DONO.find((f) => f.id === "carteira")!.soComCasa, true);
  assert.deepEqual(ferramentasVisiveis({ temImovel: true }).map((f) => f.id), FERRAMENTAS_DONO.map((f) => f.id));
  assert.deepEqual(ferramentasVisiveis({ temImovel: false }).map((f) => f.id), FERRAMENTAS_DONO.filter((f) => !f.soComCasa).map((f) => f.id));
  // ASSERÇÃO ALTERADA (Pista 4, ronda 7 do #4665): sem casa, as 3 de decidir da tela 11 (entram a mobília e os impostos).
  assert.deepEqual(ferramentasVisiveis({ temImovel: false }).map((f) => f.id), ["simulador", "mobilia", "impostos"]);
});

test("F1c o cartão do Início leva ao MESMO conjunto (lido da fonte), com os Ganhos", async () => {
  const { FERRAMENTAS_DONO } = await fonteDono();
  assert.deepEqual(ATALHOS_INICIO_DONO.map((a) => a.href), FERRAMENTAS_DONO.map((f) => f.href));
  assert.ok(ATALHOS_INICIO_DONO.some((a) => a.href === "/dashboard/ganhos"));
  // ASSERÇÃO ALTERADA (cura da Pista 3, #4662): o conjunto sai de atalhosDoInicio, filtrado pela regra do contexto.
  assert.match(ler("src/lib/painel/inicio-dono.ts"), /export const ATALHOS_INICIO_DONO = atalhosDoInicio\(\{ temImovel: true \}\);/);
  // O cartão leva também à página inteira.
  assert.match(ler("src/components/painel/inicio-dono.tsx"), /href="\/dashboard\/ferramentas"[^>]*data-testid="inicio-dono-todas-ferramentas"/);
});

test("F1d o grupo Ferramentas do menu é 'Todas as ferramentas' + o MESMO conjunto (fonte), nos dois modos", async () => {
  const { FERRAMENTAS_DONO } = await fonteDono();
  for (const modo of ["owner", "tenant"] as const) {
    const grupo = menuDoPainel({ ...DONO, modo }).find((i) => i.id === "ferramentas");
    const hrefs = (grupo?.filhos ?? []).map((f) => f.href);
    assert.equal(hrefs[0], "/dashboard/ferramentas", "abre com Todas as ferramentas");
    assert.deepEqual(hrefs.slice(1, 1 + FERRAMENTAS_DONO.length), FERRAMENTAS_DONO.map((f) => f.href), `modo ${modo}`);
  }
  // Os Ganhos uma vez só no menu inteiro — dentro das Ferramentas.
  const todas = folhas(menuDoPainel({ ...DONO, modo: "owner" }));
  assert.equal(todas.filter((f) => f.href === "/dashboard/ganhos").length, 1);
  assert.equal(todas.filter((f) => f.href === "/dashboard/recibos").length, 1, "Recibos uma vez só (dentro das Ferramentas)");
  // Sem casa: só as de decidir (as do dia a dia nascem com a primeira casa).
  const semCasa = (menuDoPainel({ ...DONO, temImovel: false }).find((i) => i.id === "ferramentas")?.filhos ?? []).map((f) => f.href);
  assert.ok(!semCasa.includes("/dashboard/ganhos") && semCasa.includes("/dashboard/simulador"));
  assert.match(ler("src/config/menu-por-papel.ts"), /\.\.\.FERRAMENTAS_DONO\.map\(/);
});

test("F1e a página desenha os dois grupos da fonte (nenhuma lista própria de ferramentas)", () => {
  const p = ler(PAGINA);
  // ASSERÇÃO ALTERADA (cura da Pista 3, #4662): a página filtra a fonte pela regra do contexto (ferramentasVisiveis).
  assert.match(p, /import \{ GRUPOS_FERRAMENTAS, ferramentasVisiveis[^}]*\} from "@\/config\/ferramentas-dono";/);
  assert.match(p, /GRUPOS_FERRAMENTAS\.map\(\(g\) =>/);
  assert.match(p, /ferramentasVisiveis\(\{ temImovel \}\)\.filter\(\(f\) => f\.grupo === g\.id\)/);
  assert.match(p, /data-testid="ferramentas-grupo"/);
  // A lista antiga de três grupos com grade 2×2 saiu.
  assert.doesNotMatch(p, /const GRUPOS: Grupo\[\]/);
});
