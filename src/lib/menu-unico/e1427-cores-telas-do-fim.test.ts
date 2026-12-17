/*
  E1427, curas das telas 15 a 18 — MU-9 (decisão do Gerente, ronda de 14/12): "o mockup vence". As cores de texto das
  telas do fim passam às do mockup (docs/mockups/menu-destinos-celular.html, ramo mockups): --ink #17323F (a tinta de
  base, herdada pelo título, pelo nome da linha, pelo título do cartão, pelo valor à direita e pelas estrelas) e --mut
  #5D7280 (o apoio da linha, o texto do cartão e a introdução). Tokens do tema, nada de cor à mão; só estas telas os usam.
  A escolha da casa do Editar anúncio (tela 6) usa as mesmas peças e segue a mesma tinta.
  Roda: node --test src/lib/menu-unico/e1427-cores-telas-do-fim.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const SRC = new URL("../../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(SRC, p), "utf8"));

const TELAS = [
  "components/menu-unico/tela-do-fim.tsx",
  "components/menu-unico/confirmar-saida.tsx",
  "components/menu-unico/form-configuracoes.tsx",
  "app/(dashboard)/dashboard/fale-com-a-viva/page.tsx",
  "app/(dashboard)/dashboard/avalie-o-aplicativo/page.tsx",
  "app/(dashboard)/dashboard/configuracoes/page.tsx",
  "app/(dashboard)/dashboard/sair/page.tsx",
  "app/(dashboard)/dashboard/imoveis/editar/page.tsx",
];

test("MU-9: as duas tintas do mockup são tokens do tema (#17323F e #5D7280)", () => {
  const css = readFileSync(join(SRC, "app/globals.css"), "utf8");
  const tema = css.slice(css.indexOf("@theme"), css.indexOf("\n}", css.indexOf("@theme")));
  assert.match(tema, /--color-ink-fim: #17323f;/);
  assert.match(tema, /--color-muted-fim: #5d7280;/);
});

test("MU-9: a peça comum dá as duas tintas, e as peças usam-nas", () => {
  const p = ler("components/menu-unico/tela-do-fim.tsx");
  assert.match(p, /export const COR_DO_FIM = \{\s*tinta: "text-ink-fim",\s*apoio: "text-muted-fim",?\s*\} as const;/);
  assert.match(p, /<h1 className=\{cn\("font-title font-semibold", COR_DO_FIM\.tinta, LETRA_DO_FIM\.titulo\)\}>/);
  assert.match(p, /<h2 className=\{cn\("mb-1 font-semibold", COR_DO_FIM\.tinta, LETRA_DO_FIM\.cartao\)\}>/);
  assert.match(p, /className=\{cn\("block font-semibold", COR_DO_FIM\.tinta, LETRA_DO_FIM\.rotulo\)\}/);
  assert.match(p, /className=\{cn\("block", COR_DO_FIM\.apoio, LETRA_DO_FIM\.apoio\)\}/);
  assert.match(p, /perigo \? "text-red-700" : COR_DO_FIM\.tinta/);
});

test("MU-9: nenhuma tela do fim fica com a tinta da casa (text-ink / text-muted); cada uma usa as do mockup", () => {
  const casa = /(?<![\w-])(text|fill)-(ink|muted)(?![\w-])/;
  for (const f of TELAS) {
    const s = ler(f);
    assert.doesNotMatch(s, casa, f);
    assert.match(s, /COR_DO_FIM\.(tinta|apoio)/, f);
  }
  // As estrelas do Avalie herdam a tinta no mockup.
  assert.match(ler("app/(dashboard)/dashboard/avalie-o-aplicativo/page.tsx"), /<Star key=\{i\} className="h-10 w-10 fill-ink-fim text-ink-fim" \/>/);
});

test("MU-9: as tintas do mockup não se espalham para fora destas telas", () => {
  const todos = (dir: string): string[] =>
    readdirSync(join(SRC, dir)).flatMap((n) => {
      const p = join(dir, n);
      if (statSync(join(SRC, p)).isDirectory()) return todos(p);
      return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
    });
  const fora = [...todos("app"), ...todos("components"), ...todos("lib")].filter(
    // Asserção alterada (seguimento da casca da Conta, ordem do coordenador de 16/12; decisão do Gerente na mesma ronda: a casca fiel ao mockup): a casca do menu único usa as duas tintas do mesmo
    // mockup (#17323F, #5D7280), todas no arquivo de estilo dela. Fora das telas do fim e desse arquivo, continuam proibidas.
    (f) => !TELAS.includes(f) && f !== "lib/menu-unico/casca-estilo.ts" && /(?<![\w-])(text|fill|bg|border)-(ink|muted)-fim(?![\w-])/.test(ler(f)),
  );
  assert.deepEqual(fora, []);
});
