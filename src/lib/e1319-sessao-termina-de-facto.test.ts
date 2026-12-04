/* Roda: node --test src/lib/e1319-sessao-termina-de-facto.test.ts
  E1319 (julgamento do coordenador, ORDEM-DUET-1854): às 24 horas a sessão termina DE FACTO — o cookie sai e a pessoa
  não volta ao estado guardado, mesmo sem rede. Ordem: (1) limpeza local, sem rede, e espera-se por ela; (2) tentativa
  de revogar no servidor do Auth, sem bloquear; (3) só depois navegar ou atualizar a página.
  O mundo de mentira imita o auth-js 2.108: o signOut com sessão chama a rede e, se a rede falha ("Failed to fetch"),
  devolve o erro SEM apagar a sessão — era o defeito. Sem sessão no armazenamento, o signOut apaga sem rede.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { DEFAULT_COOKIE_OPTIONS } from "@supabase/ssr";
import { apagarCookiesDaSessao, cookiesDaSessao, terminarSessaoPorTempo, tokenDosCookies } from "./sessao/terminar-sessao.ts";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { limparChavesLocais } from "./local-keys.ts";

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

test("apagarCookiesDaSessao tira os cookies da sessão e deixa os outros — com path=/ (vale em qualquer página, também nas aninhadas)", () => {
  const d = comSessaoEmPedacos();
  const escritas: string[] = [];
  const espiao = {
    get cookie() {
      return d.cookie;
    },
    set cookie(linha: string) {
      escritas.push(linha);
      d.cookie = linha;
    },
  };
  apagarCookiesDaSessao(espiao);
  assert.deepEqual([...d.m.keys()], ["outro"]);
  assert.equal(escritas.length, 3);
  for (const l of escritas) assert.match(l, /;\s*path=\/(;|$)/i, `com path=/: ${l}`);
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

// ── S5: sem armazenamento a saída não pára a meio (achado da Pista 3, ORDEM-DUET-1855) ──
function armazenamento(inicial: Record<string, string>) {
  const m = new Map(Object.entries(inicial));
  return {
    m,
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    removeItem: (k: string) => void m.delete(k),
  };
}

function comJanela(janela: object, f: () => void) {
  const g = globalThis as { window?: unknown };
  const antes = g.window;
  g.window = janela;
  try {
    f();
  } finally {
    g.window = antes;
  }
}

test("S5: com o sessionStorage negado, a limpeza das chaves locais não rebenta e limpa o localStorage", () => {
  const local = armazenamento({ "vivanomads-novo-draft:u": "x", outro: "y" });
  const janela = {
    localStorage: local,
    get sessionStorage(): never {
      throw new DOMException("bloqueado", "SecurityError");
    },
  };
  comJanela(janela, () => assert.doesNotThrow(() => limparChavesLocais()));
  assert.deepEqual([...local.m.keys()], ["outro"], "o localStorage limpou-se na mesma");
});

test("S5: com os dois armazenamentos negados, a limpeza não rebenta", () => {
  const janela = {
    get localStorage(): never {
      throw new DOMException("bloqueado", "SecurityError");
    },
    get sessionStorage(): never {
      throw new DOMException("bloqueado", "SecurityError");
    },
  };
  comJanela(janela, () => assert.doesNotThrow(() => limparChavesLocais()));
});

test("S5 (ligação): o signOut do Supabase não depende da limpeza das chaves (a saída de facto vem antes da store)", () => {
  const vigia = ler("src/components/auth-provider.tsx");
  const funcao = vigia.slice(vigia.indexOf("function sairPorTempo"));
  assert.ok(funcao.indexOf("await terminarSessaoPorTempo(") < funcao.indexOf("useAuthStore.getState().signOut()"));
  assert.doesNotMatch(ler("src/lib/sessao/terminar-sessao.ts"), /limparChavesLocais|useAuthStore/, "a saída de facto não passa pela store");
});

// ── ORDEM-DUET-1867 (A): a condição de apagarCookiesDaSessao, presa ──
// A limpeza local apaga por document.cookie, com path=/ e sem Domain. Só funciona se os cookies da sessão forem do
// próprio domínio (sem atributo Domain) e não forem HttpOnly. Confirmado no código: nenhum dos três sítios que criam o
// cliente Supabase passa cookieOptions, e os setAll repassam as opções da biblioteca sem acrescentar nada — logo valem as
// DEFAULT_COOKIE_OPTIONS do @supabase/ssr (path "/", httpOnly false, sem domain). Esta trava falha se alguém configurar
// um domain ou o httpOnly nesses cookies (ou a biblioteca mudar o padrão) sem mexer na função de apagar.
function fontesDe(dir: string): string[] {
  return readdirSync(join(process.cwd(), dir), { withFileTypes: true }).flatMap((e) => {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) return e.name === "node_modules" ? [] : fontesDe(p);
    return /\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : [];
  });
}

test("CK1 as opções por defeito dos cookies da sessão: path=/, sem HttpOnly e sem domínio", () => {
  const o = DEFAULT_COOKIE_OPTIONS as Record<string, unknown>;
  assert.equal(o.path, "/");
  assert.equal(o.httpOnly, false);
  assert.equal(o.domain, undefined);
});

test("CK2 os criadores do cliente Supabase são estes três, e nenhum passa cookieOptions, domain ou httpOnly", () => {
  const criadores = fontesDe("src").filter((f) => /\bcreate(Browser|Server)Client\(/.test(ler(f))).sort();
  assert.deepEqual(criadores, ["src/lib/supabase/client.ts", "src/lib/supabase/server.ts", "src/proxy.ts"], "um criador novo pede revisão desta trava");
  for (const f of criadores) {
    const fonte = ler(f);
    assert.doesNotMatch(fonte, /cookieOptions/, `${f}: cookieOptions mudaria domain/httpOnly dos cookies da sessão`);
    assert.doesNotMatch(fonte, /\bdomain\b/i, `${f}: domain`);
  }
  // O único httpOnly do proxy é o do cookie do painel admin (não é cookie da sessão do Supabase).
  assert.equal((ler("src/proxy.ts").match(/httpOnly/g) ?? []).length, 1);
  assert.match(ler("src/proxy.ts"), /COOKIE_ADMIN_ATIVO, String\(agora\), \{\s*httpOnly: true/);
  for (const f of ["src/lib/supabase/client.ts", "src/lib/supabase/server.ts"]) assert.doesNotMatch(ler(f), /httpOnly/, f);
});

test("CK3 os setAll repassam as opções da biblioteca como vêm (servidor e proxy)", () => {
  const servidor = ler("src/lib/supabase/server.ts");
  assert.match(servidor, /cookieStore\.set\(name, value, options\)/);
  const renovados = ler("src/lib/supabase/cookies-renovados.ts");
  assert.match(renovados, /lista\.forEach\(\(\{ name, value, options \}\) => set\(name, value, options\)\)/);
  assert.doesNotMatch(renovados, /domain|httpOnly/i);
  const proxy = ler("src/proxy.ts");
  assert.match(proxy, /setAll: \(lista\) => ponto\.setAll\(lista\)/);
});

test("CK4 a função de apagar casa com essas opções: path=/ e sem Domain", () => {
  const fonte = ler("src/lib/sessao/terminar-sessao.ts");
  assert.match(fonte, /doc\.cookie = `\$\{nome\}=; Max-Age=0; path=\/; SameSite=Lax`/);
  assert.doesNotMatch(fonte, /Domain=/i);
});
