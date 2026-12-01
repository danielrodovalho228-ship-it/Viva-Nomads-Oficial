/*
  E1284 (ORDENS-DUET 1585, 1604 e 1605) — o pagamento só depois das duas assinaturas.
  A recusa vive na política da base de dados (0379, provada executada na t1832); a ação recusa ANTES de inserir, com a
  frase literal, e a mesma frase se a base recusar numa corrida (42501). A tela troca o botão de registar pela frase.
    E1  a frase, literal; a regra pura (as duas assinaturas, nenhuma a menos);
    E2  sem nenhuma, só a do dono ou só a do morador: a ação recusa com a frase e não grava nada;
    E3  com as duas: grava (o valor mensal e a caução);
    E4  a caução também é recusada sem as duas;
    E5  a leitura das assinaturas falha: não grava (falha fechado);
    E6  a base recusa pela política numa corrida (42501): a mesma frase;
    E7  a tela: sem as duas, a frase no lugar do botão, nos três sítios do registo; a vista do contrato traz a regra.
  Corre a ação REAL (marcarPagamentoRecebido) com o Supabase falso (harness ./e1072-teto-harness/loader.mjs).
  Roda: node --test src/lib/data/e1284-pagamento-so-assinado.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./e1072-teto-harness/loader.mjs", import.meta.url);
const { marcarPagamentoRecebido } = await import("./contratos-actions.ts");
const { MSG_PAGAMENTO_SO_ASSINADO, assinadoPelasDuas } = (await import("../pagamento-assinado.ts")) as typeof import("../pagamento-assinado.ts");
const { fonteSemComentarios } = (await import("../fonte-sem-comentarios.ts")) as typeof import("../fonte-sem-comentarios.ts");

const CONTRATO = "11111111-2222-4333-8444-555555555555";
const BLOCO = "aaaaaaaa-0000-4000-8000-000000000001";
const ESPERADO = { aluguel: 2583.33, contas: 0, limpeza: 0, total: 2583.33 };
const g = globalThis as unknown as { __e1072Sessao: unknown; __e1072Admin: unknown; __e1072Esperado: unknown };
const ASSINOU = "2026-12-01T10:00:00Z";

type Assinaturas = { dono: boolean; morador: boolean };
function sessao(a: Assinaturas, o: { leituraFalha?: boolean; insertErro?: { code: string; message: string } } = {}) {
  const inseridos: Record<string, unknown>[] = [];
  const contrato = {
    id: CONTRATO,
    prazo_total_dias: 31,
    assinado_proprietario_em: a.dono ? ASSINOU : null,
    assinado_inquilino_em: a.morador ? ASSINOU : null,
    contrato_blocos: [{ id: BLOCO, numero_bloco: 1, meses: 1, inicio: "2026-12-20", fim: "2027-01-19", valor: 2583.33, caucao: 2400 }],
  };
  const s = {
    inseridos,
    auth: { getUser: async () => ({ data: { user: { id: "dono-1" } } }) },
    from(tabela: string) {
      const b: Record<string, unknown> = {};
      const resposta =
        tabela === "pagamentos_bloco"
          ? { data: [], error: null }
          : tabela === "contratos"
            ? o.leituraFalha
              ? { data: null, error: { message: "falha de leitura", code: "XX000" } }
              : { data: contrato, error: null }
            : { data: null, error: { message: tabela } };
      for (const m of ["select", "eq", "is", "in", "order"]) b[m] = () => b;
      b.maybeSingle = async () => resposta;
      b.single = async () => (o.insertErro ? { data: null, error: o.insertErro } : { data: { id: "novo-1" }, error: null });
      b.insert = (linha: Record<string, unknown>) => (inseridos.push(linha), b);
      b.then = (ok: (v: unknown) => unknown, ko?: (e: unknown) => unknown) => Promise.resolve(resposta).then(ok, ko);
      return b;
    },
  };
  return s;
}
const aluguel = { blocoId: BLOCO, contratoId: CONTRATO, tipo: "aluguel" as const, valor: 2583.33, dataPagamento: "2026-12-20" };
const caucao = { blocoId: BLOCO, contratoId: CONTRATO, tipo: "caucao" as const, valor: 2400, dataPagamento: "2026-12-20" };

beforeEach(() => {
  g.__e1072Admin = {};
  g.__e1072Esperado = ESPERADO;
});

test("E1 — a frase, literal; a regra pura pede as duas assinaturas", () => {
  assert.equal(MSG_PAGAMENTO_SO_ASSINADO, "O pagamento só pode ser registrado depois de o contrato ser assinado pelas duas partes.");
  assert.equal(assinadoPelasDuas({ assinado_proprietario_em: ASSINOU, assinado_inquilino_em: ASSINOU }), true);
  assert.equal(assinadoPelasDuas({ assinado_proprietario_em: ASSINOU, assinado_inquilino_em: null }), false);
  assert.equal(assinadoPelasDuas({ assinado_proprietario_em: null, assinado_inquilino_em: ASSINOU }), false);
  assert.equal(assinadoPelasDuas({ assinado_proprietario_em: null, assinado_inquilino_em: null }), false);
  assert.equal(assinadoPelasDuas(null), false);
});

test("E2 — sem as duas assinaturas, a ação recusa com a frase e não grava nada", async () => {
  for (const a of [{ dono: false, morador: false }, { dono: true, morador: false }, { dono: false, morador: true }]) {
    const s = sessao(a);
    g.__e1072Sessao = s;
    const r = await marcarPagamentoRecebido(aluguel);
    assert.deepEqual(r, { ok: false, error: MSG_PAGAMENTO_SO_ASSINADO }, JSON.stringify(a));
    assert.equal(s.inseridos.length, 0, JSON.stringify(a));
  }
});

test("E3 — com as duas assinaturas, o valor mensal e a caução gravam", async () => {
  for (const input of [aluguel, caucao]) {
    const s = sessao({ dono: true, morador: true });
    g.__e1072Sessao = s;
    const r = await marcarPagamentoRecebido(input);
    assert.equal(r.ok, true, `${input.tipo}: ${JSON.stringify(r)}`);
    assert.equal(s.inseridos.length, 1, input.tipo);
  }
});

test("E4 — a caução também é recusada sem as duas assinaturas", async () => {
  const s = sessao({ dono: true, morador: false });
  g.__e1072Sessao = s;
  assert.deepEqual(await marcarPagamentoRecebido(caucao), { ok: false, error: MSG_PAGAMENTO_SO_ASSINADO });
  assert.equal(s.inseridos.length, 0);
});

test("E5 — a leitura das assinaturas falha: não grava", async () => {
  const s = sessao({ dono: true, morador: true }, { leituraFalha: true });
  g.__e1072Sessao = s;
  const r = await marcarPagamentoRecebido(aluguel);
  assert.equal(r.ok, false);
  // Apertado depois do produto (mutante "ignora a falha de leitura"): a falha diz que falhou, não que falta assinar.
  assert.notEqual(r.ok === false && r.error, MSG_PAGAMENTO_SO_ASSINADO);
  assert.equal(s.inseridos.length, 0);
});

test("E6 — a base recusa pela política numa corrida (42501): a mesma frase", async () => {
  const s = sessao({ dono: true, morador: true }, { insertErro: { code: "42501", message: 'new row violates row-level security policy for table "pagamentos_bloco"' } });
  g.__e1072Sessao = s;
  assert.deepEqual(await marcarPagamentoRecebido(aluguel), { ok: false, error: MSG_PAGAMENTO_SO_ASSINADO });
});

test("E7 — a tela: sem as duas assinaturas, a frase no lugar do botão; a vista do contrato traz a regra", () => {
  const tela = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/contratos/contratos-client.tsx", "utf8"));
  const i = tela.indexOf("function RegistrarRecebimento(");
  const corpo = tela.slice(i, tela.indexOf("\nfunction ", i + 10));
  const frase = corpo.search(/if \(!assinadoPelasDuas\) \{?\s*return \(?\s*<p[^>]*data-testid="pagamento-so-assinado"[^>]*>\s*\{MSG_PAGAMENTO_SO_ASSINADO\}/);
  const botao = corpo.indexOf('data-testid={tipo === "caucao" ? "registrar-caucao" : "registrar-recebimento"}');
  assert.ok(frase > 0, "a frase sem as duas assinaturas");
  assert.ok(botao > frase, "antes do botão de registar");
  // Corrigida depois do produto (declarada): o uso vai até ao "/>" (um ">" dentro de uma expressão cortava-o).
  const usos = tela.match(/<RegistrarRecebimento\b[\s\S]*?\/>/g) ?? [];
  assert.equal(usos.length, 3, "os três sítios do registo");
  for (const u of usos) assert.match(u, /assinadoPelasDuas=\{(contrato\.assinadoPelasDuas|assinadoPelasDuas)\}/, "cada sítio passa a regra");
  // Apertado depois do produto (mutante "BlocoRow recebe sempre true"): a linha do bloco recebe a regra do contrato.
  const linha = tela.match(/<BlocoRow\b[\s\S]*?\/>/g) ?? [];
  assert.equal(linha.length, 1);
  assert.match(linha[0], /assinadoPelasDuas=\{contrato\.assinadoPelasDuas\}/);
  const acoes = fonteSemComentarios(readFileSync("src/lib/data/contratos-actions.ts", "utf8"));
  assert.match(acoes, /assinadoPelasDuas: assinadoPelasDuas\(c as \{ assinado_proprietario_em\?: string \| null; assinado_inquilino_em\?: string \| null \}\)/);
});
