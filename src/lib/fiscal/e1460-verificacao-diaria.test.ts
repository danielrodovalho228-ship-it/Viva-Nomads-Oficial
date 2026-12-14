/*
  E1460 fatia 1 — o documento do pagamento confirmado nunca fica por fazer (ordem de construção, classe B). Cadeado 1:
  "pagamento confirmado sem documento falha a verificação diária". Corre o módulo REAL da emissão no arnês
  e1460-harness (o banco falso de src/lib/testes/banco-falso.ts; o PDF, o registo e o e-mail são dublês).
   V1 a leitura dos confirmados sem documento não pára nos 500 mais antigos (antes, depois do 500.º pagamento com
      documento, um pagamento novo sem documento nunca aparecia);
   V2 a verificação só apanha o confirmado há MAIS de 1 hora (o da última hora ainda está a ser gerado depois da resposta);
   V3 o cadeado: confirmado há mais de 1 hora e sem documento → a verificação tenta outra vez; se continuar sem documento,
      a verificação FALHA (ok: false, com a contagem); com o documento gerado, passa;
   V4 leitura que falha nunca passa a verificação;
   V5 a confirmação e o pedido do documento: a confirmação grava-se primeiro e a geração corre depois da resposta, sem a
      poder desfazer; a rota diária está no vercel.json e chama a verificação.
  Roda: node --test src/lib/fiscal/e1460-verificacao-diaria.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./e1460-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { pagamentosConfirmadosSemDocumento } = await import("./emitir.ts");
// O módulo da verificação é novo: sem ele (o código de antes), V2–V4 falham.
const verif = (await import("./verificacao-diaria.ts").catch(() => null)) as typeof import("./verificacao-diaria.ts") | null;
const sem = () => assert.fail("a verificação diária dos documentos não existe");
const verificarDocumentosDosPagamentos = verif?.verificarDocumentosDosPagamentos ?? sem;

type Linha = Record<string, unknown>;
const AGORA = new Date("2026-12-12T15:00:00Z");
const HORA = 3_600_000;
const ha = (ms: number) => new Date(AGORA.getTime() - ms).toISOString();
const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

/** n pagamentos confirmados, do mais antigo para o mais novo; `comDoc` diz quais já têm documento. */
function banco(n: number, comDoc: (i: number) => boolean, confirmadoHa: (i: number) => number = (i) => (n - i + 2) * HORA) {
  const pagamentos: Linha[] = [];
  const docs: Linha[] = [];
  for (let i = 0; i < n; i++) {
    pagamentos.push({ id: id(i), confirmado_pelo_inquilino: true, anulado_em: null, confirmado_em: ha(confirmadoHa(i)) });
    if (comDoc(i)) docs.push({ id: `doc-${i}`, pagamento_id: id(i), tipo: "recibo_aluguel" });
  }
  return criarBanco({ pagamentos_bloco: pagamentos, documentos_fiscais: docs });
}

test("V1 os confirmados sem documento depois dos 500 mais antigos aparecem (antes ficavam de fora para sempre)", async () => {
  const db = banco(620, (i) => i < 600);
  const ids = await pagamentosConfirmadosSemDocumento(db.admin as never, 50);
  assert.equal(ids.length, 20, "os 20 sem documento, todos depois do 500.º");
  assert.equal(ids[0], id(600));
});

test("V1b o limite continua a valer e a ordem é do mais antigo", async () => {
  const db = banco(30, (i) => i % 2 === 0);
  const ids = await pagamentosConfirmadosSemDocumento(db.admin as never, 5);
  assert.deepEqual(ids, [id(1), id(3), id(5), id(7), id(9)]);
});

test("V2 só o confirmado há mais de 1 hora entra na verificação", async () => {
  const minutos = [30, 59, 61, 120];
  const db = banco(4, () => false, (i) => minutos[i] * 60_000);
  const tentados: string[] = [];
  const r = await verificarDocumentosDosPagamentos(db.admin as never, AGORA, async (pid: string) => (tentados.push(pid), { ok: true }));
  assert.deepEqual(tentados, [id(2), id(3)], "61 e 120 minutos; 30 e 59 ainda não");
  assert.equal(r.encontrados, 2);
});

test("V3 cadeado: confirmado sem documento há mais de 1 hora e a nova tentativa falha → a verificação FALHA", async () => {
  const db = banco(3, (i) => i === 0);
  const r = await verificarDocumentosDosPagamentos(db.admin as never, AGORA, async () => ({ ok: false, motivo: "falha" }));
  assert.equal(r.ok, false);
  assert.equal(r.encontrados, 2);
  assert.equal(r.semDocumento, 2);
  assert.equal(r.emitidos, 0);
});

test("V3b a nova tentativa gera o documento → a verificação passa", async () => {
  const db = banco(3, (i) => i === 0);
  const r = await verificarDocumentosDosPagamentos(db.admin as never, AGORA, async () => ({ ok: true }));
  assert.equal(r.ok, true);
  assert.equal(r.emitidos, 2);
  assert.equal(r.semDocumento, 0);
});

test("V3c nada por fazer → passa; uma tentativa que lança conta como sem documento (não pára as outras)", async () => {
  assert.equal((await verificarDocumentosDosPagamentos(banco(2, () => true).admin as never, AGORA, async () => ({ ok: true }))).ok, true);
  const db = banco(3, () => false);
  let n = 0;
  const r = await verificarDocumentosDosPagamentos(db.admin as never, AGORA, async () => {
    if (n++ === 0) throw new Error("rede");
    return { ok: true };
  });
  assert.equal(r.ok, false);
  assert.equal(r.semDocumento, 1);
  assert.equal(r.emitidos, 2);
});

test("V4 leitura que falha nunca passa a verificação", async () => {
  for (const tabela of ["pagamentos_bloco", "documentos_fiscais"]) {
    const db = banco(3, () => false);
    db.falhas.add(`${tabela}:select`);
    const tentados: string[] = [];
    const r = await verificarDocumentosDosPagamentos(db.admin as never, AGORA, async (pid: string) => (tentados.push(pid), { ok: true }));
    assert.equal(r.ok, false, tabela);
    assert.ok(r.erro, tabela);
    assert.equal(tentados.length, 0, tabela);
  }
});

test("V5 a confirmação grava-se antes e a geração corre depois da resposta; a rota diária existe e chama a verificação", () => {
  const acoes = readFileSync("src/lib/data/contratos-actions.ts", "utf8");
  const conf = acoes.slice(acoes.indexOf("export async function confirmarPagamento"));
  const corpo = conf.slice(0, conf.indexOf("\n}\n"));
  assert.ok(corpo.indexOf(".update({ confirmado_pelo_inquilino: true })") < corpo.indexOf("after(() => emitirDoPagamentoComRegistro(pagamentoId))"));
  assert.match(corpo, /after\(\(\) => emitirDoPagamentoComRegistro\(pagamentoId\)\);\s*return \{ ok: true, id: pagamentoId \};/);
  const crons = JSON.parse(readFileSync("vercel.json", "utf8")).crons as { path: string; schedule: string }[];
  const c = crons.filter((x) => x.path === "/api/cron/documentos-pagamentos");
  assert.equal(c.length, 1);
  assert.match(c[0].schedule, /^\d+ \d+ \* \* \*$/, "uma vez por dia");
  const rota = readFileSync("src/app/api/cron/documentos-pagamentos/route.ts", "utf8");
  assert.match(rota, /verificarDocumentosDosPagamentos\(admin, /);
  assert.match(rota, /Bearer \$\{segredo\}/);
  assert.match(rota, /status: r\.ok \? 200 : 500/);
});
