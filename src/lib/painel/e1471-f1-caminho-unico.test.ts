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

// ASSERÇÃO ALTERADA (E1472, ponto 1): os Ganhos e os Recibos das ferramentas abrem nas URLs próprias, dentro de
// Ferramentas (/dashboard/ferramentas/ganhos, /dashboard/ferramentas/recibos-e-documentos).
// ASSERÇÃO ALTERADA (E1471 F5): o aditamento de 12/12/2026 uniu os mockups com a página viva — a tela 1 passa a
// ter os QUATRO grupos (Análise e cálculo; Fechamento e documentos; Proteção e garantias; Para operar) com as 20
// ferramentas. O caminho único continua: Início, menu e página leem a mesma fonte; os Ganhos continuam dentro.
test("F1a quatro grupos, nesta ordem — e os Ganhos dentro de Para operar", async () => {
  const { GRUPOS_FERRAMENTAS, FERRAMENTAS_DONO } = await fonteDono();
  assert.deepEqual(GRUPOS_FERRAMENTAS.map((g) => g.titulo), ["Análise e cálculo", "Fechamento e documentos", "Proteção e garantias", "Para operar"]);
  const ganhos = FERRAMENTAS_DONO.filter((f) => f.href === "/dashboard/ferramentas/ganhos");
  assert.equal(ganhos.length, 1, "Ganhos uma vez só no conjunto");
  assert.equal(ganhos[0].rotulo, "Ganhos");
  assert.equal(ganhos[0].grupo, "operar");
  // Cada ferramenta tem grupo conhecido, id único e, quando tem caminho, uma tela que existe.
  assert.equal(new Set(FERRAMENTAS_DONO.map((f) => f.id)).size, FERRAMENTAS_DONO.length);
  for (const f of FERRAMENTAS_DONO) {
    assert.ok(GRUPOS_FERRAMENTAS.some((g) => g.id === f.grupo), f.id);
    if (f.href) assert.ok(existsSync(new URL(`src/app/(dashboard)${f.href.split("#")[0]}/page.tsx`, RAIZ)), `tela existe: ${f.href}`);
  }
});

// ASSERÇÃO ALTERADA (E1471 F5): sem casa funcionam só as três contas de decidir (simulador, mobília, impostos).
test("F1b as de decidir funcionam sem casa; as outras nascem com a primeira casa", async () => {
  const { FERRAMENTAS_DONO, ferramentasVisiveis } = await fonteDono();
  for (const f of FERRAMENTAS_DONO) assert.equal(f.soComCasa, !["simulador", "mobilia", "impostos"].includes(f.id), f.id);
  assert.deepEqual(ferramentasVisiveis({ temImovel: true }).map((f) => f.id), FERRAMENTAS_DONO.map((f) => f.id));
  assert.deepEqual(ferramentasVisiveis({ temImovel: false }).map((f) => f.id), ["simulador", "mobilia", "impostos"]);
});

// ASSERÇÃO ALTERADA (E1471 F5): com 20 ferramentas, o cartão do Início mostra os atalhos curtos (lidos da fonte,
// Ganhos dentro) e leva à página inteira.
test("F1c o cartão do Início lê os atalhos da MESMA fonte, com os Ganhos, e leva a Todas as ferramentas", async () => {
  const { FERRAMENTAS_DONO, ATALHOS_DO_INICIO } = await fonteDono();
  assert.deepEqual(ATALHOS_INICIO_DONO.map((a) => a.href), ATALHOS_DO_INICIO.map((id) => FERRAMENTAS_DONO.find((f) => f.id === id)?.href));
  assert.ok(ATALHOS_INICIO_DONO.some((a) => a.href === "/dashboard/ferramentas/ganhos"));
  // ASSERÇÃO ALTERADA (cura da Pista 3, #4662): o conjunto sai de atalhosDoInicio, filtrado pela regra do contexto.
  assert.match(ler("src/lib/painel/inicio-dono.ts"), /export const ATALHOS_INICIO_DONO = atalhosDoInicio\(\{ temImovel: true \}\);/);
  // O cartão leva também à página inteira.
  assert.match(ler("src/components/painel/inicio-dono.tsx"), /href="\/dashboard\/ferramentas"[^>]*data-testid="inicio-dono-todas-ferramentas"/);
});

// ASSERÇÃO ALTERADA (E1471 F5): o grupo Ferramentas do menu abre com Todas e segue a ordem da fonte; uma ferramenta
// que já mora noutro grupo do menu não se repete (o menu inteiro tem cada caminho uma vez só).
test("F1d o grupo Ferramentas do menu é 'Todas as ferramentas' + a fonte, sem repetir caminhos, nos dois modos", async () => {
  const { FERRAMENTAS_DONO } = await fonteDono();
  const daFonte = FERRAMENTAS_DONO.flatMap((f) => (f.href ? [f.href] : []));
  for (const modo of ["owner", "tenant"] as const) {
    const grupo = menuDoPainel({ ...DONO, modo }).find((i) => i.id === "ferramentas");
    const hrefs = (grupo?.filhos ?? []).map((f) => f.href);
    assert.equal(hrefs[0], "/dashboard/ferramentas", "abre com Todas as ferramentas");
    const doGrupo = hrefs.filter((h): h is string => !!h && daFonte.includes(h));
    assert.deepEqual(doGrupo, daFonte.filter((h) => doGrupo.includes(h)), `ordem da fonte, modo ${modo}`);
    assert.ok(doGrupo.includes("/dashboard/ferramentas/ganhos"), `Ganhos dentro das Ferramentas, modo ${modo}`);
  }
  const todas = folhas(menuDoPainel({ ...DONO, modo: "owner" }));
  assert.equal(todas.filter((f) => f.href === "/dashboard/ferramentas/ganhos").length, 1);
  assert.equal(todas.filter((f) => f.href === "/dashboard/ferramentas/recibos-e-documentos").length, 1, "Recibos uma vez só");
  for (const h of daFonte) assert.ok(todas.some((f) => f.href === h || f.href === h.split("#")[0]), `no menu: ${h}`);
  const semCasa = (menuDoPainel({ ...DONO, temImovel: false }).find((i) => i.id === "ferramentas")?.filhos ?? []).map((f) => f.href);
  assert.ok(!semCasa.includes("/dashboard/ferramentas/ganhos") && semCasa.includes("/dashboard/simulador"));
  assert.match(ler("src/config/menu-por-papel.ts"), /\.\.\.itensDasFerramentas\(\)/);
});

// ASSERÇÃO ALTERADA (E1471 F5): quatro grupos.
test("F1e a página desenha os quatro grupos da fonte (nenhuma lista própria de ferramentas)", () => {
  const p = ler(PAGINA);
  // ASSERÇÃO ALTERADA (cura da Pista 3, #4662): a página filtra a fonte pela regra do contexto (ferramentasVisiveis).
  assert.match(p, /import \{ GRUPOS_FERRAMENTAS, ferramentasVisiveis[^}]*\} from "@\/config\/ferramentas-dono";/);
  assert.match(p, /GRUPOS_FERRAMENTAS\.map\(\(g\) =>/);
  assert.match(p, /ferramentasVisiveis\(\{ temImovel \}\)\.filter\(\(f\) => f\.grupo === g\.id\)/);
  assert.match(p, /data-testid="ferramentas-grupo"/);
  // A lista antiga de três grupos com grade 2×2 saiu.
  assert.doesNotMatch(p, /const GRUPOS: Grupo\[\]/);
});
