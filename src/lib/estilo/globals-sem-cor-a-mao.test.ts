/*
  Auditoria Hallmark das páginas públicas (05/12, ordem do Gerente): achados da casa no globals.css.
  (a) H23 / Hallmark 48: as cores escritas à mão no .skip-link, no .photo-treat e no realce (#fde68a) passam a tokens do
      tema, com EXATAMENTE a mesma cor (a aparência não muda; provado no navegador no PR).
  (b) H24 / Hallmark 2b: a classe .text-gradient-brand (texto em gradiente), que nada usa, sai.
  Delta do Gerente (05/12): saem também as classes mortas .photo-treat, .flash-value e .bg-gradient-brand, os dois tokens
  que só elas usavam (--color-veu-foto, --color-realce) e a variável --gradient-brand, que ficou sem uso. Classe que nada
  usa não se mantém: sai, e a trava não a deixa voltar sem uso.
  Roda: node --test src/lib/estilo/globals-sem-cor-a-mao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../", import.meta.url).pathname;
const css = fonteSemComentarios(readFileSync(join(RAIZ, "app/globals.css"), "utf8"));

/**
 * Todas as regras do CSS (também dentro de @media, @supports e @layer), com a lista de seletores e o corpo.
 * Reforço (mordida da Pista 3, H12b/H8/H13): a trava lia só o PRIMEIRO bloco ".skip-link {" e o ".skip-link:focus {".
 */
function regras(fonte: string): { seletores: string[]; corpo: string }[] {
  const out: { seletores: string[]; corpo: string }[] = [];
  const andar = (txt: string) => {
    let i = 0;
    while (i < txt.length) {
      const abre = txt.indexOf("{", i);
      if (abre < 0) break;
      const cabecalho = txt.slice(i, abre).trim();
      let prof = 0;
      let fecha = abre;
      for (; fecha < txt.length; fecha++) {
        if (txt[fecha] === "{") prof++;
        else if (txt[fecha] === "}" && --prof === 0) break;
      }
      const corpo = txt.slice(abre + 1, fecha);
      const cab = cabecalho.slice(cabecalho.lastIndexOf(";") + 1).trim();
      if (cab.startsWith("@")) {
        if (!/^@(keyframes|font-face|property|theme)\b/.test(cab)) andar(corpo);
      } else out.push({ seletores: cab.split(",").map((x) => x.trim()), corpo });
      i = fecha + 1;
    }
  };
  andar(fonte);
  return out;
}

const PROP_COR = /(?:^|;|\{)\s*((?:background(?:-color)?|color|border(?:-[a-z]+)*|outline(?:-color)?|box-shadow|text-decoration(?:-color)?|fill|stroke|caret-color|accent-color|column-rule(?:-color)?))\s*:\s*([^;]+)/g;
const NOMES_DE_COR = /\b(white|black|red|green|blue|yellow|orange|purple|pink|gray|grey|silver|maroon|navy|teal|olive|lime|aqua|fuchsia|brown|gold|ivory|beige)\b/i;
const LITERAL = /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/;

/** A cor à mão num valor, depois de tirar os var(--…) (o valor de reserva de um var() também conta: é cor à mão). */
function corAMao(valor: string): string | null {
  const semVar = valor.replace(/var\(--[\w-]+\)/g, "");
  const m = semVar.match(LITERAL) ?? semVar.match(NOMES_DE_COR);
  return m ? m[0] : null;
}

const doSkip = (sel: string) => /^\.skip-link(?![\w-])/.test(sel);

test("(a) TODAS as regras do .skip-link (repetidas, :hover, :focus, :focus-visible, em @media) só usam tokens do tema", () => {
  const doSkipLink = regras(css).filter((r) => r.seletores.some(doSkip));
  assert.ok(doSkipLink.length >= 2, "esperava a regra do .skip-link e a do foco");
  const achados: string[] = [];
  for (const r of doSkipLink)
    for (const m of r.corpo.matchAll(PROP_COR)) {
      const c = corAMao(m[2]);
      if (c) achados.push(`${r.seletores.join(", ")} { ${m[1]}: ${m[2].trim()} } → ${c}`);
    }
  assert.deepEqual(achados, []);
  // O fundo sempre pintou o forest (o #123b26 era só o valor de reserva do var()): fica o token, sem reserva.
  const base = doSkipLink.find((r) => r.seletores.includes(".skip-link"))!.corpo;
  const foco = doSkipLink.find((r) => r.seletores.includes(".skip-link:focus"))!.corpo;
  assert.match(base, /background:\s*var\(--color-forest\);/);
  assert.match(base, /color:\s*var\(--color-white\);/);
  assert.match(foco, /outline:\s*2px solid var\(--color-white\);/);
});

test("(a) o detector apanha as fugas da Pista 3 (H12b, H8, H13) e deixa passar os tokens", () => {
  const amostra = (extra: string) =>
    regras(`.skip-link { background: var(--color-forest); color: var(--color-white); }\n.skip-link:focus { outline: 2px solid var(--color-white); }\n${extra}`)
      .filter((r) => r.seletores.some(doSkip))
      .flatMap((r) => [...r.corpo.matchAll(PROP_COR)].map((m) => corAMao(m[2])).filter(Boolean));
  assert.deepEqual(amostra(""), []);
  assert.equal(amostra(".skip-link { color: #fff; }").length, 1, "H12b: 2.ª regra no fim do ficheiro");
  assert.equal(amostra(".skip-link:hover { background-color: #0b6b3a; }").length, 1, "H8: ao passar o rato");
  assert.equal(amostra(".skip-link:focus-visible { outline-color: rgb(255, 255, 255); }").length, 1, "H13: foco visível em rgb");
  assert.equal(amostra("@media (min-width: 640px) { .skip-link { color: white; } }").length, 1, "dentro de @media, nome de cor");
  assert.equal(amostra("a, .skip-link:active { border-color: hsl(0 0% 100%); }").length, 1, "na lista de seletores");
  assert.equal(amostra(".skip-link { background: var(--color-forest, #123b26); }").length, 1, "valor de reserva do var()");
});

const fontes = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return fontes(p);
    return /\.(tsx?|css)$/.test(n) && !/\.test\.ts$/.test(n) ? [p] : [];
  });

test("(b) .text-gradient-brand saiu do CSS e ninguém a usa", () => {
  assert.doesNotMatch(css, /\.text-gradient-brand\b/);
  const usos = fontes(RAIZ).filter((p) => /(?<![\w-])text-gradient-brand(?![\w-])/.test(readFileSync(p, "utf8")));
  assert.deepEqual(usos, []);
});

test("delta (05/12): as classes mortas e o que só elas usavam saíram do CSS, e nada em src/ as usa", () => {
  for (const nome of [".photo-treat", ".flash-value", ".bg-gradient-brand", "@keyframes flash-bg", "--color-veu-foto", "--color-realce", "--gradient-brand"]) {
    assert.ok(!css.includes(nome), `${nome} continua no globals.css`);
  }
  const usos = fontes(RAIZ).filter((p) => /(?<![\w-])(photo-treat|flash-value|bg-gradient-brand|veu-foto|gradient-brand)(?![\w-])/.test(fonteSemComentarios(readFileSync(p, "utf8"))));
  assert.deepEqual(usos, []);
});
