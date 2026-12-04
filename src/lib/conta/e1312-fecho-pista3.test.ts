/*
  E1312 — fecho da Pista 3 (mordida do PR 4338). A trava do grafo lê só "import … from"; três formas passavam:
   W3 import dinâmico (await import("@/config/dica-email-notificacoes")) num componente que ninguém monta;
   W4 o texto da dica copiado à mão partido em duas strings ("…pedidos. " + "Decisões…");
   W5 require("…/dica-email-notificacoes").
  Lista FECHADA: o módulo da dica é referido (por qualquer forma) só por src/lib/conta/tela-notificacoes.ts; e o texto,
  com as concatenações de strings juntas, só existe na constante.
  Roda: node --test src/lib/conta/e1312-fecho-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { DICA_EMAIL } from "../../config/dica-email-notificacoes.ts";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const DONO = "src/config/dica-email-notificacoes.ts";
function ficheiros(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? ficheiros(p) : /\.(ts|tsx|js|jsx|mjs)$/.test(n) && !/\.test\.\w+$/.test(n) ? [p] : [];
  });
}
const FONTES = ficheiros(join(RAIZ, "src")).map((f) => [relative(RAIZ, f).split("\\").join("/"), readFileSync(f, "utf8")] as const);

test("W3/W5: o módulo da dica é referido (import, import(), require, export from) só pelo módulo da tela", () => {
  const quem = FONTES.filter(([f, s]) => f !== DONO && /dica-email-notificacoes/.test(s)).map(([f]) => f);
  assert.deepEqual(quem, ["src/lib/conta/tela-notificacoes.ts"]);
});

test("W4: o texto da dica não aparece em mais lado nenhum, nem partido em strings concatenadas", () => {
  const junta = (s: string) => s.replace(/(["'`])\s*\+\s*(["'`])/g, "").replace(/\s+/g, " ");
  const alvo = DICA_EMAIL.replace(/\s+/g, " ");
  const copias = FONTES.filter(([f, s]) => f !== DONO && junta(s).includes(alvo)).map(([f]) => f);
  assert.deepEqual(copias, []);
});
