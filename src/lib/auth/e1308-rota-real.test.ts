/*
  E1308 — fecho da Pista 3 (mordida do PR 4336). As travas do PR leem a rota da volta como TEXTO; estas CORREM a rota
  real (GET de src/app/auth/callback/route.ts) com a sessão e o admin falsos (e1308-harness), e provam o que ela FAZ:
   H1 a segunda tranca: com o cadastro fechado, a conta nascida neste login pelo Google sai (sessão fora, aviso) —
      uma rota que passe "aberto" à decisão deixava-a entrar;
   H2 a guarda do apagar: leitura do perfil com erro → sai a sessão, a conta FICA (nenhum deleteUser);
   H6 a foto sai dos metadados com o formato REAL que o Google manda (iss, sub, email_verified, picture, avatar_url…);
   e os dois lados da guarda: só a recém-nascida vazia se apaga (com a linha de diagnóstico); a antiga nunca.
  Roda: node --test src/lib/auth/e1308-rota-real.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("./e1308-harness/loader.mjs", import.meta.url);
const { GET } = await import("../../app/auth/callback/route.ts");

const g = globalThis as unknown as { __e1308Sessao?: unknown; __e1308Admin?: unknown; __e1308Fechado?: boolean; __e1308Entradas?: unknown[] };

/** Os metadados como o Google os manda ao Auth (forma real). */
const META_GOOGLE = {
  iss: "https://accounts.google.com",
  sub: "1100000000000000000",
  name: "Ana Teste",
  email: "ana@teste.invalid",
  picture: "https://lh3.googleusercontent.com/a/x",
  full_name: "Ana Teste",
  avatar_url: "https://lh3.googleusercontent.com/a/x",
  provider_id: "1100000000000000000",
  email_verified: true,
  phone_verified: false,
};

type Mundo = {
  user: Record<string, unknown>;
  perfil?: Record<string, unknown> | null;
  perfilErro?: boolean;
  fechado: boolean;
};

function montar(m: Mundo) {
  const reg = { updateUser: [] as unknown[], signOut: [] as unknown[], deleteUser: [] as string[], perfilLido: 0, avisos: [] as string[] };
  g.__e1308Fechado = m.fechado;
  g.__e1308Sessao = {
    auth: {
      exchangeCodeForSession: async () => ({ error: null }),
      getUser: async () => ({ data: { user: m.user } }),
      updateUser: async (p: unknown) => (reg.updateUser.push(p), { data: {}, error: null }),
      signOut: async (p: unknown) => (reg.signOut.push(p), { error: null }),
    },
    from: (tabela: string) => {
      assert.equal(tabela, "profiles");
      const q = {
        select: () => q,
        eq: () => q,
        maybeSingle: async () => (reg.perfilLido++, m.perfilErro ? { data: null, error: { message: "falhou" } } : { data: m.perfil ?? null, error: null }),
      };
      return q;
    },
  };
  g.__e1308Admin = { auth: { admin: { deleteUser: async (id: string) => (reg.deleteUser.push(id), { data: {}, error: null }) } } };
  return reg;
}

async function voltar() {
  const aviso = console.warn;
  const linhas: string[] = [];
  console.warn = (...a: unknown[]) => void linhas.push(a.map(String).join(" "));
  try {
    const r = (await GET(new Request("https://viva.invalid/auth/callback?code=abc&next=/dashboard"))) as unknown as { redirect: string };
    return { destino: r.redirect, linhas };
  } finally {
    console.warn = aviso;
  }
}

const seg = (n: number) => new Date(Date.now() - n * 1000).toISOString();
const nascida = () => ({ id: "u-nova", created_at: seg(4), last_sign_in_at: seg(3), identities: [{ provider: "google" }], user_metadata: { ...META_GOOGLE } });
const antiga = () => ({ id: "u-antiga", created_at: seg(400 * 24 * 3600), last_sign_in_at: seg(1), identities: [{ provider: "google" }], user_metadata: { ...META_GOOGLE } });

test("H1/A1: cadastro fechado + conta nascida neste login pelo Google + perfil vazio → sessão fora, conta apagada, aviso, linha de diagnóstico", async () => {
  const reg = montar({ fechado: true, user: nascida(), perfil: null });
  const { destino, linhas } = await voltar();
  assert.equal(destino, "https://viva.invalid/auth?social=sem-conta&provedor=google");
  assert.equal(reg.signOut.length, 1);
  assert.deepEqual(reg.deleteUser, ["u-nova"]);
  assert.equal(linhas.filter((l) => l.startsWith("[E1308]") && l.includes("u-nova") && l.endsWith("apagada")).length, 1);
});

test("H1: cadastro fechado + recém-nascida com o perfil preenchido → sessão fora, conta fica", async () => {
  const reg = montar({ fechado: true, user: nascida(), perfil: { phone: "+5534999990000" } });
  const { destino } = await voltar();
  assert.match(destino, /\/auth\?social=sem-conta&provedor=google$/);
  assert.equal(reg.signOut.length, 1);
  assert.deepEqual(reg.deleteUser, []);
});

test("H2: cadastro fechado + recém-nascida + leitura do perfil com ERRO → sessão fora, conta NÃO se apaga", async () => {
  const reg = montar({ fechado: true, user: nascida(), perfilErro: true });
  const { destino, linhas } = await voltar();
  assert.match(destino, /\/auth\?social=sem-conta&provedor=google$/);
  assert.equal(reg.signOut.length, 1);
  assert.deepEqual(reg.deleteUser, [], "sem ler o perfil, nunca apaga");
  assert.equal(linhas.filter((l) => l.startsWith("[E1308]")).length, 0);
});

test("A1: cadastro fechado + conta ANTIGA só com o Google e perfil vazio → entra; nada se apaga; o perfil nem se lê", async () => {
  const reg = montar({ fechado: true, user: antiga(), perfil: null });
  const { destino } = await voltar();
  assert.equal(destino, "https://viva.invalid/dashboard");
  assert.deepEqual(reg.deleteUser, []);
  assert.equal(reg.signOut.length, 0);
  assert.equal(reg.perfilLido, 0);
});

test("cadastro aberto: a recém-nascida segue para a tela de intenção; nada se apaga", async () => {
  const reg = montar({ fechado: false, user: nascida(), perfil: null });
  const { destino } = await voltar();
  assert.equal(destino, "https://viva.invalid/auth/intencao?redirect=%2Fdashboard");
  assert.deepEqual(reg.deleteUser, []);
  assert.equal(reg.signOut.length, 0);
});

test("H6/F1: com os metadados REAIS do Google, a volta manda ao Auth avatar_url e picture a null (as duas), e só isso", async () => {
  for (const user of [nascida(), antiga()]) {
    const reg = montar({ fechado: false, user, perfil: null });
    await voltar();
    assert.deepEqual(reg.updateUser, [{ data: { avatar_url: null, picture: null } }], String(user.id));
  }
});

test("A1 (30 s confirmados): a rota real apaga a nascida há 29 s e deixa entrar a nascida há 31 s", async () => {
  const aos = (s: number) => ({ ...nascida(), id: `u-${s}s`, created_at: seg(s), last_sign_in_at: seg(s) });
  const r29 = montar({ fechado: true, user: aos(29), perfil: null });
  assert.match((await voltar()).destino, /social=sem-conta/);
  assert.deepEqual(r29.deleteUser, ["u-29s"]);
  const r31 = montar({ fechado: true, user: aos(31), perfil: null });
  assert.equal((await voltar()).destino, "https://viva.invalid/auth/intencao?redirect=%2Fdashboard");
  assert.deepEqual(r31.deleteUser, []);
  assert.equal(r31.signOut.length, 0);
});

test("H16 (página): o efeito que pergunta pelo cadastro aberto é este, letra a letra — falha do servidor não promete conta nova", async () => {
  const { readFileSync } = await import("node:fs");
  const pagina = readFileSync(new URL("../../app/auth/page.tsx", import.meta.url), "utf8");
  const bloco = [
    "  const [cadastroAberto, setCadastroAberto] = useState(false);",
    "  useEffect(() => {",
    "    if (!LOGIN_GOOGLE_ATIVO) return;",
    "    let vivo = true;",
    "    cadastroEstaAberto()",
    "      .then((aberto) => vivo && setCadastroAberto(aberto))",
    "      .catch(() => null);",
    "    return () => {",
    "      vivo = false;",
    "    };",
    "  }, []);",
  ].join("\n");
  assert.ok(pagina.includes(bloco), "o bloco do cadastro aberto mudou");
  assert.equal(pagina.split("setCadastroAberto(").length - 1, 1, "só a resposta do servidor liga a frase da conta nova");
});

// Segurança F2c (remordida da Pista 3, #4720): a volta social que entra regista a entrada (aparelho / alerta), com o
// token da sessão nova e o aparelho do pedido; a recusada (cadastro fechado) não regista nada.
test("F2c: a volta social que entra regista a entrada; a recusada não", async () => {
  montar({ fechado: false, user: antiga(), perfil: null });
  (g.__e1308Sessao as { auth: Record<string, unknown> }).auth.exchangeCodeForSession = async () => ({ data: { session: { access_token: "tok-novo" } }, error: null });
  g.__e1308Entradas = [];
  const ua = "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Version/17.0 Mobile/15E148 Safari/604.1";
  await GET(new Request("https://viva.invalid/auth/callback?code=abc&next=/dashboard", { headers: { "user-agent": ua } }));
  assert.deepEqual(g.__e1308Entradas, [{ quem: { id: "u-antiga", email: null }, token: "tok-novo", ua }]);
  const reg = montar({ fechado: true, user: nascida(), perfil: null });
  g.__e1308Entradas = [];
  await voltar();
  assert.ok(reg.signOut.length > 0, "a recém-nascida com o cadastro fechado sai");
  assert.deepEqual(g.__e1308Entradas, []);
});
