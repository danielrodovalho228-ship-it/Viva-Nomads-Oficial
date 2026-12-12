import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  TEXTO_DINHEIRO_CONTEXTO,
  contratoFora,
  diaPorExtenso,
  reais,
  resumoDasCaucoes,
  textoDaProxima,
  textoDasDevolucoes,
  textoDasGuardadas,
  textoDeFora,
  textoDosPagamentos,
  textoDosRecibos,
  type CaucaoDoContrato,
} from "./dinheiro-central.ts";

/* Central, fatia 4d — Dinheiro e documentos: as contas da tela (puras) e as amarras da página e do servidor. */

const c = (o: Partial<CaucaoDoContrato> & { contratoId: string }): CaucaoDoContrato => ({
  ref: "VN-CT-" + o.contratoId.toUpperCase(),
  contas: ["morador-" + o.contratoId, "dono-" + o.contratoId],
  valor: 1000,
  saida: "2027-04-10",
  devolvida: false,
  ...o,
});

test("o resumo conta só as cauções por devolver, sem as contas de teste e as da equipe (cerca 3)", () => {
  const fora = new Set(["dono-t", "morador-e"]);
  const r = resumoDasCaucoes(
    [
      c({ contratoId: "a", valor: 4100, saida: "2027-04-10" }),
      c({ contratoId: "b", valor: 2000.5, saida: "2027-03-01" }),
      c({ contratoId: "d", valor: 900, devolvida: true }),
      c({ contratoId: "z", valor: 0 }),
      c({ contratoId: "t", valor: 5000, saida: "2027-01-01" }),
      c({ contratoId: "e", valor: 5000, saida: "2027-01-02" }),
    ],
    fora,
    "2026-12-12",
  );
  assert.deepEqual(r, { n: 2, total: 6100.5, proxima: { saida: "2027-03-01", ref: "VN-CT-B" }, porFazer: 0, atrasadas: 0, fora: 2 });
});

test("a saída já passada fica por fazer; passado o prazo da devolução, atrasada", () => {
  // Saída 01/11: a devolução vence a 01/12 (prazosDaSaida). A 12/12 está atrasada; a de 05/12 ainda não.
  const r = resumoDasCaucoes([c({ contratoId: "a", saida: "2026-11-01" }), c({ contratoId: "b", saida: "2026-12-05" }), c({ contratoId: "s", saida: null })], new Set(), "2026-12-12");
  assert.equal(r.n, 3);
  assert.equal(r.porFazer, 2);
  assert.equal(r.atrasadas, 1);
  assert.equal(r.proxima, null);
  // Saída 25/11: o parecer venceu a 02/12, mas a devolução só vence depois — por fazer, ainda não atrasada.
  const p = resumoDasCaucoes([c({ contratoId: "p", saida: "2026-11-25" })], new Set(), "2026-12-12");
  assert.deepEqual([p.porFazer, p.atrasadas], [1, 0]);
  // A saída de hoje ainda é "a mais próxima", não "por fazer".
  const h = resumoDasCaucoes([c({ contratoId: "h", saida: "2026-12-12" })], new Set(), "2026-12-12");
  assert.deepEqual([h.porFazer, h.proxima?.saida], [0, "2026-12-12"]);
});

test("um contrato sai do número se qualquer das partes estiver fora", () => {
  assert.equal(contratoFora(["x", "y"], new Set(["y"])), true);
  assert.equal(contratoFora([null, undefined, "x"], new Set(["y"])), false);
});

test("os textos da tela", () => {
  assert.equal(TEXTO_DINHEIRO_CONTEXTO, "A visão da equipe sobre o dinheiro. Quem não tem a permissão de dinheiro não vê esta tela.");
  assert.equal(reais(4100), "R$ 4.100");
  assert.equal(reais(4100.5), "R$ 4.100,50");
  assert.equal(diaPorExtenso("2027-04-10"), "10 de abril");
  assert.equal(textoDasGuardadas({ n: 1, total: 4100 }), "1 · R$ 4.100");
  assert.equal(textoDasGuardadas({ n: 0, total: 0 }), "Nenhuma");
  assert.equal(textoDaProxima({ proxima: { saida: "2027-04-10", ref: "VN-CT-1" } }), "10 de abril · VN-CT-1");
  assert.equal(textoDaProxima({ proxima: null }), "Nenhuma marcada");
  assert.deepEqual(textoDasDevolucoes({ porFazer: 0, atrasadas: 0 }), { texto: "Nenhuma atrasada", certo: true });
  assert.deepEqual(textoDasDevolucoes({ porFazer: 2, atrasadas: 0 }), { texto: "2 por fazer, nenhuma atrasada", certo: true });
  assert.deepEqual(textoDasDevolucoes({ porFazer: 3, atrasadas: 1 }), { texto: "1 atrasada, de 3 por fazer", certo: false });
  assert.equal(textoDosPagamentos(0), "Nenhum confirmado ainda");
  assert.equal(textoDosPagamentos(1), "1 confirmado");
  assert.equal(textoDosRecibos(0), "Nenhum por emitir");
  assert.equal(textoDosRecibos(2), "2 documentos que não saíram");
  assert.equal(textoDeFora(0), null);
  assert.equal(textoDeFora(1), "1 caução ficou fora (contas de teste e da equipe).");
});

test("o servidor: cauções confirmadas e não anuladas; devolvida por acerto confirmado ou pelos prazos; hoje em Brasília", () => {
  const s = readFileSync(new URL("./dinheiro-servidor.ts", import.meta.url), "utf8");
  assert.match(s, /\.eq\("tipo", "caucao"\)\s*\.eq\("confirmado_pelo_inquilino", true\)\s*\.is\("anulado_em", null\)/);
  assert.match(s, /export const ACERTOS_QUE_DEVOLVEM = \["devolvida_integral", "desconto_confirmado"\] as const;/);
  assert.match(s, /\.from\("caucao_acertos"\)\.select\("contrato_id"\)\.in\("contrato_id", ids\)\.in\("status", \[\.\.\.ACERTOS_QUE_DEVOLVEM\]\)/);
  assert.match(s, /\.from\("caucao_prazos"\)\.select\("contrato_id"\)\.in\("contrato_id", ids\)\.not\("devolvida_em", "is", null\)/);
  assert.match(s, /const inicio = instanteBRT\(hoje\);/);
  assert.match(s, /\.gte\("confirmado_em", inicio\.toISOString\(\)\)/);
  assert.match(s, /return !contratoFora\(\[c\?\.tenant_id, c\?\.properties\?\.owner_id\], fora\);/);
  assert.match(s, /if \(acertos\.error \|\| prazos\.error\) throw/);
});

test("a página: só admin; o observador vê o aviso e nada é lido; as contas de fora saem; leitura que falha não vira zero", () => {
  const p = readFileSync(new URL("../../app/(dashboard)/admin/dinheiro/page.tsx", import.meta.url), "utf8");
  const guarda = p.indexOf("if (!user || !(await ehAdmin(supabase, user.id))) notFound();");
  const obs = p.indexOf("if (await ehObservadorQa(user.id)) {");
  const leitura = p.indexOf("lerCaucoesRecebidas(admin)");
  assert.ok(guarda > 0 && obs > guarda && leitura > obs, "admin, observador, leitura — nesta ordem");
  assert.match(p, /data-testid="dinheiro-restrito"/);
  assert.match(p, /\.then\(\(teste\) => contasForaDoNumero\(admin, teste\)\)/);
  assert.match(p, /fora \? contarPagamentosDeHoje\(admin, fora, hoje\)\.catch\(\(\) => null\) : null/);
  assert.match(p, /const SEM_LEITURA = "Não foi possível ler agora.";/);
  assert.doesNotMatch(p, /<form|<button|"use client"/);
});

test("o menu: a tela entra em Números e sai da barra do observador", async () => {
  const { BARRA_ADMIN, FORA_DA_BARRA_OBSERVADOR, barraAdminPara } = await import("../../config/menu-admin.ts");
  const numeros = BARRA_ADMIN.find((g) => g.id === "admin-numeros");
  assert.ok(numeros?.filhos?.some((f) => f.href === "/admin/dinheiro" && f.rotulo === "Dinheiro e documentos"));
  assert.ok(FORA_DA_BARRA_OBSERVADOR.includes("/admin/dinheiro"));
  const obs = barraAdminPara({ observadorQa: true }).find((g) => g.id === "admin-numeros");
  assert.ok(!obs?.filhos?.some((f) => f.href === "/admin/dinheiro"));
});
