/**
 * E505 (D-S1-17): nas miniaturas dos temas da Central de Ajuda, as fotos saíam borradas e a de "Segurança e conta"
 * cinza (sizes que descrevia a caixa e o recorte central de uma foto larguíssima). `npm test`.
 * Asserção alterada (E1370, decisão do Daniel de 09/12): os cartões dos temas deixam a foto pelo desenho da Viva, em
 * SVG — não há miniatura que possa sair borrada nem recorte que caia na parte branca. A trava passa a garantir isso.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEMAS_AJUDA } from "./temas.ts";

const pagina = readFileSync(new URL("../../app/(public)/ajuda/page.tsx", import.meta.url), "utf8");

test("os temas não têm miniatura de foto (nada para esticar): cada um mostra o seu desenho vetorial", () => {
  assert.doesNotMatch(pagina, /<Image\b|from "next\/image"/);
  for (const t of TEMAS_AJUDA) assert.equal("foto" in t || "fotoPosicao" in t, false, t.id);
  assert.match(pagina, /<IlustracaoViva nome=\{t\.ilustracao\}/);
});
