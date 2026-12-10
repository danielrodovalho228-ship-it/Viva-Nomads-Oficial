/**
 * E1304 (ORDEM-DUET-1772): a t346 caso 3 contava os cartões da /buscar depois de uma espera FIXA de 500 ms — o mesmo
 * defeito que a t2234 teve (E1298, 8c72faee3). A /buscar lê `entrada` e `flex` da URL num useEffect depois de montar;
 * antes disso a lista vem sem o filtro de datas. A pílula "Datas" (Chip com aria-pressed) fica premida no mesmo desenho
 * em que o filtro passa a valer (entrada e flex são postos no mesmo efeito, e a lista é um useMemo dos filtros).
 *
 * Guarda: todo spec que conta `card-resultado` depois de abrir /buscar?entrada=… espera a pílula premida ANTES de contar,
 * e não usa espera fixa nessa função.
 * Roda: node --test tests/laboratorio/e1304-busca-espera-pilula-datas.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const PASTA = "tests/e2e/specs";
// Asserção alterada (E1390, 10/12): a pílula "Datas" saiu; a data de entrada aparece na linha de resumo da barra
// (barra-resumo), lida dos MESMOS filtros no mesmo desenho em que o filtro passa a valer.
const ESPERA = /await expect\(page\.getByTestId\("barra-resumo"\)\)\.toContainText\(\/Entrada /;

/** Corpo da função `naBusca` (da assinatura até a chave que a fecha no início da linha). */
function corpoNaBusca(src: string): string | null {
  const i = src.indexOf("async function naBusca(");
  if (i < 0) return null;
  const fim = src.indexOf("\n}\n", i);
  return fim < 0 ? null : src.slice(i, fim + 2);
}

function verificar(arquivo: string) {
  const corpo = corpoNaBusca(readFileSync(`${PASTA}/${arquivo}`, "utf8"));
  assert.ok(corpo, `${arquivo}: tem a função naBusca`);
  assert.doesNotMatch(corpo, /waitForTimeout\(/, `${arquivo}: naBusca sem espera fixa`);
  const espera = corpo.search(ESPERA);
  const conta = corpo.indexOf('[data-testid="card-resultado"]');
  assert.ok(espera >= 0, `${arquivo}: naBusca espera a pílula "Datas" premida`);
  assert.ok(conta > espera, `${arquivo}: só conta os cartões depois da pílula premida`);
}

test("E1304: a t346 (caso 3) espera a pílula \"Datas\" premida antes de contar, sem espera fixa", () => {
  verificar("t346-importar-calendario-53.spec.ts");
});

test("E1304: a t2234 (E1298) segue com a mesma espera", () => {
  verificar("t2234-e1298-ocupado-da-busca-igual-ao-calendario.spec.ts");
});

test("E1304: nenhum spec conta cartões de /buscar?entrada= numa naBusca com espera fixa", () => {
  const achados: string[] = [];
  for (const f of readdirSync(PASTA).filter((n) => n.endsWith(".spec.ts"))) {
    const corpo = corpoNaBusca(readFileSync(`${PASTA}/${f}`, "utf8"));
    if (corpo && corpo.includes("/buscar?entrada=") && corpo.includes("card-resultado") && /waitForTimeout\(/.test(corpo)) achados.push(f);
  }
  assert.deepEqual(achados, []);
});
