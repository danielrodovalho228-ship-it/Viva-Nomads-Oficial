/*
  ORDEM-DUET-2037 (1) — regressão real da t244: o E1341 (#4395) pôs na base dos botões a transição de cor com o
  prefixo do movimento (motion-safe:transition-[…] duration-150). O chip do Prompt 40 tem a marca "transition-none", mas
  a junção de classes (twMerge) só tira a transição SEM prefixo — o chip ganhou 150 ms de transição e o fundo lido logo
  depois do toque ainda não era a tinta. Regra: o chip (e quem pede transition-none) troca na hora; os outros botões
  seguem com a transição.
  Roda: node --test src/components/ui/t244-chip-instantaneo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";

register("../cadastro-v2/render-harness/loader.mjs", import.meta.url);
const { buttonClasses } = await import("./button.tsx");
type Variant = NonNullable<Parameters<typeof buttonClasses>[0]>["variant"];

const transicoes = (c: string) => c.split(/\s+/).filter((t) => /(^|:)(transition|duration-)/.test(t) && t !== "transition-none");

test("o chip do Prompt 40 é instantâneo: nenhuma transição nem duração, com ou sem prefixo", () => {
  const c = buttonClasses({ variant: "chip" });
  assert.deepEqual(transicoes(c), [], c);
  assert.ok(c.split(/\s+/).includes("transition-none"));
});

test("quem chama com transition-none também troca na hora (a marca vale para qualquer variante)", () => {
  for (const variant of ["primary", "secondary", "busca"] as Variant[]) {
    assert.deepEqual(transicoes(buttonClasses({ variant, className: "transition-none" })), [], variant);
  }
});

test("os outros botões seguem com a transição de cor do E1341 (só com o movimento permitido)", () => {
  for (const variant of ["primary", "secondary", "ghost", "busca", "flutuante"] as Variant[]) {
    const t = transicoes(buttonClasses({ variant }));
    assert.ok(t.includes("motion-safe:transition-[background-color,border-color,color,transform]"), `${variant}: ${t}`);
    assert.ok(t.includes("duration-150"), variant);
  }
});
