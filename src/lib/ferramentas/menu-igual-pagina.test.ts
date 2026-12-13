/*
  Produção dos destinos do menu (ordem do Gerente de 12/12/2026): o grupo Ferramentas do proprietário, no menu, é igual
  à página Todas as ferramentas — os mesmos nomes, na mesma ordem do conjunto unido do E1471, e os mesmos destinos
  (E1471/E1472). Uma divergência entre os dois cura-se uma vez só, na página ou no grupo; a lista sai de uma função
  só (`ferramentasDaPagina`), que a página e o menu leem.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FERRAMENTAS_DONO, GRUPOS_FERRAMENTAS, IMPORTAR_CALENDARIO, ferramentasDaPagina } from "../../config/ferramentas-dono.ts";
import { menuDoPainel, type ItemMenu } from "../../config/menu-painel.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const PAGINA = "src/app/(dashboard)/dashboard/ferramentas/page.tsx";
const ctx = (temImovel: boolean) => ({ temImovel, admin: false, estadiaAtiva: false, modo: "owner" as const });

/** As ferramentas do grupo do menu: sem a porta da própria página e sem o que não é ferramenta (Indicações). */
function doMenu(temImovel: boolean): ItemMenu[] {
  const grupo = menuDoPainel(ctx(temImovel)).find((i) => i.id === "ferramentas")!;
  return grupo.filhos!.filter((f) => f.id !== "ferramentas-todas" && f.id !== "indicacoes");
}

test("M1 com casa: a página, na ordem em que se lê — os quatro grupos, pela ordem da fonte, e depois Importar calendário", () => {
  const ordemDosGrupos = GRUPOS_FERRAMENTAS.flatMap((g) => FERRAMENTAS_DONO.filter((f) => f.grupo === g.id).map((f) => f.rotulo));
  assert.deepEqual(
    ferramentasDaPagina({ temImovel: true }).map((f) => f.rotulo),
    [...ordemDosGrupos, IMPORTAR_CALENDARIO.rotulo],
  );
  assert.equal(ferramentasDaPagina({ temImovel: true }).length, 21);
});

test("M2 sem casa: só as de decidir, as mesmas da tela 11 (nada do dia a dia, nem Importar calendário)", () => {
  assert.deepEqual(
    ferramentasDaPagina({ temImovel: false }).map((f) => f.id),
    FERRAMENTAS_DONO.filter((f) => !f.soComCasa).map((f) => f.id),
  );
});

test("M3 o grupo Ferramentas do menu é a página: os mesmos nomes, na mesma ordem, com os mesmos destinos (com e sem casa)", () => {
  for (const temImovel of [true, false]) {
    const pagina = ferramentasDaPagina({ temImovel });
    const menu = doMenu(temImovel);
    assert.deepEqual(menu.map((m) => m.rotulo), pagina.map((f) => f.rotulo), `nomes e ordem (temImovel=${temImovel})`);
    assert.deepEqual(menu.map((m) => m.href), pagina.map((f) => f.href), `destinos (temImovel=${temImovel})`);
  }
});

test("M4 a página lê a mesma regra de 'tem casa' do menu (qualquer imóvel da conta, como temImovelAnunciado) e mostra Importar calendário pelo nome", () => {
  const p = ler(PAGINA);
  // Na junção com a cura da Pista 3 (#4662): a página lê a PRÓPRIA função do menu (temImovelAnunciado).
  assert.match(p, /const temImovel = await temImovelAnunciado\(\{ exigir: true \}\)\.catch\(\(\) => true\);/);
  assert.match(p, /const semCasa = !temImovel;/);
  assert.doesNotMatch(p, /casasParaComparar/);
  assert.match(p, /data-testid="atalho-importar-calendario"[^>]*>\s*\{IMPORTAR_CALENDARIO\.rotulo\}/);
  assert.doesNotMatch(p, /Importar calendário do Airbnb ou Booking/);
});

test("M5 o menu monta o grupo da função única, sem lista própria", () => {
  const m = ler("src/config/menu-por-papel.ts");
  assert.match(m, /ferramentasDaPagina\(\{ temImovel: true \}\)/);
  assert.doesNotMatch(m, /FERRAMENTAS_DONO\.map/);
});
