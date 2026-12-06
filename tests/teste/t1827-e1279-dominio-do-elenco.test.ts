/*
  t1827 — E1279: no site de testes a entrada por código recusava os e-mails do próprio elenco. A guarda de domínio da
  rota do código (dominioBarrado) só abria excepção, com as integrações simuladas, para o domínio do laboratório, e
  recusava @teste.vivanomads.test ANTES de o caminho do cadastro fechado ser chamado.
    (1) com as simuladas ligadas, o domínio de testes não é barrado;
    (2) com as simuladas desligadas (produção: a recusa V1 do build impede-as), continua barrado;
    (3) no caminho da rota real: com as simuladas e o cadastro fechado, um e-mail do elenco passa a barreira e chega
        ao código simulado (o código sai para a conta existente);
    (D9) a excepção cobre exactamente os domínios simulados: outro .test continua barrado, com as simuladas ligadas;
    (lista única) a excepção e o resolvedor do laboratório lêem a MESMA lista de domínios simulados.
  Roda: node --test tests/teste/t1827-e1279-dominio-do-elenco.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { dominioBarrado, DOMINIOS_SIMULADOS, DOMINIO_LAB } from "../../src/lib/email-dominio.ts";
import { DOMINIOS_LAB_COM_MX } from "../../src/lib/email-dominio-dns.ts";
import { DOMINIO_TESTE } from "../../src/lib/auth/cadastro-fechado.ts";

register(pathToFileURL("tests/teste/e1279-harness/loader.mjs"));

const ELENCO = `equipe.decide@${DOMINIO_TESTE}`;

test("(1) com as integrações simuladas ligadas, o domínio de testes não é barrado", () => {
  assert.equal(DOMINIO_TESTE, "teste.vivanomads.test");
  assert.equal(dominioBarrado(DOMINIO_TESTE, true), false);
  assert.equal(dominioBarrado("TESTE.VivaNomads.test", true), false, "sem maiúsculas");
});

test("(2) com as integrações simuladas desligadas, o domínio de testes continua barrado (produção igual)", () => {
  assert.equal(dominioBarrado(DOMINIO_TESTE, false), true);
  assert.equal(dominioBarrado(DOMINIO_LAB, false), true);
});

test("(D9) a excepção cobre exactamente os domínios simulados: outro .test e um subdomínio continuam barrados", () => {
  for (const d of ["qa.test", "outro.vivanomads.test", `x.${DOMINIO_TESTE}`, `x${DOMINIO_TESTE}`, "example.com"]) {
    assert.equal(dominioBarrado(d, true), true, d);
  }
});

test("a lista única: os domínios simulados são o do laboratório e o de testes, e o resolvedor do laboratório lê-os da mesma lista", () => {
  assert.deepEqual([...DOMINIOS_SIMULADOS].sort(), [DOMINIO_LAB, DOMINIO_TESTE].sort());
  for (const d of DOMINIOS_SIMULADOS) assert.ok(DOMINIOS_LAB_COM_MX.includes(d), d);
  for (const d of DOMINIOS_SIMULADOS) assert.equal(dominioBarrado(d, true), false, d);
});

test("(3) a rota real do código: com as simuladas e o cadastro fechado, o e-mail do elenco passa a barreira e o código sai para a conta", async () => {
  const antes = { ...process.env };
  try {
    process.env.INTEGRACOES_SIMULADAS = "on";
    process.env.CADASTRO_FECHADO = "on";
    delete process.env.VERCEL_ENV;
    delete process.env.LAB_DNS_SIMULADO;
    const g = globalThis as Record<string, unknown>;
    g.__e1279Enviados = [];
    g.__e1279Admin = {
      from: (t: string) => ({
        select: () => ({
          eq: (_c: string, v: string) => ({ maybeSingle: async () => ({ data: t === "profiles" && v === ELENCO ? { id: "u1" } : null }) }),
        }),
      }),
    };
    const { POST } = (await import("../../src/app/api/auth/codigo/route.ts")) as unknown as { POST: (r: Request) => Promise<{ status: number; body: Record<string, unknown> }> };
    const pedir = (email: string) => POST(new Request("http://x/api/auth/codigo", { method: "POST", body: JSON.stringify({ email }) }));

    const r = await pedir(ELENCO);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(r.body, { ok: true });
    assert.deepEqual(g.__e1279Enviados, [{ email: ELENCO, novo: false }], "o código sai uma vez, para a conta existente");

    const fora = await pedir("alguem@qa.test");
    assert.equal(fora.status, 400, "outro .test continua recusado pela barreira");
    assert.deepEqual(g.__e1279Enviados, [{ email: ELENCO, novo: false }]);
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in antes)) delete process.env[k];
    Object.assign(process.env, antes);
  }
});
