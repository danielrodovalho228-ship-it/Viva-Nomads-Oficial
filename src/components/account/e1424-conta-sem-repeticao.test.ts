import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { tituloDaTelaApp } from "../../lib/nav-mobile.ts";
import { SECOES_COM_NOME_NO_APP, SECOES_CONTA } from "../../lib/conta/secoes.ts";

/**
 * E1424 (ordem 2397, item 2): na Conta, um nome uma vez só. No app o cabeçalho de cima já diz o nome da seção; a
 * página abre direto no conteúdo, sem repetir o título nem o "‹ Conta" (o cabeçalho do app já tem o voltar).
 * Só o conteúdo: a navegação da Conta (menu, Notificações e Avaliações dentro da Conta) espera o E1427.
 */
const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("E1424: o cabeçalho do app diz o nome exato de cada seção da Conta", () => {
  assert.deepEqual([...SECOES_COM_NOME_NO_APP], ["perfil", "seguranca", "notificacoes", "ajuda"]);
  for (const id of SECOES_COM_NOME_NO_APP) {
    const s = SECOES_CONTA.find((x) => x.id === id)!;
    assert.equal(tituloDaTelaApp(s.href), s.rotulo, s.href);
  }
});

test("E1424: nada de nome antigo no cabeçalho (\"Senha e segurança\", \"Ajuda e contato\")", () => {
  const nav = ler("src/lib/nav-mobile.ts");
  assert.doesNotMatch(nav, /"Senha e segurança"|"Ajuda e contato"/);
});

test("E1424: a casca da Conta marca a linha do título nas seções cujo nome o cabeçalho do app já diz", () => {
  const casca = ler("src/components/account/casca-conta.tsx");
  assert.match(casca, /data-conta-repete-no-app=\{repeteNoApp \? "" : undefined\}/);
  // A subtela (o seu "← seção") e a tela com título próprio (ex.: "Meus dados") não entram: o nome não se repete.
  assert.match(casca, /const repeteNoApp = !subtela && !provisoria && !titulo && SECOES_COM_NOME_NO_APP\.includes\(ativo\);/);
});

test("E1424: no app a linha repetida fica só para leitor de tela, e o \"‹ Conta\" some (o cabeçalho do app já volta)", () => {
  const css = ler("src/app/globals.css");
  const regra = css.match(/html\[data-app\] \[data-conta-repete-no-app\] \{([^}]*)\}/);
  assert.ok(regra, "regra do app para a linha repetida");
  // min-height: 0 — a linha tem min-h-11 (44 px), que venceria o height: 1px.
  for (const p of ["position: absolute", "width: 1px", "height: 1px", "min-height: 0", "overflow: hidden"]) assert.ok(regra![1].includes(p), p);
  assert.match(css, /html\[data-app\] \[data-conta-repete-no-app\] \[data-testid="conta-voltar"\] \{ display: none; \}/);
});
