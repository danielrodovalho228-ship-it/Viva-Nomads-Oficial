/*
  Auditoria anti-"cara de IA" (04/12, ordem do Gerente, item 3): transições genéricas fora. Nada de transition-all
  (nem "transition: all") em src/: cada transição nomeia o que anima. O cartão de imóvel da busca anima só o anel de
  destaque (sombra: transition-shadow). As barras de progresso deixam de animar a largura (layout) e passam a crescer
  por transform (scaleX a partir da esquerda), pelo ajudante único escalaDaBarra.
  Roda: node --test src/lib/estilo/transicoes-nomeadas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { escalaDaBarra } from "./barra-progresso.ts";

const RAIZ = new URL("../../", import.meta.url).pathname;
const fontes = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return fontes(p);
    return /\.(tsx?|css)$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
const ler = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");

test("nenhum transition-all nem 'transition: all' em src/", () => {
  const achados: string[] = [];
  for (const p of fontes(RAIZ)) {
    readFileSync(p, "utf8").split("\n").forEach((l, i) => {
      if (/(?<![\w-])transition-all(?![\w-])|transition:\s*all\b/.test(l)) achados.push(`${p.slice(RAIZ.length)}:${i + 1}`);
    });
  }
  assert.deepEqual(achados, []);
});

test("o cartão de imóvel da busca anima só o anel de destaque (transition-shadow)", () => {
  const s = ler("app/(public)/buscar/search-client.tsx");
  assert.match(s, /"flex h-full flex-col rounded-xl transition-shadow",\s*\n\s*\(activeId === p\.id \|\| selecionadoId === p\.id \|\| abertoMapaId === p\.id\) && "ring-2 ring-forest ring-offset-4"/);
});

test("escalaDaBarra: scaleX de 0 a 1, limitado, e nunca NaN", () => {
  assert.deepEqual(escalaDaBarra(0), { transform: "scaleX(0)" });
  assert.deepEqual(escalaDaBarra(37.5), { transform: "scaleX(0.375)" });
  assert.deepEqual(escalaDaBarra(100), { transform: "scaleX(1)" });
  assert.deepEqual(escalaDaBarra(140), { transform: "scaleX(1)" });
  assert.deepEqual(escalaDaBarra(-5), { transform: "scaleX(0)" });
  assert.deepEqual(escalaDaBarra(Number.NaN), { transform: "scaleX(0)" });
});

const BARRAS = [
  "components/account/perfil-tela.tsx",
  "components/anuncio/medir-internet.tsx",
  "app/(dashboard)/qualificar/qualificar-client.tsx",
  "app/(dashboard)/dashboard/imoveis/imoveis-client.tsx",
  "app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx",
  "app/(dashboard)/dashboard/imoveis/novo/etapa-fotos.tsx",
  "app/(dashboard)/dashboard/imoveis/novo/rodape-assistente.tsx",
  "app/(public)/imoveis/[id]/property-detail.tsx",
];

test("as barras de progresso crescem por transform (escalaDaBarra), nunca pela largura", () => {
  for (const rel of BARRAS) {
    const s = ler(rel);
    assert.match(s, /style=\{escalaDaBarra\(/, rel);
    assert.match(s, /"[^"\n]*\bw-full origin-left\b[^"\n]*\btransition-(?:transform|\[transform,background-color\])[^"\n]*"/, rel);
    assert.doesNotMatch(s, /style=\{\{ width: `\$\{/, `${rel}: a barra ainda anima a largura`);
  }
  // A qualificação tem duas barras.
  assert.equal((ler("app/(dashboard)/qualificar/qualificar-client.tsx").match(/style=\{escalaDaBarra\(/g) ?? []).length, 2);
});
