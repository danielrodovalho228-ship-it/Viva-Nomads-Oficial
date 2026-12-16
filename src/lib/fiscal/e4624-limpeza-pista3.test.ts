/*
  Pista 3 — mordida do #4624 (E1460 fatia 4: a limpeza de preparação numa linha própria do recibo). Os mutantes que os
  testes L1–L5 deixavam vivos:
   P3-R1 só o rótulo FIXO "Limpeza de preparação" é a limpeza; um rótulo antigo livre ("Limpeza final") fica na sua linha;
   P3-R2 a soma da limpeza guarda os centavos (100,15 + 150,20 = 250,35), não arredonda ao real.
  Roda: node --test src/lib/fiscal/e4624-limpeza-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { conteudoDocumento, type DadosDocumento } from "./documento.ts";
import { ROTULO_LIMPEZA } from "../pagamento-componentes.ts";

const BASE: DadosDocumento = {
  tipo: "recibo_aluguel",
  numero: "REC-2026-000002",
  emitidoEm: "2026-10-06T15:00:00Z",
  locador: { nome: "Dono Um", doc: "123.456.789-00" },
  locatario: { nome: "Inquilina Dois", doc: "987.654.321-00" },
  imovelEndereco: "Rua das Flores 123, Uberlândia",
  contratoRef: "CT-F4000002",
  periodoInicio: "2026-10-01",
  periodoFim: "2026-11-30",
  valor: 3000,
  encargos: [],
  dataPagamento: "2026-10-05",
  forma: "pix",
  conferirUrl: "https://vivanomads.com.br/conferir/y",
};
const recibo = (encargos: { rotulo: string; valor: number }[]) => conteudoDocumento({ ...BASE, encargos });

test("P3-R1 um rótulo livre parecido com a limpeza fica na sua linha e conta como encargo", () => {
  const r = recibo([{ rotulo: "Limpeza final", valor: 80 }, { rotulo: ROTULO_LIMPEZA, valor: 250 }]);
  assert.deepEqual(r.quadro.find(([l]) => l === "Limpeza final"), ["Limpeza final", "R$ 80,00"]);
  assert.deepEqual(r.quadro.find(([l]) => l === ROTULO_LIMPEZA), [ROTULO_LIMPEZA, "R$ 250,00"]);
  assert.match(r.corpo[0], /referente ao aluguel, aos encargos e à limpeza de preparação do imóvel acima/);
  const so = recibo([{ rotulo: "Limpeza final", valor: 80 }]);
  assert.ok(!so.quadro.some(([l]) => l === ROTULO_LIMPEZA));
  assert.match(so.corpo[0], /referente ao aluguel e encargos do imóvel acima/);
});

test("P3-R2 a soma da limpeza guarda os centavos", () => {
  const q = recibo([{ rotulo: ROTULO_LIMPEZA, valor: 100.15 }, { rotulo: ROTULO_LIMPEZA, valor: 150.2 }]).quadro;
  assert.deepEqual(q.find(([l]) => l === ROTULO_LIMPEZA), [ROTULO_LIMPEZA, "R$ 250,35"]);
  assert.deepEqual(q.find(([l]) => l === "Total"), ["Total", "R$ 3.250,35"]);
});
