/*
  E1460 fatia 4 — a limpeza do contrato numa linha própria do MESMO recibo, e os valores sempre os congelados do
  contrato (os do registro, conferidos no registro contra o contrato), nunca os actuais do anúncio.
  Roda: node --test src/lib/fiscal/e1460-f4-limpeza-linha.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { conteudoDocumento, type DadosDocumento } from "./documento.ts";
import { ROTULO_CONTAS, ROTULO_LIMPEZA } from "../pagamento-componentes.ts";

const BASE: DadosDocumento = {
  tipo: "recibo_aluguel",
  numero: "REC-2026-000001",
  emitidoEm: "2026-10-06T15:00:00Z",
  locador: { nome: "Dono Um", doc: "123.456.789-00" },
  locatario: { nome: "Inquilina Dois", doc: "987.654.321-00" },
  imovelEndereco: "Rua das Flores 123, Uberlândia",
  contratoRef: "CT-F4000000",
  periodoInicio: "2026-10-01",
  periodoFim: "2026-11-30",
  valor: 3000,
  encargos: [],
  dataPagamento: "2026-10-05",
  forma: "pix",
  conferirUrl: "https://vivanomads.com.br/conferir/x",
};

const recibo = (encargos: { rotulo: string; valor: number }[]) => conteudoDocumento({ ...BASE, encargos });
const linhas = (encargos: { rotulo: string; valor: number }[]) => recibo(encargos).quadro.map(([r]) => r);

test("L1 a limpeza de preparação sai numa linha própria do mesmo recibo, depois dos outros encargos e antes do total", () => {
  const q = recibo([
    { rotulo: ROTULO_LIMPEZA, valor: 250 },
    { rotulo: ROTULO_CONTAS, valor: 400 },
  ]).quadro;
  const l = q.map(([r]) => r);
  assert.deepEqual(l.slice(-5), ["Aluguel", ROTULO_CONTAS, ROTULO_LIMPEZA, "Total", "Pago em"]);
  assert.deepEqual(q.find(([r]) => r === ROTULO_LIMPEZA), [ROTULO_LIMPEZA, "R$ 250,00"]);
  assert.deepEqual(q.find(([r]) => r === "Total"), ["Total", "R$ 3.650,00"]);
});

test("L2 várias linhas de limpeza no mesmo registro viram UMA linha (a soma); o total não muda", () => {
  const q = recibo([
    { rotulo: ROTULO_LIMPEZA, valor: 100 },
    { rotulo: ROTULO_CONTAS, valor: 400 },
    { rotulo: ROTULO_LIMPEZA, valor: 150 },
  ]).quadro;
  assert.equal(q.filter(([r]) => r === ROTULO_LIMPEZA).length, 1);
  assert.deepEqual(q.find(([r]) => r === ROTULO_LIMPEZA), [ROTULO_LIMPEZA, "R$ 250,00"]);
  assert.deepEqual(q.find(([r]) => r === "Total"), ["Total", "R$ 3.650,00"]);
});

test("L3 a declaração nomeia a limpeza de preparação quando ela está no recibo", () => {
  assert.match(recibo([{ rotulo: ROTULO_LIMPEZA, valor: 250 }]).corpo[0], /referente ao aluguel e à limpeza de preparação do imóvel acima/);
  assert.match(recibo([{ rotulo: ROTULO_CONTAS, valor: 400 }, { rotulo: ROTULO_LIMPEZA, valor: 250 }]).corpo[0], /referente ao aluguel, aos encargos e à limpeza de preparação do imóvel acima/);
  // Sem limpeza, a frase de hoje fica igual (o E1232 guarda-a).
  assert.match(recibo([{ rotulo: "Condomínio", valor: 450 }]).corpo[0], /referente ao aluguel e encargos do imóvel acima/);
  assert.match(recibo([]).corpo[0], /referente ao aluguel do imóvel acima/);
});

test("L4 sem limpeza o recibo não ganha a linha; os outros encargos ficam com o seu rótulo", () => {
  assert.ok(!linhas([{ rotulo: ROTULO_CONTAS, valor: 400 }]).includes(ROTULO_LIMPEZA));
  assert.ok(linhas([{ rotulo: "Condomínio", valor: 450 }]).includes("Condomínio"));
});

test("L5 a emissão não lê preço nenhum do anúncio: os valores vêm do registro do pagamento e do contrato", () => {
  const fonte = readFileSync("src/lib/fiscal/emitir.ts", "utf8");
  const selects = [...fonte.matchAll(/properties!?\w*\(([^)]*)\)/g)].map((m) => m[1]);
  assert.ok(selects.length > 0);
  for (const s of selects) assert.doesNotMatch(s, /monthly_price|prep_fee|condo_fee|limpeza_estadia|utilities_estimate/, s);
  const emitirDoPagamento = fonte.slice(fonte.indexOf("export async function emitirDoPagamento"), fonte.indexOf("export async function", fonte.indexOf("export async function emitirDoPagamento") + 10));
  assert.match(emitirDoPagamento, /valor: Number\(pg\.valor\)/);
  assert.match(emitirDoPagamento, /contratos\(aluguel_mensal, prazo_total_dias\)/);
});
