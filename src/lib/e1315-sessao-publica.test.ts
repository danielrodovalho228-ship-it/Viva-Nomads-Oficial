/* Roda: node --test src/lib/e1315-sessao-publica.test.ts
  E1315 (especificação fechada do coordenador, ORDEM-DUET-1820): a sessão continua a acabar às 24 horas em qualquer
  página. Numa página pública a pessoa fica onde está, já como visitante (a sessão termina, a página atualiza-se, sem
  navegação, e fica uma marca de uso único em sessionStorage). Numa área protegida vai para /auth?expired=1 com o
  destino guardado. A lista do que é protegido é UMA só função pura, rotaProtegida(caminho), partilhada pela guarda das
  rotas (proxy) e pelo vigia das 24 horas.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { rotaProtegida } from "./auth/rota-protegida.ts";
import {
  CHAVE_SESSAO_VENCIDA,
  SESSAO_MAX_MS,
  avisarSessaoVencida,
  marcarSessaoVencida,
  saidaPorTempo,
  sessaoVencida,
} from "./auth/sessao-vencida.ts";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));

/** Armazenamento de mentira (o sessionStorage do navegador). */
function memoria() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => (m.has(k) ? m.get(k)! : null),
    setItem: (k: string, v: string) => void m.set(k, String(v)),
    removeItem: (k: string) => void m.delete(k),
    m,
  };
}
/** Armazenamento indisponível (modo privado, bloqueado): todas as chamadas rebentam. */
const quebrado = {
  getItem: () => {
    throw new Error("SecurityError");
  },
  setItem: () => {
    throw new Error("QuotaExceededError");
  },
  removeItem: () => {
    throw new Error("SecurityError");
  },
};

// ── A lista única ─────────────────────────────────────────────────────────────
/** A regra que a guarda das rotas usava antes da extração (proxy.ts, isProtected) — o oráculo do "sem mudar". */
function regraAntigaDoProxy(pathname: string): boolean {
  const isPedidosRoute = pathname !== "/pedidos/novo" && (pathname === "/pedidos" || pathname.startsWith("/pedidos/"));
  return pathname.startsWith("/dashboard") || pathname.startsWith("/qualificar") || isPedidosRoute || pathname.startsWith("/admin");
}
const CAMINHOS = [
  "/", "/buscar", "/imoveis/abc-123", "/cidades/uberlandia", "/precos", "/auth", "/auth/reset", "/parceiros",
  "/dashboard", "/dashboard/conta/perfil", "/dashboard/imoveis/novo", "/qualificar", "/admin", "/admin/2fa/refazer",
  "/pedidos", "/pedidos/novo", "/pedidos/123", "/pedidosx", "/simulador",
];

test("R1: rotaProtegida decide exatamente como a guarda das rotas decidia (nenhum caminho muda)", () => {
  for (const c of CAMINHOS) assert.equal(rotaProtegida(c), regraAntigaDoProxy(c), c);
});

test("R2: a query e a âncora não mudam a decisão", () => {
  assert.equal(rotaProtegida("/qualificar?imovel=1"), true);
  assert.equal(rotaProtegida("/pedidos/novo?x=1"), false);
  assert.equal(rotaProtegida("/buscar#mapa"), false);
});

test("S1 (estática): a guarda das rotas e o vigia das 24 horas importam a mesma rotaProtegida; não há outra lista", () => {
  const proxy = ler("src/proxy.ts");
  const vigia = ler("src/components/auth-provider.tsx");
  for (const f of [proxy, vigia]) assert.match(f, /import \{ rotaProtegida \} from "@\/lib\/auth\/rota-protegida";/);
  assert.match(proxy, /const protegidaPorPrefixo = rotaProtegida\(pathname\);/);
  assert.match(proxy, /const isProtected = rotaProtegida\(pathname\);/);
  assert.doesNotMatch(proxy, /isPedidosRoute/);
  assert.doesNotMatch(proxy, /startsWith\("\/dashboard"\)\s*\|\|/, "a lista antiga saiu do proxy");
  assert.doesNotMatch(vigia, /startsWith\("\/(dashboard|qualificar|admin|pedidos)/, "o vigia não tem lista própria");
  assert.match(vigia, /rotaProtegida\(/);
});

// ── O que acontece quando a sessão vence ─────────────────────────────────────
test("as 24 horas ficam iguais", () => {
  assert.equal(SESSAO_MAX_MS, 24 * 60 * 60 * 1000);
  assert.equal(sessaoVencida(1_000, 1_000 + SESSAO_MAX_MS), false);
  assert.equal(sessaoVencida(1_000, 1_000 + SESSAO_MAX_MS + 1), true);
  assert.equal(sessaoVencida(null, Date.now()), false);
});

test("S2: a sessão vence em /, em /buscar e num anúncio — sem navegação, a página atualiza-se e fica a marca", () => {
  for (const [pathname, search] of [["/", ""], ["/buscar", "?cidade=uberlandia"], ["/imoveis/abc-123", ""]]) {
    assert.deepEqual(saidaPorTempo({ protegida: rotaProtegida(pathname), pathname, search }), { navegar: null, atualizar: true, marcar: true }, pathname);
  }
});

test("S3: a sessão vence em /dashboard/... — vai para /auth?expired=1 com o destino guardado", () => {
  const s = saidaPorTempo({ protegida: rotaProtegida("/dashboard/conta/perfil"), pathname: "/dashboard/conta/perfil", search: "?aba=dados" });
  assert.equal(s.atualizar, false);
  assert.equal(s.marcar, false);
  assert.equal(s.navegar, `/auth?expired=1&redirect=${encodeURIComponent("/dashboard/conta/perfil?aba=dados")}`);
  const q = saidaPorTempo({ protegida: true, pathname: "/qualificar", search: "?imovel=9" });
  assert.equal(new URL(q.navegar!, "https://x").searchParams.get("redirect"), "/qualificar?imovel=9");
});

test("na própria entrada (/auth) não há navegação nem marca", () => {
  assert.deepEqual(saidaPorTempo({ protegida: false, pathname: "/auth", search: "?senha=1" }), { navegar: null, atualizar: true, marcar: false });
});

// ── O aviso, uma vez ─────────────────────────────────────────────────────────
test("S4: depois de uma saída em silêncio, chegar à entrada vindo de uma área protegida mostra o aviso uma vez", () => {
  const arm = memoria();
  marcarSessaoVencida(arm);
  assert.ok(arm.m.has(CHAVE_SESSAO_VENCIDA));
  const vindoDoPainel = new URLSearchParams({ redirect: "/dashboard" });
  assert.equal(avisarSessaoVencida(vindoDoPainel, arm), true);
  assert.equal(arm.m.has(CHAVE_SESSAO_VENCIDA), false, "a marca usa-se uma vez e apaga-se");
  assert.equal(avisarSessaoVencida(vindoDoPainel, arm), false, "na vez seguinte já não aparece");
});

test("S4: a marca não se gasta numa entrada que não veio de uma área protegida", () => {
  const arm = memoria();
  marcarSessaoVencida(arm);
  assert.equal(avisarSessaoVencida(new URLSearchParams(), arm), false);
  assert.equal(avisarSessaoVencida(new URLSearchParams({ redirect: "/imoveis/abc" }), arm), false);
  assert.ok(arm.m.has(CHAVE_SESSAO_VENCIDA), "a marca espera pela área protegida");
  assert.equal(avisarSessaoVencida(new URLSearchParams({ redirect: "/qualificar?imovel=1" }), arm), true);
});

test("o ?expired=1 de hoje continua a mostrar o aviso (e limpa uma marca que houver)", () => {
  const arm = memoria();
  marcarSessaoVencida(arm);
  assert.equal(avisarSessaoVencida(new URLSearchParams({ expired: "1", redirect: "/dashboard" }), arm), true);
  assert.equal(arm.m.has(CHAVE_SESSAO_VENCIDA), false);
  assert.equal(avisarSessaoVencida(new URLSearchParams({ expired: "1" }), null), true);
});

test("S5: sem armazenamento disponível nada rebenta — só falta o aviso", () => {
  assert.doesNotThrow(() => marcarSessaoVencida(quebrado));
  assert.doesNotThrow(() => marcarSessaoVencida(null));
  assert.equal(avisarSessaoVencida(new URLSearchParams({ redirect: "/dashboard" }), quebrado), false);
  assert.equal(avisarSessaoVencida(new URLSearchParams({ redirect: "/dashboard" }), null), false);
});

// ── A ligação no vigia e na entrada ──────────────────────────────────────────
test("S2/S3 (ligação): o vigia termina a sessão SEMPRE e só navega quando a regra manda; senão atualiza a página", () => {
  const vigia = ler("src/components/auth-provider.tsx");
  const corpo = vigia.slice(vigia.indexOf("function sairPorTempo"));
  assert.match(corpo, /auth\.signOut\(\{ scope: ESCOPO_EXPIRACAO_24H \}\)/, "a sessão termina (o mutante de segurança)");
  assert.match(corpo, /useAuthStore\.getState\(\)\.signOut\(\)/);
  // a sessão termina SEMPRE, sem condição: as duas saídas são instruções do corpo, não ramos de um if
  const funcao = corpo.slice(0, corpo.indexOf("\n}\n"));
  assert.match(funcao, /\n  useAuthStore\.getState\(\)\.signOut\(\);\n/, "a store sai sempre");
  assert.match(funcao, /\n  await createClient\(\)\s*\?\.auth\.signOut\(\{ scope: ESCOPO_EXPIRACAO_24H \}\)/, "o Supabase sai sempre");
  assert.equal((funcao.match(/\bif \(/g) ?? []).length, 4, "só os ifs da regra (janela, marca, navegar, atualizar)");
  // o relógio desta aba sai pelas 24h em qualquer página (a regra da página decide depois, dentro de sairPorTempo)
  assert.match(vigia, /if \(sessaoVencida\(s\.sessionStartedAt, Date\.now\(\)\)\) void sairPorTempo\(routerRef\);/);
  assert.match(corpo, /saidaPorTempo\(\{ protegida: rotaProtegida\(pathname\), pathname, search \}\)/);
  assert.match(corpo, /if \(saida\.marcar\) marcarSessaoVencida\(\)/);
  assert.match(corpo, /if \(saida\.navegar\) window\.location\.href = saida\.navegar;\s*else if \(saida\.atualizar\) routerRef\.current\.refresh\(\);/);
  assert.doesNotMatch(vigia, /\/auth\?expired=1"/, "a navegação fixa para a entrada saiu");
  // as duas portas de saída usam a mesma regra: o relógio desta aba e a saída que chega de outra aba
  assert.equal((vigia.match(/sairPorTempo\(/g) ?? []).length >= 3, true);
});

test("S4 (ligação): a entrada lê o aviso pela regra única, com o texto de hoje", () => {
  const entrada = ler("src/app/auth/page.tsx");
  assert.match(entrada, /if \(avisarSessaoVencida\(params\)\) \{/);
  assert.match(entrada, /setNotice\("Sua sessão de 24h expirou\. Entre novamente para continuar\."\)/);
  assert.doesNotMatch(entrada, /params\.get\("expired"\) === "1"/);
});
