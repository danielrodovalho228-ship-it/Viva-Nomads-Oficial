/*
  E1491 (Gerente, com a validação do coordenador, 14/12) — o terceiro sítio da regra pública anti-golpe: o rodapé de
  todo e-mail, pelo modelo do E1416 (layoutEmail → rodapeAntigolpeHtml; texto puro → rodapeTexto). O texto vem da fonte
  única (REGRA_ANTIGOLPE em src/lib/seguranca/antigolpe.ts), numa linha própria, a seguir ao aviso do Pix.
  Roda: node --test --experimental-strip-types src/lib/notifications/e1491-rodape-regra.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REGRA_ANTIGOLPE } from "../seguranca/antigolpe.ts";
import { AVISO_ANTIGOLPE, rodapeAntigolpeHtml } from "./aviso-antigolpe.ts";
import { rodapeTexto } from "./modelo-email.ts";

test("ER-0 o texto exacto da regra (Gerente, 14/12)", () => {
  assert.equal(
    REGRA_ANTIGOLPE,
    "A Viva nunca pede para instalar programas, nunca pede acesso ao seu computador ou celular e nunca pede senhas ou códigos. Se alguém pedir em nome da Viva, não aceite e fale com a Viva.",
  );
});

test("ER-1 o rodapé HTML leva a regra exacta, numa linha própria, depois do aviso do Pix", () => {
  const html = rodapeAntigolpeHtml("https://vivanomads.com.br");
  const i = html.indexOf(AVISO_ANTIGOLPE);
  const j = html.indexOf(REGRA_ANTIGOLPE);
  assert.ok(i >= 0 && j > i, "a regra vem depois do aviso");
  assert.match(html.slice(i, j), /<br>\s*$/, "numa linha própria");
});

test("ER-2 o texto puro leva a regra exacta, na linha a seguir ao aviso", () => {
  const linhas = rodapeTexto("https://vivanomads.com.br").split("\n");
  const i = linhas.findIndex((l) => l.startsWith(AVISO_ANTIGOLPE));
  assert.ok(i >= 0);
  assert.equal(linhas[i + 1], REGRA_ANTIGOLPE);
});

test("ER-3 a regra vem da fonte única, não de uma cópia", () => {
  const a = readFileSync(new URL("./aviso-antigolpe.ts", import.meta.url), "utf8");
  assert.match(a, /import \{ REGRA_ANTIGOLPE \} from "\.\.\/seguranca\/antigolpe\.ts";/);
  assert.doesNotMatch(a, /nunca pede para instalar/);
});
