/*
  t1828 — E1280: no site de testes o código de entrada nunca chegava à caixa. O projecto de testes (criado a 30/11) gera
  códigos de 8 dígitos (o "Email OTP length" por defeito dos projectos novos); produção e o laboratório geram 6, e as
  templates (emailComCodigo) só aceitam 6 — o envio lançava "Código de acesso inválido" e a caixa lab-caixa ficava vazia.
  A correcção é de configuração de testes: o Auth de testes passa a ter o comprimento do código preso a TAMANHO_CODIGO,
  aplicado e LIDO DE VOLTA pela S11. O produto não muda.
    (S11-c) a configuração esperada do Auth de testes prende mailer_otp_length = TAMANHO_CODIGO; uma leitura de volta com
            outro comprimento falha, nomeando-o; o PATCH leva-o;
    (caminho inteiro) a rota real do código com o envio real (cadastro fechado, codigo-por-email, templates, sendEmail,
            caixa simulada): o gerador falso devolve um código com o comprimento que o Auth de testes tem configurado
            (o da S11; sem ela, o 8 por defeito do projecto) — o código tem de ACABAR GRAVADO na caixa, para a conta do elenco.
  Roda: node --test tests/teste/t1828-e1280-codigo-ate-a-caixa.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { AUTH_ESPERADO, conferirAuth, configurarAuth } from "../../scripts/teste/auth-teste.mjs";
import { TAMANHO_CODIGO } from "../../src/lib/seguranca/codigo-acesso.ts";
import { caixaSimulada } from "../../src/lib/integracoes.ts";
import { DOMINIO_TESTE } from "../../src/lib/email-dominio.ts";

register(pathToFileURL("tests/teste/e1280-harness/loader.mjs"));

/** O "Email OTP length" por defeito de um projecto Supabase novo (lido no painel do projecto de testes, ORDEM-DUET 1557). */
const COMPRIMENTO_POR_DEFEITO = 8;
const ELENCO = `equipe.decide@${DOMINIO_TESTE}`;
const esperado = AUTH_ESPERADO as Record<string, unknown>;

test("(S11-c) a configuração esperada do Auth de testes prende o comprimento do código ao TAMANHO_CODIGO", () => {
  assert.equal(TAMANHO_CODIGO, 6);
  assert.equal(esperado.mailer_otp_length, TAMANHO_CODIGO);
  const certo = { disable_signup: true, mailer_autoconfirm: true, mailer_otp_length: TAMANHO_CODIGO };
  assert.deepEqual(conferirAuth(certo), []);
  const erros = conferirAuth({ ...certo, mailer_otp_length: 8 });
  assert.equal(erros.length, 1, erros.join("; "));
  assert.match(erros[0], /mailer_otp_length/);
  assert.match(erros[0], /6/);
  assert.equal(conferirAuth({ ...certo, mailer_otp_length: "6" }).length, 1, "só o número conta");
});

test("(S11-c) configurarAuth manda o comprimento no PATCH e falha se a leitura de volta trouxer outro", async () => {
  const corpos: unknown[] = [];
  const api = (lido: Record<string, unknown>) => async (_u: string, init?: { method?: string; body?: string }) => {
    if (init?.method === "PATCH") corpos.push(JSON.parse(init.body ?? "{}"));
    return new Response(JSON.stringify(init?.method === "GET" ? lido : {}), { status: 200 });
  };
  const certo = { disable_signup: true, mailer_autoconfirm: true, mailer_otp_length: TAMANHO_CODIGO };
  assert.deepEqual(await configurarAuth({ ref: "abc", token: "t", fetch: api(certo) }), []);
  assert.equal((corpos[0] as Record<string, unknown>).mailer_otp_length, TAMANHO_CODIGO);
  const falhas = await configurarAuth({ ref: "abc", token: "t", fetch: api({ ...certo, mailer_otp_length: 8 }) });
  assert.ok(falhas.some((f) => /mailer_otp_length/.test(f)), falhas.join("; "));
});

test("(caminho inteiro) a rota real: o código do Auth de testes acaba gravado na caixa lab-caixa, para a conta do elenco", async () => {
  const antes = { ...process.env };
  const gravarOriginal = caixaSimulada.gravar;
  const caixa: { caminho: string; corpo: Record<string, unknown> }[] = [];
  try {
    process.env.INTEGRACOES_SIMULADAS = "on";
    process.env.CADASTRO_FECHADO = "on";
    for (const k of ["VERCEL_ENV", "LAB_DNS_SIMULADO", "LAB_OUTBOX", "EMAIL_TEST_OUTBOX", "RESEND_API_KEY", "LAB_RESEND_URL"]) delete process.env[k];
    caixaSimulada.gravar = async (caminho: string, corpo: string) => void caixa.push({ caminho, corpo: JSON.parse(corpo) });

    const comprimento = typeof esperado.mailer_otp_length === "number" ? esperado.mailer_otp_length : COMPRIMENTO_POR_DEFEITO;
    const codigo = "4".repeat(comprimento - 1) + "7";
    const pedidos: unknown[] = [];
    (globalThis as Record<string, unknown>).__e1280Admin = {
      from: (t: string) => ({
        select: () => ({ eq: (_c: string, v: string) => ({ maybeSingle: async () => ({ data: t === "profiles" && v === ELENCO ? { id: "u1" } : null }) }) }),
      }),
      auth: { admin: { generateLink: async (p: unknown) => (pedidos.push(p), { data: { properties: { email_otp: codigo } }, error: null }) } },
    };
    const { POST } = (await import("../../src/app/api/auth/codigo/route.ts")) as unknown as { POST: (r: Request) => Promise<{ status: number; body: Record<string, unknown> }> };

    const r = await POST(new Request("http://x/api/auth/codigo", { method: "POST", body: JSON.stringify({ email: ELENCO }) }));
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(r.body, { ok: true });
    assert.deepEqual(pedidos, [{ type: "magiclink", email: ELENCO }], "o código pede-se uma vez, para a conta existente");
    assert.equal(caixa.length, 1, "um e-mail na caixa");
    assert.match(caixa[0].caminho, /^email\//);
    assert.equal(caixa[0].corpo.para, ELENCO);
    assert.match(String(caixa[0].corpo.corpo), new RegExp(`\\b${codigo}\\b`), "o código está no e-mail gravado");
  } finally {
    caixaSimulada.gravar = gravarOriginal;
    for (const k of Object.keys(process.env)) if (!(k in antes)) delete process.env[k];
    Object.assign(process.env, antes);
  }
});

// ORDEM-DUET 1563 (aprovada): um código com o comprimento errado sai como 503 limpo, nunca como excepção não tratada.
test("(503 limpo) um código com outro comprimento: a rota responde 503 'Não foi possível enviar', sem excepção e sem nada na caixa", async () => {
  const antes = { ...process.env };
  const gravarOriginal = caixaSimulada.gravar;
  const caixa: string[] = [];
  try {
    process.env.INTEGRACOES_SIMULADAS = "on";
    process.env.CADASTRO_FECHADO = "on";
    for (const k of ["VERCEL_ENV", "LAB_DNS_SIMULADO", "LAB_OUTBOX", "EMAIL_TEST_OUTBOX", "RESEND_API_KEY", "LAB_RESEND_URL"]) delete process.env[k];
    caixaSimulada.gravar = async (caminho: string) => void caixa.push(caminho);
    const { POST } = (await import("../../src/app/api/auth/codigo/route.ts")) as unknown as { POST: (r: Request) => Promise<{ status: number; body: Record<string, unknown> }> };
    for (const codigo of ["12345678", "1234567", "12345", ""]) {
      (globalThis as Record<string, unknown>).__e1280Admin = {
        from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { id: "u1" } }) }) }) }),
        auth: { admin: { generateLink: async () => ({ data: { properties: { email_otp: codigo } }, error: null }) } },
      };
      const r = await POST(new Request("http://x/api/auth/codigo", { method: "POST", body: JSON.stringify({ email: ELENCO }) }));
      assert.equal(r.status, 503, `${codigo}: ${JSON.stringify(r.body)}`);
      assert.deepEqual(r.body, { ok: false, error: "Não foi possível enviar o código agora." }, codigo);
    }
    assert.deepEqual(caixa, [], "nada gravado na caixa");
  } finally {
    caixaSimulada.gravar = gravarOriginal;
    for (const k of Object.keys(process.env)) if (!(k in antes)) delete process.env[k];
    Object.assign(process.env, antes);
  }
});
