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
  // E1321: a sequência é partilhada com o "Sair" (terminarDeFacto, com o escopo de quem chama); a das 24h passa o seu.
  assert.match(f, /return terminarDeFacto\(auth, ESCOPO_EXPIRACAO_24H, doc\);/);
  assert.match(f, /signOut\(\{ scope: escopo \}\)/);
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

// ── ORDEM-DUET-1870 (A): o mutante D6 da Pista 3 — opções com domínio definidas noutro ficheiro e passadas por uma
// variável escapavam ao CK2 (que só procura as palavras no ficheiro do criador). Agora prende-se a FORMA EXATA das
// chamadas: o cliente do navegador só com o URL e a chave; o servidor e o proxy só com { cookies: { getAll, setAll } },
// sem segundo objeto, sem espalhar opções vindas de outro lado e sem import de opções.
function argumentosDasChamadas(fonte: string, nome: string): string[] {
  const saida: string[] = [];
  const re = new RegExp(`\\b${nome}\\(`, "g");
  for (let m = re.exec(fonte); m; m = re.exec(fonte)) {
    let i = m.index + m[0].length;
    const inicio = i;
    for (let nivel = 1; nivel > 0; i++) {
      if (i >= fonte.length) throw new Error(`${nome}: parêntese sem fecho`);
      if ("([{".includes(fonte[i])) nivel++;
      else if (")]}".includes(fonte[i])) nivel--;
    }
    saida.push(fonte.slice(inicio, i - 1));
  }
  return saida;
}
/** Parte por vírgulas de nível zero (fora de (), [], {}). */
function partesDeTopo(s: string): string[] {
  const partes: string[] = [];
  let nivel = 0;
  let atual = "";
  for (const c of s) {
    if ("([{".includes(c)) nivel++;
    else if (")]}".includes(c)) nivel--;
    if (c === "," && nivel === 0) {
      partes.push(atual.trim());
      atual = "";
    } else atual += c;
  }
  if (atual.trim()) partes.push(atual.trim());
  return partes;
}
/** As chaves de nível zero de um objeto literal `{ ... }` (falha se não for um objeto literal). */
function chavesDoObjeto(literal: string): string[] {
  const t = literal.trim();
  assert.ok(t.startsWith("{") && t.endsWith("}"), `não é um objeto literal: ${t.slice(0, 40)}`);
  return partesDeTopo(t.slice(1, -1)).map((p) => (/^([A-Za-z_$][\w$]*)\s*[:(]/.exec(p)?.[1] ?? p));
}

test("CK5 o cliente do navegador é criado só com o URL e a chave — sem segundo argumento de opções", () => {
  const fonte = ler("src/lib/supabase/client.ts");
  const chamadas = argumentosDasChamadas(fonte, "createBrowserClient");
  assert.equal(chamadas.length, 1);
  assert.deepEqual(partesDeTopo(chamadas[0]), ["url", "key"]);
  // ORDEM-DUET-1874 (variante E2): o criador vem da biblioteca, não de um ficheiro local que já a chame com opções.
  // Todas as instruções de import, de qualquer forma (com from, só por efeito ou reexportação), e nada dinâmico.
  assert.deepEqual(fonte.match(/^\s*(import|export)\b[^;]*?\bfrom\b[^;]*;|^\s*import\s*["'][^"']+["'];/gm)?.map((l) => l.trim()), [
    'import { createBrowserClient } from "@supabase/ssr";',
    'import type { SupabaseClient } from "@supabase/supabase-js";',
  ]);
  assert.doesNotMatch(fonte, /\bimport\s*\(|\brequire\s*\(/, "sem import dinâmico nem require");
  // url e key são as duas variáveis de ambiente, não algo importado
  assert.match(fonte, /const url = process\.env\.NEXT_PUBLIC_SUPABASE_URL;/);
  assert.match(fonte, /const key = process\.env\.NEXT_PUBLIC_SUPABASE_ANON_KEY;/);
});

test("CK6 o servidor e o proxy passam só { cookies: { getAll, setAll } } — nada de opções importadas nem espalhadas", () => {
  const casos: [string, number, [string, string]][] = [
    ["src/lib/supabase/server.ts", 1, ["url", "key"]],
    ["src/proxy.ts", 2, ["supaUrl", "supaKey"]],
  ];
  for (const [f, n, [u, k]] of casos) {
    const chamadas = argumentosDasChamadas(ler(f), "createServerClient");
    assert.equal(chamadas.length, n, `${f}: número de chamadas`);
    for (const args of chamadas) {
      const partes = partesDeTopo(args);
      assert.equal(partes.length, 3, `${f}: três argumentos`);
      assert.deepEqual(partes.slice(0, 2), [u, k], `${f}: URL e chave`);
      // Asserção alterada (§28, desempenho do morador, 17/12): o cliente do SERVIDOR ganha `global`, com UMA forma só —
      // o fetch que confirma a sessão uma vez por pedido (lib/supabase/usuario-por-pedido.ts). Não leva opção de cookie:
      // a forma é presa aqui, literal, e o módulo não fala de cookieOptions, domain nem httpOnly (abaixo).
      const chaves = chavesDoObjeto(partes[2]);
      if (f === "src/lib/supabase/server.ts") {
        assert.deepEqual(chaves, ["global", "cookies"], `${f}: só global (o fetch por pedido) e cookies`);
        assert.equal(partesDeTopo(partes[2].trim().slice(1, -1))[0], "global: { fetch: fetchComUsuarioPorPedido((...a) => fetch(...a), cookieStore) }");
      } else assert.deepEqual(chaves, ["cookies"], `${f}: só a chave cookies`);
      const cookies = partesDeTopo(partes[2].trim().slice(1, -1)).find((p) => p.startsWith("cookies:"))!.replace(/^cookies:\s*/, "");
      assert.deepEqual(chavesDoObjeto(cookies).sort(), ["getAll", "setAll"], `${f}: cookies só com getAll e setAll`);
      // O único "..." permitido é o repasse dos argumentos do fetch, na forma presa acima.
      assert.doesNotMatch(partes[2].replace("(...a) => fetch(...a)", ""), /\.\.\./, `${f}: nada espalhado nas opções`);
    }
  }
  // Os imports destes dois ficheiros: nada que traga opções de cookies de outro lado.
  const importsDe = (f: string) => [...ler(f).matchAll(/^import [\s\S]*? from "([^"]+)";/gm)].map((m) => m[1]);
  // E1320: entram as duas regras puras da sessão vencida (sem opções de cookies: decidem e filtram nomes).
  // Asserção alterada (§28): entra o fetch por pedido, que não toca em cookies.
  assert.deepEqual(importsDe("src/lib/supabase/server.ts"), ["@supabase/ssr", "next/headers", "@/lib/auth/sessao-vencida", "@/lib/auth/sessao-do-cookie", "./usuario-por-pedido"]);
  const porPedido = ler("src/lib/supabase/usuario-por-pedido.ts");
  assert.doesNotMatch(porPedido, /cookieOptions|domain|httpOnly|^import /im, "o fetch por pedido não traz opções de cookie nem importa nada");
  assert.deepEqual(
    importsDe("src/proxy.ts").filter((m) => /supabase|cookie/i.test(m)),
    ["@supabase/ssr", "@/lib/supabase/cookies-renovados", "@/lib/auth/sessao-do-cookie"],
  );
});

test("CK7 os setAll repassam as opções sem as trocar: as do servidor e as do proxy saem como a biblioteca as dá", () => {
  const servidor = ler("src/lib/supabase/server.ts");
  assert.deepEqual(argumentosDasChamadas(servidor, "cookieStore\\.set"), ["name, value, options"]);
  const renovados = ler("src/lib/supabase/cookies-renovados.ts");
  assert.deepEqual(argumentosDasChamadas(renovados, "set").filter((a) => a.includes("options")), ["name, value, options"]);
  assert.equal(argumentosDasChamadas(ler("src/proxy.ts"), "ponto\\.setAll").join("|"), "lista");
  assert.doesNotMatch(renovados, /^import /m, "cookies-renovados não importa nada (as opções não vêm de outro lado)");
});
