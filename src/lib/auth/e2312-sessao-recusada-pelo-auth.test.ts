/*
  ORDEM-DUET-2312 — o limite de 24 h do próprio Auth (timebox, ligado em produção e no banco de testes).
  Quem volta no dia seguinte traz um token de acesso vencido: o servidor tenta renovar, o Auth RECUSA (session_expired)
  e o cliente fica sem sessão. Antes, o proxy tratava isso como "sem sessão" e mandava para /auth?redirect=… sem o
  aviso das 24 h (lab 48680697320, T2377 B1: expired = null). Agora a recusa por tempo é a mesma saída do E1315/E1320:
  /auth?expired=1 com o destino guardado.
  Roda: node --test src/lib/auth/e2312-sessao-recusada-pelo-auth.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { recusaPorTempoNoAuth } from "./sessao-vencida.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

test("R1: a recusa do Auth por tempo (session_expired) é sessão vencida", () => {
  assert.equal(recusaPorTempoNoAuth({ code: "session_expired" }), true);
});

test("R2: qualquer outra falha (ou nenhuma) não é sessão vencida", () => {
  for (const e of [null, undefined, {}, { code: "refresh_token_not_found" }, { code: "session_not_found" }, { code: "SESSION_EXPIRED" }, { code: 1 }]) {
    assert.equal(recusaPorTempoNoAuth(e as never), false, JSON.stringify(e));
  }
});

test("R3: o proxy lê o erro do getUser e, numa rota protegida, manda a recusa por tempo para a saída das 24 h", () => {
  const proxy = fonteSemComentarios(readFileSync(new URL("../../proxy.ts", import.meta.url), "utf8"));
  assert.match(proxy, /recusaPorTempoNoAuth\(\s*erroDoUsuario\s*\)/, "o proxy consulta a recusa por tempo");
  const bloco = proxy.slice(proxy.indexOf("const isProtected"));
  assert.ok(bloco.length > 0, "o portão das rotas protegidas existe");
  const portao = bloco.slice(0, bloco.indexOf('redirectUrl.pathname = "/auth"'));
  assert.match(portao, /recusaPorTempoNoAuth\(\s*erroDoUsuario\s*\)[\s\S]*saidaPorTempo\(\s*\{\s*protegida:\s*true/, "antes da entrada simples, a saída das 24 h");
});

test("R4: a recusa por tempo só leva à entrada numa rota protegida e sem usuário (página pública segue como visitante)", () => {
  const proxy = fonteSemComentarios(readFileSync(new URL("../../proxy.ts", import.meta.url), "utf8"));
  const condicoes = [...proxy.matchAll(/if\s*\(([^{]*recusaPorTempoNoAuth\(\s*erroDoUsuario\s*\)[^{]*)\)\s*\{/g)].map((m) => m[1]);
  assert.equal(condicoes.length, 1, "um só portão consulta a recusa por tempo");
  const partes = condicoes[0].split("&&").map((p) => p.trim());
  assert.ok(partes.includes("isProtected"), `o portão exige a rota protegida: ${condicoes[0]}`);
  assert.ok(partes.includes("!user"), `o portão exige a falta de usuário: ${condicoes[0]}`);
  assert.ok(!/\|\|/.test(condicoes[0]), `o portão não abre por outra via: ${condicoes[0]}`);
});
