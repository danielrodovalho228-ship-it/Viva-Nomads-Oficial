/*
  E1490 — Segurança sem "Carregando…" no primeiro quadro. O EstadoDeRelance (topo de Conta › Segurança) desenhava
  <p>Carregando…</p> enquanto as três leituras não chegavam, também no HTML do servidor, dentro do [data-painel-main]:
  partia a t361 C6 ("nenhum 'Carregando…' na Conta"). A carga passa a ser um bloco sem texto (SkeletonLinhas, o mesmo
  das duas etapas na mesma página), com o painel em aria-busy. Nenhum componente da página escreve "Carregando…".
  Roda: node --test --experimental-strip-types src/lib/seguranca/e1490-relance-sem-carregando.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));

test("E1490-1 o relance carrega sem texto: SkeletonLinhas dentro do painel em aria-busy", () => {
  const c = ler("src/components/seguranca/estado-relance.tsx");
  assert.doesNotMatch(c, /Carregando/, "nenhum texto de carga no relance");
  assert.match(c, /import \{ SkeletonLinhas \} from "@\/components\/ui\/skeleton";/);
  assert.match(
    c,
    /if \(!entrada\)\s*return \(\s*<Panel title=\{TITULO_RELANCE\} data-testid="estado-relance" aria-busy>\s*<SkeletonLinhas linhas=\{3\} \/>\s*<\/Panel>\s*\);/,
    "o bloco de carga ocupa o lugar das três linhas",
  );
});

test("E1490-2 nenhum componente da página de Segurança escreve 'Carregando…' visível", () => {
  const p = ler("src/app/(dashboard)/dashboard/conta/seguranca/page.tsx");
  assert.doesNotMatch(p, /Carregando…/);
  const usados = [...p.matchAll(/from "@\/components\/seguranca\/([a-z0-9-]+)"/g)].map((m) => m[1]);
  assert.ok(usados.includes("estado-relance") && usados.includes("sessoes-aparelhos"), usados.join(","));
  for (const nome of usados) {
    const c = ler(`src/components/seguranca/${nome}.tsx`);
    assert.doesNotMatch(c, /Carregando…|>\s*Carregando|["'`]Carregando/, `${nome}: texto "Carregando" como conteúdo`);
  }
});
