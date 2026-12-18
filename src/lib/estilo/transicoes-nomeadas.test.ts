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
  // Asserção alterada (E1358, 07/12): o cartão não estica à altura da fila (sem h-full); a transição segue só a do anel.
  assert.match(s, /"flex min-w-0 flex-col rounded-xl transition-shadow",\s*\n\s*\(activeId === p\.id \|\| selecionadoId === p\.id \|\| abertoMapaId === p\.id\) && "ring-2 ring-forest ring-offset-4"/);
});

test("escalaDaBarra: scaleX de 0 a 1, limitado, e nunca NaN", () => {
  assert.deepEqual(escalaDaBarra(0), { transform: "scaleX(0)" });
  assert.deepEqual(escalaDaBarra(37.5), { transform: "scaleX(0.375)" });
  assert.deepEqual(escalaDaBarra(100), { transform: "scaleX(1)" });
  assert.deepEqual(escalaDaBarra(140), { transform: "scaleX(1)" });
  assert.deepEqual(escalaDaBarra(-5), { transform: "scaleX(0)" });
  assert.deepEqual(escalaDaBarra(Number.NaN), { transform: "scaleX(0)" });
});

// Reforço da trava (mordida da Pista 3, T1 e T2): conta as barras POR FICHEIRO e confere CADA uma no próprio elemento.
// Antes, bastava uma classe certa algures no ficheiro: na qualificação (duas barras) uma delas podia perder o origin-left
// ou o w-full sem a trava ver.
const BARRAS: Record<string, number> = {
  "components/account/perfil-tela.tsx": 1,
  "components/anuncio/medir-internet.tsx": 1,
  "app/(dashboard)/qualificar/qualificar-client.tsx": 2,
  "app/(dashboard)/dashboard/imoveis/imoveis-client.tsx": 1,
  "app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx": 1,
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 2 do protótipo): a barra da contagem das Fotos saiu (contador em texto).
  "app/(dashboard)/dashboard/imoveis/novo/rodape-assistente.tsx": 1,
  // Asserção alterada (fatia 2 da página nova do anúncio, 17/12): a barra da candidatura saiu da property-detail.tsx, tal e
  // qual, para a peça partilhada do pedido.
  "components/property/pedido-no-anuncio.tsx": 1,
};

/** As classes do elemento JSX que carrega o style={escalaDaBarra(...)} na posição i (a etiqueta que o contém). */
function classesDaBarra(s: string, i: number): string {
  const inicio = s.lastIndexOf("<", i);
  let fim = i;
  let prof = 0;
  for (; fim < s.length; fim++) {
    const c = s[fim];
    if (c === "{") prof++;
    else if (c === "}") prof--;
    else if (c === ">" && prof === 0) break;
  }
  const etiqueta = s.slice(inicio, fim + 1);
  return [...etiqueta.matchAll(/"([^"\n]*)"/g)].map((m) => m[1]).join(" ");
}

test("cada barra de progresso cresce por transform: o próprio elemento tem w-full, origin-left e a transição de transform", () => {
  for (const [rel, n] of Object.entries(BARRAS)) {
    const s = ler(rel);
    const usos = [...s.matchAll(/style=\{escalaDaBarra\(/g)];
    assert.equal(usos.length, n, `${rel}: ${usos.length} barras (esperadas ${n})`);
    usos.forEach((m, k) => {
      const classes = classesDaBarra(s, m.index!);
      assert.match(classes, /(?<![\w-])w-full(?![\w-])/, `${rel}, barra ${k + 1}: sem w-full`);
      assert.match(classes, /(?<![\w-])origin-left(?![\w-])/, `${rel}, barra ${k + 1}: sem origin-left`);
      assert.match(classes, /(?<![\w-])transition-(?:transform|\[transform,background-color\])(?![\w-])/, `${rel}, barra ${k + 1}: sem a transição de transform`);
    });
    assert.doesNotMatch(s, /style=\{\{ width: `\$\{/, `${rel}: a barra ainda anima a largura`);
  }
});

test("nenhuma barra fora da conta: todos os usos de escalaDaBarra em src/ estão na lista, com o número certo", () => {
  const total: Record<string, number> = {};
  for (const p of fontes(RAIZ)) {
    const n = (readFileSync(p, "utf8").match(/style=\{escalaDaBarra\(/g) ?? []).length;
    if (n) total[p.slice(RAIZ.length)] = n;
  }
  assert.deepEqual(total, BARRAS);
});

test("classesDaBarra lê as classes do próprio elemento, e não as do vizinho", () => {
  const s = `<div className="h-full w-full origin-left transition-transform" style={escalaDaBarra(a)} />\n<div className="h-full bg-forest" style={escalaDaBarra(b)} />`;
  const [a, b] = [...s.matchAll(/style=\{escalaDaBarra\(/g)].map((m) => classesDaBarra(s, m.index!));
  assert.match(a, /origin-left/);
  assert.doesNotMatch(b, /origin-left|w-full/);
});
