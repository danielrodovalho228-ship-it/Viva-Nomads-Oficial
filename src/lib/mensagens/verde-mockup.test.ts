/*
  Pista 4, acréscimo ao veredito (12/12, decisão do Gerente: manda o padrão dos mockups aprovados): nas Mensagens, o verde
  dos botões cheios e das bolhas é o do mockup (#0B5136), não o token geral (#1C6B3A). Quem muda é a pista dona da
  tela: a tela das Mensagens redefine --color-forest só dentro dela (display: contents, sem mexer no layout); o resto do
  site fica com o token geral até decisão contrária.
  Roda: node --test --experimental-strip-types src/lib/mensagens/verde-mockup.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VERDE_DO_MOCKUP } from "./verde-mockup.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("VM-1: o verde das Mensagens é o do mockup aprovado", () => {
  assert.equal(VERDE_DO_MOCKUP.toLowerCase(), "#0b5136");
  const mockup = ler("src/lib/mensagens/verde-mockup.ts");
  assert.match(mockup, /"--color-forest": VERDE_DO_MOCKUP/);
});

test("VM-2: a página das Mensagens embrulha a tela no verde do mockup, sem mexer no layout", () => {
  const pagina = ler("src/app/(dashboard)/dashboard/mensagens/page.tsx");
  assert.match(pagina, /<div className="contents" style=\{ESTILO_VERDE_DO_MOCKUP\} data-verde="mockup">\s*<MessagesClient /);
  assert.match(pagina, /import \{ ESTILO_VERDE_DO_MOCKUP \} from "@\/lib\/mensagens\/verde-mockup";/);
});

test("VM-3: o token geral do site não muda (a troca é da tela das Mensagens)", () => {
  assert.match(ler("src/app/globals.css"), /--color-forest: #1c6b3a;/);
});
