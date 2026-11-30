/*
  E1271 PR 2 — o cadastro fechado (ESPEC-E1271 v2, P2.5, Anexo A e forma final). Com CADASTRO_FECHADO=on (nunca em
  produção), o código de entrada nunca cria uma conta e a porta de QA só cria contas em @teste.vivanomads.test. As três
  ligações mágicas (código por e-mail, porta de QA, "Continuar no celular") passam por um ponto único,
  linkMagicoParaContaExistente, que confere a conta ANTES de chamar o Auth: generateLink magiclink cria uma conta para um
  e-mail novo mesmo com o cadastro do Supabase desligado (provado no Anexo A).
  Roda: node --test src/lib/e1271-cadastro-fechado.test.ts
*/
import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { cadastroFechado, emProducao } from "./integracoes.ts";
import { codigoSimulado, linkMagicoParaContaExistente, qaPodeCriarConta, DOMINIO_TESTE } from "./auth/cadastro-fechado.ts";

const RAIZ = new URL("../../", import.meta.url).pathname;
const ENV = { f: process.env.CADASTRO_FECHADO, v: process.env.VERCEL_ENV };
afterEach(() => {
  if (ENV.f === undefined) delete process.env.CADASTRO_FECHADO;
  else process.env.CADASTRO_FECHADO = ENV.f;
  if (ENV.v === undefined) delete process.env.VERCEL_ENV;
  else process.env.VERCEL_ENV = ENV.v;
});
const fechar = () => {
  process.env.CADASTRO_FECHADO = "on";
  process.env.VERCEL_ENV = "preview";
};

/** Um cliente de serviço falso: perfis por e-mail EXACTO (como o .eq do PostgREST) e o registo das chamadas ao Auth. */
function adminFalso(emails: string[]) {
  const chamadas: { metodo: string; email?: string }[] = [];
  const consultas: { coluna: string; valor: string }[] = [];
  const admin = {
    auth: {
      admin: {
        createUser: async (p: { email: string }) => {
          chamadas.push({ metodo: "createUser", email: p.email });
          return { data: { user: { id: "novo" } }, error: null };
        },
        generateLink: async (p: { type: string; email: string }) => {
          chamadas.push({ metodo: `generateLink:${p.type}`, email: p.email });
          return { data: { properties: { email_otp: "123456", hashed_token: "h" } }, error: null };
        },
      },
    },
    from: (tabela: string) => {
      assert.equal(tabela, "profiles");
      return {
        select: () => ({
          eq: (coluna: string, valor: string) => {
            consultas.push({ coluna, valor });
            return { maybeSingle: async () => ({ data: emails.includes(valor) ? { id: "p1" } : null, error: null }) };
          },
        }),
      };
    },
  };
  return { admin: admin as never, chamadas, consultas };
}

test("S12 — cadastroFechado só vale com a chave ligada E fora de produção; em produção é ignorada", () => {
  delete process.env.CADASTRO_FECHADO;
  process.env.VERCEL_ENV = "preview";
  assert.equal(cadastroFechado(), false);
  process.env.CADASTRO_FECHADO = "on";
  assert.equal(cadastroFechado(), true);
  delete process.env.VERCEL_ENV;
  assert.equal(cadastroFechado(), true);
  process.env.VERCEL_ENV = "production";
  assert.equal(emProducao(), true);
  assert.equal(cadastroFechado(), false, "em produção a chave posta por engano não vale");
  process.env.CADASTRO_FECHADO = "off";
  process.env.VERCEL_ENV = "preview";
  assert.equal(cadastroFechado(), false);
});

test("S12 — a deteção única: o next.config lê produção da mesma forma que emProducao()", () => {
  const cfg = readFileSync(join(RAIZ, "next.config.ts"), "utf8");
  const integ = readFileSync(join(RAIZ, "src/lib/integracoes.ts"), "utf8");
  assert.match(integ, /export function emProducao\(env: Record<string, string \| undefined> = process\.env\): boolean \{\s*return env\.VERCEL_ENV === "production";\s*\}/);
  assert.match(cfg, /process\.env\.VERCEL_ENV === "production"/);
  assert.match(integ, /export function cadastroFechado\(\): boolean \{\s*return process\.env\.CADASTRO_FECHADO === "on" && !emProducao\(\);\s*\}/);
});

test("S8 — o código de entrada com o cadastro fechado e um e-mail novo (@gmail.com e @teste): não cria, não gera ligação, não envia; resposta neutra", async () => {
  fechar();
  for (const email of ["novo.alguem@gmail.com", `nova.pessoa@${DOMINIO_TESTE}`]) {
    const { admin, chamadas } = adminFalso(["ana.lima@teste.vivanomads.test"]);
    let enviados = 0;
    const r = await codigoSimulado({ admin, email, indicacao: null, enviar: async () => (enviados++, true) });
    assert.deepEqual(r, { status: 200, body: { ok: true } }, email);
    assert.deepEqual(chamadas, [], `nenhuma chamada ao Auth para ${email}`);
    assert.equal(enviados, 0, "nada vai para a caixa");
  }
});

test("S8 — o código de entrada com o cadastro fechado e uma conta que existe: segue igual (envia o código, sem criar)", async () => {
  fechar();
  const { admin, chamadas } = adminFalso(["ana.lima@teste.vivanomads.test"]);
  const enviados: { email: string; novo: boolean }[] = [];
  const r = await codigoSimulado({ admin, email: "ana.lima@teste.vivanomads.test", indicacao: null, enviar: async (_a, email, novo) => (enviados.push({ email, novo }), true) });
  assert.deepEqual(r, { status: 200, body: { ok: true } });
  assert.ok(!chamadas.some((c) => c.metodo === "createUser"), "não cria");
  assert.deepEqual(enviados, [{ email: "ana.lima@teste.vivanomads.test", novo: false }]);
});

test("S12 — sem o cadastro fechado (ou em produção) o código simulado faz o que faz hoje: cria e envia", async () => {
  for (const ajuste of [() => delete process.env.CADASTRO_FECHADO, () => ((process.env.CADASTRO_FECHADO = "on"), (process.env.VERCEL_ENV = "production"))]) {
    ajuste();
    const { admin, chamadas } = adminFalso([]);
    const enviados: boolean[] = [];
    const r = await codigoSimulado({ admin, email: "novo@gmail.com", indicacao: "ABC", enviar: async (_a, _e, novo) => (enviados.push(novo), true) });
    assert.deepEqual(r, { status: 200, body: { ok: true } });
    assert.deepEqual(chamadas.map((c) => c.metodo), ["createUser"]);
    assert.deepEqual(enviados, [true]);
  }
});

test("S8b — o ponto único com o cadastro fechado e um e-mail sem conta: nenhuma ligação, nem pelo generateLink", async () => {
  fechar();
  const { admin, chamadas } = adminFalso([]);
  const r = await linkMagicoParaContaExistente(admin, "ninguem@teste.vivanomads.test");
  assert.equal(r.semConta, true);
  assert.equal(r.data, null);
  assert.deepEqual(chamadas, []);
});

test("S8b-c1 — uma conta que existe, pedida com maiúsculas ou espaços: a ligação SAI (o e-mail normaliza-se dos dois lados)", async () => {
  fechar();
  for (const pedido of ["Ana.Lima@Teste.VivaNomads.test", "  ana.lima@teste.vivanomads.test  ", "\tANA.LIMA@TESTE.VIVANOMADS.TEST\n"]) {
    const { admin, chamadas, consultas } = adminFalso(["ana.lima@teste.vivanomads.test"]);
    const r = await linkMagicoParaContaExistente(admin, pedido);
    assert.equal(r.semConta, false, JSON.stringify(pedido));
    assert.deepEqual(chamadas, [{ metodo: "generateLink:magiclink", email: "ana.lima@teste.vivanomads.test" }], "o Auth recebe o e-mail normalizado (mordida da Pista 3)");
    assert.deepEqual(consultas, [{ coluna: "email", valor: "ana.lima@teste.vivanomads.test" }], "igualdade com o valor normalizado, nunca ilike");
  }
});

test("S8b-c2 — sem conta, com maiúsculas, espaços, prefixo ou curinga: nada é criado e a resposta é neutra", async () => {
  fechar();
  for (const pedido of ["ANA.LIMA2@teste.vivanomads.test", "  ana.lima2@teste.vivanomads.test ", "ana.lim%@teste.vivanomads.test", "ana.lima@teste.vivanomads.tes", "ana_lima@teste.vivanomads.test"]) {
    const { admin, chamadas } = adminFalso(["ana.lima@teste.vivanomads.test"]);
    const r = await linkMagicoParaContaExistente(admin, pedido);
    assert.equal(r.semConta, true, JSON.stringify(pedido));
    assert.deepEqual(chamadas, [], JSON.stringify(pedido));
  }
});

test("S12 — sem o cadastro fechado o ponto único chama o Auth directamente, sem consultar perfis (produção igual a hoje)", async () => {
  process.env.CADASTRO_FECHADO = "on";
  process.env.VERCEL_ENV = "production";
  const { admin, chamadas, consultas } = adminFalso([]);
  const r = await linkMagicoParaContaExistente(admin, "qualquer@gmail.com");
  assert.equal(r.semConta, false);
  assert.deepEqual(chamadas, [{ metodo: "generateLink:magiclink", email: "qualquer@gmail.com" }]);
  assert.deepEqual(consultas, []);
  // Sem a chave, o e-mail chega ao Auth exactamente como veio (produção igual a hoje).
  const outro = adminFalso([]);
  await linkMagicoParaContaExistente(outro.admin, " Qualquer@Gmail.com ");
  assert.deepEqual(outro.chamadas, [{ metodo: "generateLink:magiclink", email: " Qualquer@Gmail.com " }]);
});

test("S10 — a porta de QA com o cadastro fechado só cria contas em @teste.vivanomads.test (recusa as outras com padrao)", () => {
  const padrao = "qa\\d+@(gmail\\.com|teste\\.vivanomads\\.test)";
  fechar();
  assert.equal(qaPodeCriarConta("qa1@gmail.com", padrao), false);
  assert.equal(qaPodeCriarConta("qa1@teste.vivanomads.test", padrao), true);
  assert.equal(qaPodeCriarConta("qa1@teste.vivanomads.test.evil.com", padrao), false);
  assert.equal(qaPodeCriarConta("qa1@sub.teste.vivanomads.test", padrao), false);
  assert.equal(qaPodeCriarConta("outro@teste.vivanomads.test", padrao), false, "continua a exigir o padrão");
  // Com um padrão largo: o domínio tem de ser EXACTAMENTE o de testes (nem subdomínio, nem sufixo colado).
  for (const fora of ["qa1@sub.teste.vivanomads.test", "qa1@xteste.vivanomads.test", "qa1@teste.vivanomads.test@gmail.com", "qa1@gmail.com@teste.vivanomads.test"]) assert.equal(qaPodeCriarConta(fora, ".+"), false, fora);
  assert.equal(qaPodeCriarConta("QA1@Teste.VivaNomads.test", ".+"), true, "o domínio compara-se sem maiúsculas");
  // S12: sem a chave (ou em produção), a regra de hoje — só o padrão.
  delete process.env.CADASTRO_FECHADO;
  assert.equal(qaPodeCriarConta("qa1@gmail.com", padrao), true);
  process.env.CADASTRO_FECHADO = "on";
  process.env.VERCEL_ENV = "production";
  assert.equal(qaPodeCriarConta("qa1@gmail.com", padrao), true);
});

/** Todas as chamadas ao Auth admin em src/ (fora dos testes). */
function chamadasAuth(): { arquivo: string; metodo: string; linha: string }[] {
  const out: { arquivo: string; metodo: string; linha: string }[] = [];
  const anda = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) anda(p);
      else if (/\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f)) {
        for (const l of readFileSync(p, "utf8").split("\n"))
          // A chamada ao Auth é um método (".generateLink("); o ponto único é uma função. Prosa nos comentários não conta.
          for (const m of l.matchAll(/(?:\.(createUser|generateLink|inviteUserByEmail)|\b(linkMagicoParaContaExistente))\(/g))
            out.push({ arquivo: p.slice(RAIZ.length), metodo: m[1] ?? m[2], linha: l.trim() });
      }
    }
  };
  anda(join(RAIZ, "src"));
  return out;
}

test("S13 — a lista declarada das chamadas ao Auth que criam ou ligam contas; uma fora da lista fica vermelha", () => {
  const c = chamadasAuth().filter((x) => !/^\s*(\*|\/\/)/.test(x.linha) && !/^export async function/.test(x.linha));
  const por = (m: string) => c.filter((x) => x.metodo === m).map((x) => x.arquivo).sort();
  assert.deepEqual(por("createUser"), ["src/lib/auth/cadastro-fechado.ts", "src/lib/qa/entrar-servidor.ts"], "createUser ×2");
  assert.deepEqual(por("inviteUserByEmail"), [], "inviteUserByEmail ×0");
  const gl = c.filter((x) => x.metodo === "generateLink");
  assert.deepEqual(gl.map((x) => x.arquivo).sort(), ["src/lib/auth/cadastro-fechado.ts", "src/lib/auth/recuperar-senha.ts"], "generateLink: o ponto único (magiclink) e a recuperação");
  assert.ok(gl.find((x) => x.arquivo.endsWith("cadastro-fechado.ts"))!.linha.includes('type: "magiclink"'));
  assert.ok(gl.find((x) => x.arquivo.endsWith("recuperar-senha.ts"))!.linha.includes('type: "recovery"'));
  assert.deepEqual(por("linkMagicoParaContaExistente"), ["src/app/prova/celular/route.ts", "src/lib/auth/codigo-por-email.ts", "src/lib/qa/entrar-servidor.ts"], "as três ligações mágicas passam pelo ponto único");
});

test("as rotas usam as peças: o código chama codigoSimulado; a porta de QA usa qaPodeCriarConta", () => {
  const rota = readFileSync(join(RAIZ, "src/app/api/auth/codigo/route.ts"), "utf8");
  assert.match(rota, /codigoSimulado\(\{ admin, email, indicacao, enviar: enviarCodigoPorEmail \}\)/);
  const qa = readFileSync(join(RAIZ, "src/lib/qa/entrar-servidor.ts"), "utf8");
  assert.match(qa, /if \(!qaPodeCriarConta\(email, process\.env\.QA_EMAIL_PADRAO\)\) return recusa\("padrao"\);/);
});

// ORDEM-DUET 1522: a deteção única também no resolvedor de DNS do laboratório; o domínio de testes existe para ele.
test("S12 — resolvedorPadrao usa o mesmo emProducao() (deteção única) e continua a recusar o simulado em produção", async () => {
  const { resolvedorPadrao, resolvedorLab } = await import("./email-dominio-dns.ts");
  assert.match(readFileSync(join(RAIZ, "src/lib/email-dominio-dns.ts"), "utf8"), /env\.LAB_DNS_SIMULADO === "on" && !emProducao\(env\)/);
  assert.equal(resolvedorPadrao({ LAB_DNS_SIMULADO: "on", VERCEL_ENV: "preview" }), resolvedorLab);
  assert.notEqual(resolvedorPadrao({ LAB_DNS_SIMULADO: "on", VERCEL_ENV: "production" }), resolvedorLab);
  assert.equal(emProducao({ VERCEL_ENV: "production" }), true);
  assert.equal(emProducao({ VERCEL_ENV: "preview" }), false);
});

test("o resolvedor do laboratório conhece o domínio de testes (sem isso o elenco não recebia o código)", async () => {
  const { dominioExiste, resolvedorLab } = await import("./email-dominio-dns.ts");
  assert.equal(await dominioExiste(DOMINIO_TESTE, resolvedorLab), true);
  assert.equal(await dominioExiste(`x${DOMINIO_TESTE}`, resolvedorLab), false);
});

test("S8b-c2 (ORDEM-DUET 1522) — com a conta VIZINHA ana@exemplo.test.br a existir, pedir Ana@exemplo.test não liga nada", async () => {
  fechar();
  for (const pedido of ["Ana@exemplo.test", " ana@exemplo.test ", "ANA@EXEMPLO.TEST", "ana@exemplo.test%", "ana@exemplo.test_br"]) {
    const { admin, chamadas } = adminFalso(["ana@exemplo.test.br"]);
    const r = await linkMagicoParaContaExistente(admin, pedido);
    assert.equal(r.semConta, true, JSON.stringify(pedido));
    assert.deepEqual(chamadas, [], JSON.stringify(pedido));
  }
  // E a vizinha, pedida com caixa e espaços diferentes, recebe (S8b-c1).
  const { admin, chamadas } = adminFalso(["ana@exemplo.test.br"]);
  assert.equal((await linkMagicoParaContaExistente(admin, " Ana@Exemplo.Test.BR ")).semConta, false);
  assert.equal(chamadas.length, 1);
});

/** O texto de um ficheiro sem comentários (bloco e linha), para contar as menções reais. */
const semComentarios = (t: string) => t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

test("F-S13 (mordida da Pista 3) — TODA a menção a createUser, generateLink e inviteUserByEmail em src (sem comentários) está na lista", () => {
  const contagem: Record<string, Record<string, number>> = {};
  const anda = (d: string) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) anda(p);
      else if (/\.(ts|tsx|mjs|js)$/.test(f) && !/\.test\.tsx?$/.test(f)) {
        for (const m of semComentarios(readFileSync(p, "utf8")).matchAll(/\b(createUser|generateLink|inviteUserByEmail)\b/g)) {
          const a = p.slice(RAIZ.length);
          contagem[a] ??= {};
          contagem[a][m[1]] = (contagem[a][m[1]] ?? 0) + 1;
        }
      }
    }
  };
  anda(join(RAIZ, "src"));
  assert.deepEqual(contagem, {
    "src/lib/auth/cadastro-fechado.ts": { createUser: 1, generateLink: 2 },
    "src/lib/auth/recuperar-senha.ts": { generateLink: 1 },
    "src/lib/qa/entrar-servidor.ts": { createUser: 1 },
  });
});
