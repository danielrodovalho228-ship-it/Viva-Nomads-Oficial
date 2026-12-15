/* Roda: node --test src/lib/papel/troca-um-toque.test.ts — E190 (Modo proprietário em 1 toque). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("a troca do menu da Conta grava e abre o Início do modo sem recarregar (nada da tela antiga a desfaz)", () => {
  // ASSERÇÃO ALTERADA (E1487, emenda variante A, Daniel 15/12: a troca abre o Início do modo DENTRO do site, sem
  // recarregar). Nada da tela antiga a desfaz porque o modo vai primeiro para o quadro como escolha da pessoa
  // (papelConhecido, E1026: vence o que o servidor leu), é gravado e só então a navegação acontece. Antes: gravava e
  // fazia window.location.assign("/dashboard") (uma navegação nova, com recarga).
  const shell = readFileSync("src/components/layout/dashboard-shell.tsx", "utf8");
  assert.match(
    shell,
    /async function irParaModo\(alvo: ViewMode\) \{\s*setActiveMode\(alvo\);\s*useAuthStore\.setState\(\{ papelConhecido: true \}\);\s*await salvarModo\(alvo\)\.catch\(\(\) => \{\}\);\s*router\.replace\("\/dashboard"\);\s*\}/,
  );
});
