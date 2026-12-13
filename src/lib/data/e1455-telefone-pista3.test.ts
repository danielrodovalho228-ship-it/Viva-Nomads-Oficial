/*
  E1455 — mordida da Pista 3 no #4585 (cabeça c7c5f86b3). Sobrevivente S2: a leitura do selo do telefone
  (telefone_verificacao) que FALHA tinha de dar "não verificado" — o aviso ao proprietário nunca afirma o que não
  conferiu —, mas nenhum teste a fazia falhar. Usa o arnês do autor (./e1455-pergunta-harness/loader.mjs).
  Roda: node --test src/lib/data/e1455-telefone-pista3.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("./e1455-pergunta-harness/loader.mjs", import.meta.url);
const { confiancaDoInteressado } = await import("../pergunta/servidor.ts");

const IDENT = { estado: "confirmada", texto: "", validoAte: "2027-12-31", vencidaEm: null, acao: null } as never;

function admin(tel: { data: unknown; error: unknown }) {
  const q: Record<string, unknown> = {};
  q.select = () => q;
  q.eq = () => q;
  q.maybeSingle = () => Promise.resolve(tel);
  return { from: () => q } as never;
}

test("P3-S2 — a leitura do selo do telefone falha: o telefone sai como NÃO verificado, mesmo com phone_confirmed_at", async () => {
  const conta = { id: "22222222-0000-4000-8000-000000000002", email_confirmed_at: "2026-01-01T00:00:00Z", phone_confirmed_at: "2026-01-02T00:00:00Z" };
  const c = await confiancaDoInteressado(admin({ data: null, error: { message: "falhou" } }), conta, IDENT, new Date("2026-12-12T12:00:00Z"));
  assert.equal(c.telefoneVerificado, false);
  assert.ok(!c.linhas.includes("Telefone verificado"), "o aviso não afirma o que não conferiu");
});

test("P3-S2 controlo — com o selo lido e a conta confirmada, o telefone sai verificado", async () => {
  const conta = { id: "22222222-0000-4000-8000-000000000002", email_confirmed_at: null, phone_confirmed_at: "2026-01-02T00:00:00Z" };
  const c = await confiancaDoInteressado(admin({ data: { verificado_em: "2026-01-03T00:00:00Z" }, error: null }), conta, IDENT, new Date("2026-12-12T12:00:00Z"));
  assert.equal(c.telefoneVerificado, true);
});
