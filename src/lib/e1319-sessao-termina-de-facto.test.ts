/* Roda: node --test src/lib/e1319-sessao-termina-de-facto.test.ts
  E1319 (julgamento do coordenador, ORDEM-DUET-1854): às 24 horas a sessão termina DE FACTO — o cookie sai e a pessoa
  não volta ao estado guardado, mesmo sem rede. Ordem: (1) limpeza local, sem rede, e espera-se por ela; (2) tentativa
  de revogar no servidor do Auth, sem bloquear; (3) só depois navegar ou atualizar a página.
  O mundo de mentira imita o auth-js 2.108: o signOut com sessão chama a rede e, se a rede falha ("Failed to fetch"),
  devolve o erro SEM apagar a sessão — era o defeito. Sem sessão no armazenamento, o signOut apaga sem rede.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { apagarCookiesDaSessao, cookiesDaSessao, terminarSessaoPorTempo, tokenDosCookies } from "./sessao/terminar-sessao.ts";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));
const CHAVE = "sb-abcdefgh-auth-token";
const b64url = (s: string) => Buffer.from(s, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const valorSessao = (token: string) => "base64-" + b64url(JSON.stringify({ access_token: token, refresh_token: "r", user: { id: "u" } }));

/** document.cookie de mentira: o getter junta, o setter grava ou apaga (Max-Age=0). */
function documento(inicial: Record<string, string>) {
  const m = new Map(Object.entries(inicial));
  return {
    m,
    get cookie() {
      return [...m].map(([k, v]) => `${k}=${v}`).join("; ");
    },
    set cookie(linha: string) {
      const [par, ...attrs] = linha.split(";");
      const i = par.indexOf("=");
      const nome = par.slice(0, i).trim();
      if (attrs.some((a) => /^\s*max-age=0\s*$/i.test(a))) m.delete(nome);
      else m.set(nome, par.slice(i + 1));
    },
  };
}

/** O Auth de mentira (o comportamento do auth-js 2.108 no navegador, com os cookies como armazenamento). */
function auth(doc: ReturnType<typeof documento>, { rede = true, erroLocal = null as unknown, servidorPendente = false } = {}) {
  const ev: string[] = [];
  const temSessao = () => [...doc.m.keys()].some((k) => /^sb-.+-auth-token(\.\d+)?$/.test(k));
  const limpar = () => {
    for (const k of [...doc.m.keys()]) if (k.startsWith("sb-")) doc.m.delete(k);
  };
  return {
    ev,
    async signOut({ scope }: { scope: "local" | "global" | "others" }) {
      ev.push(`signOut:${scope}`);
      if (temSessao()) {
        if (!rede) return { error: new TypeError("Failed to fetch") };
        ev.push(`rede:${scope}`);
      }
      if (erroLocal) return { error: erroLocal };
      limpar();
      ev.push("limpo");
      return { error: null };
    },
    admin: {
      signOut(jwt: string, scope?: string) {
        ev.push(`servidor:${scope}:${jwt}`);
        if (servidorPendente) return new Promise<{ data: null; error: unknown }>(() => {});
        return Promise.resolve({ data: null, error: rede ? null : new TypeError("Failed to fetch") });
      },
    },
  };
}

const comSessao = () => documento({ [CHAVE]: valorSessao("tok-1"), outro: "x" });
const comSessaoEmPedacos = () => {
  const v = valorSessao("tok-2");
  return documento({ [`${CHAVE}.0`]: v.slice(0, 20), [`${CHAVE}.1`]: v.slice(20), [`${CHAVE}-code-verifier`]: "cv", outro: "x" });
};

// ── Os cookies da sessão ─────────────────────────────────────────────────────
test("cookiesDaSessao: a chave, os pedaços e o code-verifier — e mais nada", () => {
  assert.deepEqual(cookiesDaSessao(comSessaoEmPedacos().cookie).sort(), [`${CHAVE}-code-verifier`, `${CHAVE}.0`, `${CHAVE}.1`]);
  assert.deepEqual(cookiesDaSessao(comSessao().cookie), [CHAVE]);
  assert.deepEqual(cookiesDaSessao("outro=1; sb-x-outra-coisa=2"), []);
});

test("tokenDosCookies lê o token inteiro ou em pedaços, sem rede; lixo dá null", () => {
  assert.equal(tokenDosCookies(comSessao().cookie), "tok-1");
  assert.equal(tokenDosCookies(comSessaoEmPedacos().cookie), "tok-2");
  assert.equal(tokenDosCookies("outro=1"), null);
  assert.equal(tokenDosCookies(`${CHAVE}=base64-%%%`), null);
});

test("apagarCookiesDaSessao tira os cookies da sessão e deixa os outros", () => {
  const d = comSessaoEmPedacos();
  apagarCookiesDaSessao(d);
  assert.deepEqual([...d.m.keys()], ["outro"]);
});

// ── A saída de facto ─────────────────────────────────────────────────────────
test("com rede: limpeza local primeiro, depois a revogação no servidor; o cookie sai", async () => {
  const d = comSessao();
  const a = auth(d);
  await terminarSessaoPorTempo(a, d);
  assert.deepEqual([...d.m.keys()], ["outro"], "o cookie saiu");
  assert.deepEqual(a.ev, ["signOut:local", "limpo", "servidor:local:tok-1"], "local primeiro, sem rede; servidor depois");
});

test("SEM REDE (Failed to fetch): a sessão termina na mesma — o cookie sai e não se volta ao estado guardado", async () => {
  for (const d of [comSessao(), comSessaoEmPedacos()]) {
    const a = auth(d, { rede: false });
    await terminarSessaoPorTempo(a, d);
    assert.deepEqual([...d.m.keys()], ["outro"], "o cookie saiu sem rede");
    assert.ok(a.ev.includes("limpo"));
    assert.ok(!a.ev.includes("signOut:global"), "nunca a saída global");
  }
});

test("a revogação no servidor não bloqueia: a saída acaba mesmo com o servidor pendurado", async () => {
  const d = comSessao();
  const a = auth(d, { servidorPendente: true });
  const fim = await Promise.race([terminarSessaoPorTempo(a, d).then(() => "acabou"), new Promise((r) => setTimeout(() => r("pendurou"), 200))]);
  assert.equal(fim, "acabou");
  assert.ok(a.ev.includes("servidor:local:tok-1"), "a revogação foi tentada");
});

test("o erro da limpeza local não se engole: a saída falha (e nada segue como se tivesse saído)", async () => {
  const d = comSessao();
  const erro = new Error("storage");
  await assert.rejects(terminarSessaoPorTempo(auth(d, { erroLocal: erro }), d), (e) => e === erro);
});

test("sem sessão nos cookies: limpa, e não há revogação a tentar", async () => {
  const d = documento({ outro: "x" });
  const a = auth(d);
  await terminarSessaoPorTempo(a, d);
  assert.deepEqual(a.ev, ["signOut:local", "limpo"]);
});

// ── A ligação no vigia ───────────────────────────────────────────────────────
test("o vigia espera pela saída de facto ANTES de mexer na store, na marca e na página", () => {
  const vigia = ler("src/components/auth-provider.tsx");
  const corpo = vigia.slice(vigia.indexOf("function sairPorTempo"));
  const funcao = corpo.slice(0, corpo.indexOf("\n}\n"));
  const i = funcao.indexOf("await terminarSessaoPorTempo(");
  assert.ok(i > 0, "espera pela saída");
  for (const depois of ["useAuthStore.getState().signOut()", "marcarSessaoVencida()", "window.location.href = saida.navegar", "routerRef.current.refresh()"]) {
    assert.ok(funcao.indexOf(depois) > i, `${depois} só depois da saída`);
  }
  assert.doesNotMatch(vigia, /auth\.signOut\(/, "o vigia não chama o signOut direto (vai pela saída de facto)");
  assert.doesNotMatch(funcao, /terminarSessaoPorTempo\([^)]*\)\s*\.catch/, "o erro da limpeza local não se engole");
  // a própria limpeza local dispara o SIGNED_OUT nesta aba: uma saída de cada vez (sem laço)
  assert.match(funcao, /if \(saindo \|\| typeof window === "undefined"\) return;\n\s+saindo = true;\n\s+try \{/);
  assert.match(funcao, /\} finally \{\n\s+saindo = false;\n\s+\}/);
});

test("a saída de facto usa o escopo das 24h (local), nunca o global", () => {
  const f = ler("src/lib/sessao/terminar-sessao.ts");
  assert.match(f, /signOut\(\{ scope: ESCOPO_EXPIRACAO_24H \}\)/);
  assert.doesNotMatch(f, /"global"/);
});
