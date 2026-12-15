/*
  Cura da Pista 3 no #4719 (Segurança F2b): uma guarda única para o código das ações de dinheiro, testada com um
  conferir falso. Código vazio ou incompleto → false SEM chamar o conferir; sem e-mail → false; o conferir dá false
  ou lança → false; só o true do conferir deixa seguir.
  Roda: node --test --experimental-strip-types src/lib/seguranca/codigo-guarda.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { exigirCodigoDinheiro, MSG_CODIGO_DINHEIRO } from "./confirmacao-dinheiro.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

function conferirFalso(resposta: boolean | "lanca") {
  const chamadas: { id: string; email: string; codigo: string }[] = [];
  const fn = async (eu: { id: string; email: string }, codigo: string) => {
    chamadas.push({ ...eu, codigo });
    if (resposta === "lanca") throw new Error("rede");
    return resposta;
  };
  return { fn, chamadas };
}
const EU = { id: "u1", email: "Ana@Exemplo.com" };

test("CG-1 código vazio, incompleto ou que não é texto → false, sem chamar o conferir", async () => {
  for (const codigo of ["", "   ", "12345", "abcdef", undefined, null, 123456]) {
    const c = conferirFalso(true);
    assert.equal(await exigirCodigoDinheiro(EU, codigo, c.fn), false, `código ${JSON.stringify(codigo)}`);
    assert.equal(c.chamadas.length, 0, `não chama o conferir com ${JSON.stringify(codigo)}`);
  }
});

test("CG-2 sem pessoa, sem id ou sem e-mail → false, sem chamar o conferir", async () => {
  for (const eu of [null, { id: "", email: "a@b.c" }, { id: "u1", email: null }, { id: "u1", email: "" }]) {
    const c = conferirFalso(true);
    assert.equal(await exigirCodigoDinheiro(eu, "123456", c.fn), false);
    assert.equal(c.chamadas.length, 0);
  }
});

test("CG-3 o conferir dá false ou lança → false", async () => {
  assert.equal(await exigirCodigoDinheiro(EU, "123456", conferirFalso(false).fn), false);
  assert.equal(await exigirCodigoDinheiro(EU, "123456", conferirFalso("lanca").fn), false);
  // Só o true (booleano) vale: um valor "verdadeiro" qualquer não deixa seguir.
  const estranho = async () => "sim" as unknown as boolean;
  assert.equal(await exigirCodigoDinheiro(EU, "123456", estranho), false);
});

test("CG-4 só o true do conferir deixa seguir; o conferir recebe o código limpo e o e-mail em minúsculas", async () => {
  const c = conferirFalso(true);
  assert.equal(await exigirCodigoDinheiro(EU, " 123-456 ", c.fn), true);
  assert.deepEqual(c.chamadas, [{ id: "u1", email: "ana@exemplo.com", codigo: "123456" }]);
});

test("CG-5 as quatro ações de dinheiro usam só a guarda, presa na fonte, antes da escrita", () => {
  const casos: [string, string, string][] = [
    ["src/lib/data/perfil-actions.ts", "export async function salvarMeuDocumento", "admin.from(\"profiles\").update(update)"],
    ["src/lib/data/perfil-actions.ts", "export async function salvarMinhaNotaLocacao", "admin.from(\"profiles\").update({ emite_nota_locacao"],
    ["src/lib/data/recebimento-actions.ts", "export async function salvarChavePix", ".upsert("],
    ["src/lib/data/recebimento-actions.ts", "export async function removerChavePix", ".delete()"],
  ];
  const GUARDA = /\n  if \(!\(await exigirCodigoDinheiro\((?:user|\{ id: user\.id, email: user\.email \?\? null \}), codigo, codigoConfere\)\)\) return \{ ok: false, error: MSG_CODIGO_DINHEIRO \};\n/;
  for (const [arq, ini, escrita] of casos) {
    const s = ler(arq);
    const i = s.indexOf(ini);
    assert.ok(i >= 0, ini);
    const corpo = s.slice(i, s.indexOf("\n}\n", i));
    const m = GUARDA.exec(corpo);
    assert.ok(m, `${ini}: a guarda única, na forma presa`);
    assert.ok(corpo.indexOf(escrita) > m.index, `${ini}: a guarda vem antes da escrita`);
    // Nenhum caminho que confira o código por fora da guarda.
    assert.doesNotMatch(corpo, /await codigoConfere\(/, `${ini}: sem codigoConfere direto`);
  }
  assert.ok(MSG_CODIGO_DINHEIRO.includes("Nada foi mudado"));
});
