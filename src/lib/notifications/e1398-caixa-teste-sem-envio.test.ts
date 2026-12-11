/*
  E1398 (ORDEM-DUET-2318, decisão do Gerente sobre a 2315, opção b) — a caixa de e-mails de teste guarda também quando
  o envio externo NEM É TENTADO (serviço de envio não configurado, como no site de testes). Antes só o envio aceite
  pelo Resend era copiado para a caixa: no site de testes a caixa ficou vazia desde sempre e o código de assinatura
  (15 minutos) não podia ser lido por ninguém. Só conta de teste (profiles.is_teste); conta real: nada é gravado.
  O ecrã não muda ("enviado" continua a ser verdade para o destino que interessa à conta de teste: a caixa dela).
  Roda: node --test src/lib/notifications/e1398-caixa-teste-sem-envio.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { definirGuardaCaixaTeste, sendEmail } from "./email.ts";
import { guardarNaCaixaTeste, type ClienteCaixaTeste, type RegistroEmailTeste } from "./caixa-teste.ts";

const TESTE = { id: "22222222-2222-4222-8222-222222222222", email: "proprietario.qa@lab.vivanomads.test" };
const REAL = "pessoa.real@gmail.com";

/** Cliente de serviço falso: só os perfis de teste respondem; conta as leituras do perfil e as linhas gravadas. */
function clienteFalso(perfisDeTeste: { id: string; email: string }[]) {
  const gravadas: RegistroEmailTeste[] = [];
  const leituras: string[] = [];
  const cliente: ClienteCaixaTeste = {
    from(tabela: string) {
      return {
        select() {
          return {
            eq(_c: string, v: unknown) {
              assert.equal(v, true);
              return {
                limit() {
                  return {
                    eq(col: string, valor: unknown) {
                      leituras.push(String(valor));
                      const achou = perfisDeTeste.filter((p) => (col === "id" ? p.id === valor : p.email === valor));
                      return Promise.resolve({ data: achou.slice(0, 1).map((p) => ({ id: p.id })) });
                    },
                  };
                },
              };
            },
          };
        },
        insert(linha: RegistroEmailTeste) {
          assert.equal(tabela, "emails_teste");
          gravadas.push(linha);
          return Promise.resolve({ error: null });
        },
      };
    },
  };
  return { cliente, gravadas, leituras };
}

/** O site de testes: sem RESEND_API_KEY, sem Resend falso, sem caixa de ficheiro. Nenhum pedido de rede pode sair. */
async function semServicoDeEnvio<T>(fn: (pedidos: string[]) => Promise<T>, simuladas = false): Promise<T> {
  const antes = { fetch: globalThis.fetch, key: process.env.RESEND_API_KEY, sim: process.env.INTEGRACOES_SIMULADAS, out: process.env.EMAIL_TEST_OUTBOX, lab: process.env.LAB_RESEND_URL };
  delete process.env.RESEND_API_KEY;
  delete process.env.EMAIL_TEST_OUTBOX;
  delete process.env.LAB_RESEND_URL;
  if (simuladas) process.env.INTEGRACOES_SIMULADAS = "on";
  else delete process.env.INTEGRACOES_SIMULADAS;
  const pedidos: string[] = [];
  globalThis.fetch = (async (u: unknown) => {
    pedidos.push(String(u));
    return new Response("{}", { status: 500 });
  }) as typeof fetch;
  try {
    return await fn(pedidos);
  } finally {
    globalThis.fetch = antes.fetch;
    for (const [k, v] of [["RESEND_API_KEY", antes.key], ["INTEGRACOES_SIMULADAS", antes.sim], ["EMAIL_TEST_OUTBOX", antes.out], ["LAB_RESEND_URL", antes.lab]] as const) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
  }
}

test("E1398 C1: conta de teste, sem serviço de envio → o código de assinatura fica na caixa de teste dela", async () => {
  const { cliente, gravadas } = clienteFalso([TESTE]);
  definirGuardaCaixaTeste((p) => guardarNaCaixaTeste(cliente, p));
  try {
    await semServicoDeEnvio(async (pedidos) => {
      // O destino é outro endereço da mesma conta: a caixa acha a conta pelo id (usuarioId), como no pedido do código.
      const r = await sendEmail({ to: "outro.endereco@lab.vivanomads.test", subject: "Seu código para assinar", html: "<p>Código: 123456</p>", text: "Código: 123456", evento: "contract_signature_code", usuarioId: TESTE.id });
      assert.equal(r.demo, true, "o envio externo não foi tentado");
      assert.equal(r.error, undefined, "nada de erro: o ecrã segue igual");
      assert.deepEqual(pedidos, [], "nenhum pedido ao serviço de envio");
      assert.equal(gravadas.length, 1, "uma linha na caixa de teste");
      assert.equal(gravadas[0].usuario_id, TESTE.id);
      assert.equal(gravadas[0].evento, "contract_signature_code");
      assert.match(gravadas[0].corpo, /Código: 123456/);
    });
  } finally {
    definirGuardaCaixaTeste(null);
  }
});

test("E1398 C2: o mesmo com as integrações simuladas ligadas e sem Resend falso (o servidor simulado sem rede)", async () => {
  const { cliente, gravadas } = clienteFalso([TESTE]);
  definirGuardaCaixaTeste((p) => guardarNaCaixaTeste(cliente, p));
  try {
    await semServicoDeEnvio(async () => {
      await sendEmail({ to: TESTE.email, subject: "Aviso", html: "<p>x</p>" });
      assert.equal(gravadas.length, 1);
      assert.equal(gravadas[0].evento, "email");
    }, true);
  } finally {
    definirGuardaCaixaTeste(null);
  }
});

test("E1398 C3: conta real, sem serviço de envio → nada é gravado (pelo id e pelo e-mail)", async () => {
  const { cliente, gravadas, leituras } = clienteFalso([TESTE]);
  definirGuardaCaixaTeste((p) => guardarNaCaixaTeste(cliente, p));
  try {
    await semServicoDeEnvio(async () => {
      await sendEmail({ to: REAL, subject: "Seu código para assinar", html: "<p>Código: 654321</p>", evento: "contract_signature_code", usuarioId: "33333333-3333-4333-8333-333333333333" });
      await sendEmail({ to: REAL, subject: "Aviso", html: "<p>x</p>" });
      assert.equal(gravadas.length, 0, "conta real nunca vai para a caixa de teste");
      assert.ok(leituras.length >= 1, "a regra única (is_teste) decidiu");
    });
  } finally {
    definirGuardaCaixaTeste(null);
  }
});

// Pista 3 (mordida da ORDEM-2319): o envio não tentado leva à caixa também a versão HTML (E435), sem links com token.
// Sem este caso, tirar o `html` de paraCaixaTeste (o mutante M6) passava a suíte inteira: a caixa da conta de teste
// mostrava só o texto do código de assinatura, sem o e-mail desenhado.
test("E1398 C4: conta de teste, sem serviço de envio → a caixa guarda também o HTML (sem links com token)", async () => {
  const { cliente, gravadas } = clienteFalso([TESTE]);
  definirGuardaCaixaTeste((p) => guardarNaCaixaTeste(cliente, p));
  try {
    await semServicoDeEnvio(async () => {
      await sendEmail({ to: TESTE.email, subject: "Seu código para assinar", html: '<p>Código: <b>123456</b></p><a href="https://vivanomads.com.br/auth/confirm?token_hash=abc123">Entrar</a>', evento: "contract_signature_code", usuarioId: TESTE.id });
      assert.equal(gravadas.length, 1);
      const html = String(gravadas[0].html ?? "");
      assert.match(html, /<b>123456<\/b>/, "a versão HTML vai para a caixa");
      assert.doesNotMatch(html, /token_hash=abc123/, "sem o link com token");
    });
  } finally {
    definirGuardaCaixaTeste(null);
  }
});
