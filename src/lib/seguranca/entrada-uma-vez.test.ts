import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHAVE_ENTRADA_REGISTADA, entradaPorRegistar, sessaoIdNoNavegador } from "./entrada-uma-vez.ts";

/*
  Cura do lab-critico do #4714 (junção da cadeia de Segurança). O supabase-js emite SIGNED_IN também quando RESTAURA a
  sessão guardada (a cada carga de página e a cada volta à aba: _recoverAndRefresh), não só no login. O auth-provider
  chamava registrarEntrada() em todo SIGNED_IN: uma ação de servidor (minhas_sessoes + leituras e escritas com a chave de
  serviço) em cada página de quem tem sessão. Agora regista uma vez por sessão neste navegador.
*/
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const UUID = "3f2a9c1e-8b7d-4e6f-a5c4-1d2e3f4a5b6c";
const token = (payload: unknown) => `h.${Buffer.from(JSON.stringify(payload)).toString("base64url")}.s`;

test("EU-1: o session_id sai do token de acesso; só um UUID vale; lixo dá null", () => {
  assert.equal(sessaoIdNoNavegador(token({ session_id: UUID })), UUID);
  // base64url de verdade (com - e _ no meio): o token do Auth não é base64 simples.
  const urlSafe = token({ session_id: UUID, x: "~~~>>>???" });
  assert.match(urlSafe.split(".")[1], /[-_]/);
  assert.equal(sessaoIdNoNavegador(urlSafe), UUID);
  assert.equal(sessaoIdNoNavegador(token({ session_id: "nao-e-uuid" })), null);
  assert.equal(sessaoIdNoNavegador(token({})), null);
  assert.equal(sessaoIdNoNavegador("lixo"), null);
  assert.equal(sessaoIdNoNavegador(undefined), null);
});

test("EU-2: regista uma sessão nova; não repete a mesma sessão (carga de página, volta à aba)", () => {
  assert.equal(entradaPorRegistar(UUID, null), true);
  assert.equal(entradaPorRegistar(UUID, "outra-sessao"), true);
  assert.equal(entradaPorRegistar(UUID, UUID), false);
});

test("EU-3: sem session_id legível, não há como deduplicar: regista (o servidor é idempotente)", () => {
  assert.equal(entradaPorRegistar(null, UUID), true);
  assert.equal(entradaPorRegistar(null, null), true);
});

test("EU-4: o auth-provider só chama registrarEntrada quando entradaPorRegistar deixa, e guarda a sessão registada", () => {
  const a = ler("components/auth-provider.tsx");
  assert.doesNotMatch(a, /if \(event === "SIGNED_IN"\) void registrarEntrada\(\)/);
  assert.match(a, /entradaPorRegistar\(sid, ultima\)/);
  assert.match(a, /localStorage\.setItem\(CHAVE_ENTRADA_REGISTADA, sid\)/);
  assert.equal(CHAVE_ENTRADA_REGISTADA, "vn-entrada-registada");
});
