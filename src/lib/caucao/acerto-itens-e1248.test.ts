/*
  §39(3) — a tela 6 do acerto na máquina da devolução da E1248: cada desconto aponta para um item da vistoria de saída.
  Trava pura da regra (regraDosItensDoDesconto) e das linhas do termo (linhasDosItensRetidos).
  Roda: node --test src/lib/caucao/acerto-itens-e1248.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  MSG_DESCONTO_SEM_ITEM,
  MSG_ITEM_FORA_DA_VISTORIA,
  MSG_ITEM_SEM_FOTO,
  MSG_ITEM_REPETIDO,
  MSG_VALOR_DO_ITEM,
  MSG_SOMA_DOS_DESCONTOS,
  MSG_ITENS_SEM_DESCONTO,
  TITULO_ITENS_RETIDOS,
  regraDosItensDoDesconto,
  linhasDosItensRetidos,
} from "./acerto-itens-e1248.ts";

const SAIDA = [
  { id: "i1", comodo: "Sala", descricao: "Sofá rasgado", temFoto: true },
  { id: "i2", comodo: "Cozinha", descricao: "Vidro do forno partido", temFoto: true },
  { id: "i3", comodo: "Quarto", descricao: "Parede riscada", temFoto: false },
];

test("R1. devolução integral sem itens: passa, sem itens", () => {
  assert.deepEqual(regraDosItensDoDesconto({ caucaoTotal: 3200, valor: 3200, itens: [], itensDaSaida: SAIDA }), { ok: true, itens: [] });
});

test("R2. desconto sem item é recusado (o coração do §39(3))", () => {
  assert.deepEqual(regraDosItensDoDesconto({ caucaoTotal: 3200, valor: 3000, itens: [], itensDaSaida: SAIDA }), { ok: false, error: MSG_DESCONTO_SEM_ITEM });
  assert.deepEqual(regraDosItensDoDesconto({ caucaoTotal: 3200, valor: 3000, itens: undefined, itensDaSaida: SAIDA }), { ok: false, error: MSG_DESCONTO_SEM_ITEM });
});

test("R3. desconto sem vistoria de saída: recusado (não há item para apontar)", () => {
  assert.deepEqual(regraDosItensDoDesconto({ caucaoTotal: 3200, valor: 3000, itens: [{ itemId: "i1", valor: 200 }], itensDaSaida: [] }), { ok: false, error: MSG_ITEM_FORA_DA_VISTORIA });
});

test("R4. item que não é da vistoria de saída deste contrato: recusado", () => {
  assert.deepEqual(regraDosItensDoDesconto({ caucaoTotal: 3200, valor: 3000, itens: [{ itemId: "outro", valor: 200 }], itensDaSaida: SAIDA }), { ok: false, error: MSG_ITEM_FORA_DA_VISTORIA });
});

test("R5. item sem a foto da saída: recusado (sem foto, não há desconto)", () => {
  assert.deepEqual(regraDosItensDoDesconto({ caucaoTotal: 3200, valor: 3000, itens: [{ itemId: "i3", valor: 200 }], itensDaSaida: SAIDA }), { ok: false, error: MSG_ITEM_SEM_FOTO });
});

test("R6. o mesmo item duas vezes: recusado", () => {
  assert.deepEqual(
    regraDosItensDoDesconto({ caucaoTotal: 3200, valor: 3000, itens: [{ itemId: "i1", valor: 100 }, { itemId: "i1", valor: 100 }], itensDaSaida: SAIDA }),
    { ok: false, error: MSG_ITEM_REPETIDO },
  );
});

test("R7. valor do item zero, negativo ou não número: recusado", () => {
  for (const v of [0, -10, Number.NaN]) {
    assert.deepEqual(regraDosItensDoDesconto({ caucaoTotal: 3200, valor: 3200 - 0, itens: [{ itemId: "i1", valor: v }], itensDaSaida: SAIDA }).ok, false, String(v));
    assert.deepEqual(regraDosItensDoDesconto({ caucaoTotal: 3200, valor: 3000, itens: [{ itemId: "i1", valor: v }], itensDaSaida: SAIDA }), { ok: false, error: MSG_VALOR_DO_ITEM }, String(v));
  }
});

test("R8. a soma dos itens tem de ser a caução menos o devolvido, ao centavo", () => {
  assert.deepEqual(regraDosItensDoDesconto({ caucaoTotal: 3200, valor: 3000, itens: [{ itemId: "i1", valor: 150 }], itensDaSaida: SAIDA }), { ok: false, error: MSG_SOMA_DOS_DESCONTOS });
  assert.deepEqual(regraDosItensDoDesconto({ caucaoTotal: 3200, valor: 3000, itens: [{ itemId: "i1", valor: 199.99 }], itensDaSaida: SAIDA }), { ok: false, error: MSG_SOMA_DOS_DESCONTOS });
  assert.deepEqual(
    regraDosItensDoDesconto({ caucaoTotal: 3200, valor: 2899.9, itens: [{ itemId: "i1", valor: 150.05 }, { itemId: "i2", valor: 150.05 }], itensDaSaida: SAIDA }),
    { ok: true, itens: [{ itemId: "i1", valor: 150.05 }, { itemId: "i2", valor: 150.05 }] },
  );
});

test("R9. devolução integral com itens: recusada (sem desconto, nada se retém)", () => {
  assert.deepEqual(regraDosItensDoDesconto({ caucaoTotal: 3200, valor: 3200, itens: [{ itemId: "i1", valor: 100 }], itensDaSaida: SAIDA }), { ok: false, error: MSG_ITENS_SEM_DESCONTO });
});

test("R10. caução retida por inteiro (devolvido zero): os itens somam a caução", () => {
  assert.deepEqual(regraDosItensDoDesconto({ caucaoTotal: 300, valor: 0, itens: [{ itemId: "i1", valor: 300 }], itensDaSaida: SAIDA }), { ok: true, itens: [{ itemId: "i1", valor: 300 }] });
});

test("T1. o termo lista os itens retidos: cômodo, descrição e valor, pela ordem dada", () => {
  assert.equal(TITULO_ITENS_RETIDOS, "Itens retidos, da vistoria de saída:");
  assert.deepEqual(
    linhasDosItensRetidos([
      { comodo: "Sala", descricao: "Sofá rasgado", valor: 150.05 },
      { comodo: "Cozinha", descricao: "Vidro do forno partido", valor: 50 },
    ]),
    ["Sala — Sofá rasgado: R$ 150,05", "Cozinha — Vidro do forno partido: R$ 50,00"],
  );
  assert.deepEqual(linhasDosItensRetidos([]), []);
});

test("F1. o formulário do dono: a linha da soma diz o desconto a apontar e o apontado", async () => {
  const { linhaDaSomaDosItens } = await import("./acerto-itens-e1248.ts");
  assert.equal(linhaDaSomaDosItens({ caucaoTotal: 3200, valor: 3000, itens: [150, null, 0] }), "Desconto a apontar: R$ 200,00 · apontado nos itens: R$ 150,00");
});

test("F2. na fonte: o formulário mostra só os itens com foto e manda os itens com valor ao registro", async () => {
  const { readFileSync } = await import("node:fs");
  const c = readFileSync(new URL("../../components/documentos/documentos-contrato.tsx", import.meta.url), "utf8");
  const f = c.slice(c.indexOf("export function DevolucaoCaucaoDono("), c.indexOf("export function DevolucaoCaucaoInquilino("));
  assert.match(f, /itensDaSaida\s*\.filter\(\(i\) => i\.temFoto\)\s*\.map\(/);
  assert.match(f, /registrarDevolucaoCaucao\(\{ contratoId, valorDevolvido: Number\(valor\), dataDevolucao: data, meio, itens: itensDoDesconto \}\)/);
  assert.match(f, /Object\.entries\(descontos\)\.filter\(\(\[, v\]\) => v != null && v > 0\)/);
  const cc = readFileSync(new URL("../../app/(dashboard)/dashboard/contratos/contratos-client.tsx", import.meta.url), "utf8");
  assert.match(cc, /itensDaSaida=\{extra\.itensDaSaida\}/);
});
