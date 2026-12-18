import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { prefetchDoLink } from "./prefetch-do-link.ts";

/**
 * Pré-carregamento só com intenção nos links do painel logado (decisão do coordenador, §39; a 4.ª via das Dúvidas do
 * #4855). Medido no laboratório em 18/12/2026 (main 0c573e66e, morador, 390 px): ao abrir, cada tela pré-carregava
 * todos os links visíveis — Pedidos 24 pedidos, /dashboard 18, Conta 27 — e cada um passa pelo proxy, que pergunta ao
 * login (getUser). No painel, o link passa a pré-carregar quando há intenção (o rato por cima, o dedo toca, o foco do
 * teclado), e não quando aparece no ecrã. Fora do painel nada muda; quem escolheu o prefetch à mão fica com a escolha.
 */
const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");

test("no painel, sem intenção, o link não pré-carrega; com intenção, volta ao pré-carregamento normal do Next", () => {
  assert.equal(prefetchDoLink({ explicito: undefined, noPainel: true, intencao: false }), false);
  assert.equal(prefetchDoLink({ explicito: undefined, noPainel: true, intencao: true }), null);
});

test("fora do painel nada muda: o link fica com o padrão do Next (sem prefetch passado)", () => {
  assert.equal(prefetchDoLink({ explicito: undefined, noPainel: false, intencao: false }), undefined);
  assert.equal(prefetchDoLink({ explicito: undefined, noPainel: false, intencao: true }), undefined);
});

test("o prefetch escolhido à mão vale sempre, no painel ou fora (os logotipos do E1025 seguem com false)", () => {
  for (const noPainel of [true, false])
    for (const intencao of [true, false]) {
      assert.equal(prefetchDoLink({ explicito: false, noPainel, intencao }), false);
      assert.equal(prefetchDoLink({ explicito: true, noPainel, intencao }), true);
      assert.equal(prefetchDoLink({ explicito: null, noPainel, intencao }), null);
      assert.equal(prefetchDoLink({ explicito: "auto", noPainel, intencao }), "auto");
    }
});

test("o Link da casa: intenção = rato por cima, toque ou foco; os handlers de quem usa o link continuam a correr", () => {
  const link = ler("src/components/ui/link.tsx");
  assert.match(link, /^"use client";/);
  assert.match(link, /import NextLink from "next\/link";/);
  assert.match(link, /prefetchDoLink\(\{ explicito: prefetch, noPainel, intencao \}\)/);
  for (const evento of ["onMouseEnter", "onTouchStart", "onFocus"]) {
    assert.match(link, new RegExp(`${evento}=\\{\\(e\\) => \\{\\s*marcar\\(\\);\\s*${evento}\\?\\.\\(e\\);`), evento);
  }
  // Sem prefetch passado, o NextLink não recebe a chave (o padrão do Next fica intacto fora do painel).
  assert.match(link, /\.\.\.\(efetivo === undefined \? \{\} : \{ prefetch: efetivo \}\)/);
});

test("o painel logado liga o modo com intenção: o layout do (dashboard) envolve a casca no contexto", () => {
  const layout = ler("src/app/(dashboard)/layout.tsx");
  assert.match(layout, /<PreCarregarComIntencao>\s*<AuthGuard>/);
  assert.match(layout, /<\/AuthGuard>\s*<\/PreCarregarComIntencao>/);
  assert.match(ler("src/components/ui/link.tsx"), /export function PreCarregarComIntencao\(/);
});

function fontes(dir: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(join(RAIZ, dir))) {
    const p = `${dir}/${n}`;
    if (statSync(join(RAIZ, p)).isDirectory()) out.push(...fontes(p));
    else if (/\.(ts|tsx)$/.test(n) && !/\.test\.tsx?$/.test(n)) out.push(p);
  }
  return out;
}

test("ninguém usa o next/link direto: todo link passa pelo Link da casa (senão volta a pré-carregar ao aparecer)", () => {
  const diretos = fontes("src").filter((f) => f !== "src/components/ui/link.tsx" && /from\s+["']next\/link["']/.test(ler(f)));
  assert.deepEqual(diretos, []);
  const casa = fontes("src").filter((f) => /from\s+["']@\/components\/ui\/link["']/.test(ler(f)));
  assert.ok(casa.length >= 230, `só ${casa.length} ficheiros com o Link da casa`);
});
