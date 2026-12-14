/** E495 (rodada do proprietário, 02/11): "Recibos e notas" tinha duas portas — cartão em Ferramentas e o menu de
 *  Contratos, mesmo destino /dashboard/recibos. Fica UMA: Contratos › Recibos e notas. `npm test`. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ABAS_PROPRIETARIO } from "../config/abas-painel.ts";

const ler = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const FERRAMENTAS = ler("app/(dashboard)/dashboard/ferramentas/page.tsx");

// ASSERÇÃO ALTERADA (E1471 F1, mockup aprovado em 12/12): os recibos voltam ao conjunto das ferramentas ("Para o dia a
// dia"), pela fonte única config/ferramentas-dono.ts — a página não volta a ter um cartão ou atalho próprio deles.
test("Ferramentas não tem cartão nem atalho próprio de /dashboard/recibos (vem da fonte única)", () => {
  assert.doesNotMatch(FERRAMENTAS, /href[=:]\s*["{`]?\/dashboard\/recibos/);
  assert.doesNotMatch(FERRAMENTAS, /titulo: "Recibos e notas"/);
});

// ASSERÇÃO ALTERADA (Pista 4, ronda 7: a porta é a mesma, com o nome da tela 7 do mockup, "Recibos e documentos").
test("a porta que fica: Contratos › Recibos e documentos", () => {
  const sub = ABAS_PROPRIETARIO.find((a) => a.id === "contratos")!.subabas!.filter((s) => s.href === "/dashboard/recibos");
  assert.equal(sub.length, 1);
  assert.equal(sub[0].rotulo, "Recibos e documentos");
});

// ASSERÇÃO ALTERADA (F0-6, Pista 4, 14/12): a grade do mockup aprovado é 1fr 1fr — o último cartão de um grupo ímpar
// fica numa coluna, não estica na linha inteira.
test("grade do mockup: grupo com número ímpar de cartões não estica o último", () => {
  assert.doesNotMatch(FERRAMENTAS, /col-span-full/);
});
