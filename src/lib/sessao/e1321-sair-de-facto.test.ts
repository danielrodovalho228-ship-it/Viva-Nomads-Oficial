/* Roda: node --test src/lib/sessao/e1321-sair-de-facto.test.ts
  E1321 (classe B, sessão; ORDEM-DUET-1857, a Dúvida 6 do 4353): o "Sair" à mão usa a MESMA saída de facto do E1319.
  Antes, o "Sair" chamava o signOut do Supabase e engolia o erro: sem rede, o auth-js devolvia "Failed to fetch" SEM
  apagar a sessão — o cookie ficava e a pessoa, ao voltar, continuava dentro. Agora a ordem é a do E1319: (1) os cookies
  da sessão saem sem rede, e espera-se pela limpeza; (2) a revogação no servidor do Auth tenta-se sem bloquear; (3) só
  depois a store e a navegação. O escopo é o do "Sair" (E391): local, só este aparelho.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { sairDeFacto, terminarSessaoPorTempo } from "./terminar-sessao.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));
const CHAVE = "sb-abcdefgh-auth-token";
const b64url = (s: string) => Buffer.from(s, "utf8").toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const valorSessao = (token: string) => "base64-" + b64url(JSON.stringify({ access_token: token, refresh_token: "r", user: { id: "u" } }));

/** document.cookie de mentira (o mesmo do E1319): o getter junta, o setter grava ou apaga (Max-Age=0). */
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

/** O Auth de mentira (auth-js 2.108): com sessão guardada chama a rede; sem rede devolve o erro SEM apagar. */
function auth(doc: ReturnType<typeof documento>, { rede = true, erroLocal = null as unknown, servidorPendente = false } = {}) {
  const ev: string[] = [];
  const temSessao = () => [...doc.m.keys()].some((k) => /^sb-.+-auth-token(\.\d+)?$/.test(k));
  return {
    ev,
    async signOut({ scope }: { scope: "local" | "global" | "others" }) {
      ev.push(`signOut:${scope}`);
      if (temSessao()) {
        if (!rede) return { error: new TypeError("Failed to fetch") };
        ev.push(`rede:${scope}`);
      }
      if (erroLocal) return { error: erroLocal };
      for (const k of [...doc.m.keys()]) if (k.startsWith("sb-")) doc.m.delete(k);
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

// ── A saída de facto do "Sair" ───────────────────────────────────────────────
test("U1 com rede: os cookies saem primeiro (sem rede), depois a revogação no servidor — escopo local", async () => {
  const d = comSessao();
  const a = auth(d);
  await sairDeFacto(a, d);
  assert.deepEqual([...d.m.keys()], ["outro"], "o cookie saiu");
  assert.deepEqual(a.ev, ["signOut:local", "limpo", "servidor:local:tok-1"]);
});

test("U2 SEM REDE (Failed to fetch): o Sair termina a sessão na mesma — o cookie sai (inteiro e em pedaços)", async () => {
  for (const d of [comSessao(), comSessaoEmPedacos()]) {
    const a = auth(d, { rede: false });
    await sairDeFacto(a, d);
    assert.deepEqual([...d.m.keys()], ["outro"], "o cookie saiu sem rede");
    assert.ok(a.ev.includes("limpo"));
  }
});

test("U3 a revogação no servidor não bloqueia o Sair", async () => {
  const d = comSessao();
  const a = auth(d, { servidorPendente: true });
  const fim = await Promise.race([sairDeFacto(a, d).then(() => "acabou"), new Promise((r) => setTimeout(() => r("pendurou"), 200))]);
  assert.equal(fim, "acabou");
  assert.ok(a.ev.includes("servidor:local:tok-1"));
});

test("U4 o erro da limpeza local não se engole: o Sair falha (e nada segue como se tivesse saído)", async () => {
  const d = comSessao();
  const erro = new Error("storage");
  await assert.rejects(sairDeFacto(auth(d, { erroLocal: erro }), d), (e) => e === erro);
});

test("U5 o Sair nunca é global (só este aparelho, E391); a saída das 24h fica igual", async () => {
  for (const sair of [sairDeFacto, terminarSessaoPorTempo]) {
    const d = comSessao();
    const a = auth(d, { rede: false });
    await sair(a, d);
    assert.ok(a.ev.every((e) => !e.includes("global")), a.ev.join(","));
  }
});

// ── Uma sequência só ─────────────────────────────────────────────────────────
test("S1 a sequência da saída de facto vive UMA vez: as duas saídas (24h e Sair) delegam nela com o seu escopo", () => {
  const f = ler("src/lib/sessao/terminar-sessao.ts");
  assert.equal((f.match(/auth\.signOut\(/g) ?? []).length, 1, "um só signOut local");
  assert.equal((f.match(/auth\.admin\.signOut\(/g) ?? []).length, 1, "uma só revogação no servidor");
  assert.equal((f.match(/apagarCookiesDaSessao\(doc\)/g) ?? []).length, 1, "uma só limpeza dos cookies");
  assert.match(f, /export async function terminarSessaoPorTempo\([^)]*\)[^{]*\{\s*return terminarDeFacto\(auth, ESCOPO_EXPIRACAO_24H, doc\);\s*\}/);
  assert.match(f, /export async function sairDeFacto\([^)]*\)[^{]*\{\s*return terminarDeFacto\(auth, ESCOPO_SAIR, doc\);\s*\}/);
  assert.doesNotMatch(f, /"global"|ESCOPO_SAIR_DE_TODOS|ESCOPO_EXCLUIR_CONTA/);
});

// ── A ligação nos dois "Sair" ────────────────────────────────────────────────
/** O corpo de uma função (do nome até à chaveta que a fecha, pela indentação). */
function corpoDe(fonte: string, inicio: string): string {
  const i = fonte.indexOf(inicio);
  assert.ok(i >= 0, `existe: ${inicio}`);
  const resto = fonte.slice(i);
  const ind = (fonte.slice(fonte.lastIndexOf("\n", i) + 1, i).match(/^\s*/) ?? [""])[0];
  const fim = resto.indexOf(`\n${ind}}`);
  return resto.slice(0, fim);
}

// Asserção alterada (E1427, menu único): o "Sair" da casca saiu da dashboard-shell para lib/sessao/sair-da-casca.ts, a
// sequência única que o painel e as páginas públicas com sessão (o Sair do menu único) chamam. A ordem é a mesma.
for (const [nome, ficheiro, inicio, navegar, limpar] of [
  ["L1 menu da Conta (useSair)", "src/components/account/use-sair.ts", "return async function sair()", 'router.replace("/app/boas-vindas")', "signOut();"],
  ["L2 casca (painel e páginas públicas)", "src/lib/sessao/sair-da-casca.ts", "export async function sairDaCasca(", 'irPara("/")', "limparStore();"],
] as const) {
  test(`${nome}: espera pela saída de facto ANTES da store e da navegação; não chama o signOut direto; não engole o erro`, () => {
    const fonte = ler(ficheiro);
    const f = corpoDe(fonte, inicio);
    const i = f.indexOf("await sairDeFacto(");
    assert.ok(i > 0, "espera pela saída de facto");
    for (const depois of [limpar, navegar]) assert.ok(f.indexOf(depois) > i, `${depois} só depois da saída`);
    assert.doesNotMatch(fonte, /auth\.signOut\(/, "o Sair não chama o signOut do Supabase direto (vai pela saída de facto)");
    assert.doesNotMatch(f, /sairDeFacto\([^)]*\)\s*\.catch/, "o erro da limpeza local não se engole");
    assert.match(fonte, /import \{ sairDeFacto \} from "@\/lib\/sessao\/terminar-sessao";/);
    // o token de push deste aparelho continua a sair antes (celular partilhado)
    assert.ok(f.indexOf('localStorage.removeItem("vn-push-token")') < i, "o push sai antes");
  });
}

// Asserção alterada (E1427 produção, Gerente 12/12: o Sair do menu leva à confirmação, tela 18 do mapa): o Sair do menu
// único (painel e páginas públicas) é agora o botão "Sair" da tela /dashboard/sair; a mesma sequência (sairDaCasca)
// passa a ser exigida lá, e o cabeçalho público deixa de ter um Sair seu. O do painel (selo da equipe) fica.
test("E1427: o Sair do painel e o da confirmação do menu único (tela 18) passam pela mesma sequência (sairDaCasca)", () => {
  assert.match(ler("src/components/layout/dashboard-shell.tsx"), /await sairDaCasca\(signOut, \(href\) => router\.push\(href\)\);/);
  assert.match(ler("src/components/menu-unico/confirmar-saida.tsx"), /sairDaCasca\(signOut, \(href\) => router\.push\(href\)\)/);
  assert.doesNotMatch(ler("src/components/menu-unico/cabecalho-publico.tsx"), /signOut|sairDaCasca/, "o cabeçalho público não sai por conta própria");
});
