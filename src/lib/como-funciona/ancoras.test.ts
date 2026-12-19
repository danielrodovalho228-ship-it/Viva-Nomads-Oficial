/*
  Nota C do §60 (coordenador, 18/12): a seção dos moradores em /como-funciona passa a #para-moradores (a palavra antiga
  saía na barra de endereço). A âncora antiga #para-inquilinos continua a funcionar e leva ao MESMO sítio, para não partir
  links já enviados. A prova no navegador é o T2603 (as duas âncoras param na mesma altura).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { ANCORA_MORADORES, ANCORA_MORADORES_ANTIGA, HREF_COMO_FUNCIONA_MORADORES } from "./ancoras.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

test("as âncoras: a nova é para-moradores; a antiga fica guardada só para os links já enviados", () => {
  assert.equal(ANCORA_MORADORES, "para-moradores");
  assert.equal(ANCORA_MORADORES_ANTIGA, "para-inquilinos");
  assert.equal(HREF_COMO_FUNCIONA_MORADORES, "/como-funciona#para-moradores");
});

test("/como-funciona: a seção tem o id novo e a marca da âncora antiga no topo da mesma seção", () => {
  const pg = ler("src/app/(public)/como-funciona/page.tsx");
  assert.match(pg, /<Steps id=\{ANCORA_MORADORES\} idAntigo=\{ANCORA_MORADORES_ANTIGA\} /);
  assert.doesNotMatch(pg, /id="para-inquilinos"/);
  // A marca antiga: no topo da seção (absoluta, top-0), com a mesma margem de rolagem da seção.
  assert.match(pg, /<section id=\{id\} className="relative container-page section-y scroll-mt-24">/);
  assert.match(pg, /\{idAntigo && <span id=\{idAntigo\} aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-0 scroll-mt-24" \/>\}/);
  // Os atalhos da própria página vão para a âncora nova.
  assert.doesNotMatch(pg, /href="#para-inquilinos"/);
  assert.match(pg, /href=\{`#\$\{ANCORA_MORADORES\}`\}/);
  // A6 (mordida da Pista 3 no #4895, 19/12): o par href+rótulo da entrada «Para quem busca» da sub-navegação.
  assert.match(pg, /\{ href: `#\$\{ANCORA_MORADORES\}`, label: "Para quem busca" \}/);
});

test("nenhum link do site leva à âncora antiga", () => {
  // Asserção alterada (#4895, 19/12): o #4894 fundiu primeiro, e a linha das Mensagens vazias (agora em
  // painel/textos-por-modo.ts) passou para HREF_COMO_FUNCIONA_MORADORES. Já não há exceção: nenhum link usa a antiga.
  const achados: string[] = [];
  const andar = (dir: string) => {
    for (const nome of readdirSync(join(RAIZ, dir))) {
      const rel = `${dir}/${nome}`;
      if (statSync(join(RAIZ, rel)).isDirectory()) andar(rel);
      else if (/\.(tsx?|mdx?)$/.test(nome) && !/\.test\.ts$/.test(nome) && !nome.startsWith("ancoras.") && ler(rel).includes("#para-inquilinos")) achados.push(rel);
    }
  };
  andar("src");
  assert.deepEqual(achados, []);
  assert.match(ler("src/components/property/caminho-reserva.tsx"), /href=\{HREF_COMO_FUNCIONA_MORADORES\}/);
  assert.match(ler("src/lib/painel/textos-por-modo.ts"), /comoFunciona: HREF_COMO_FUNCIONA_MORADORES \}/);
});
