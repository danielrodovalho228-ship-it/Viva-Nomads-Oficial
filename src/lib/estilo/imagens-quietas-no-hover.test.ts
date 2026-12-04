/*
  Auditoria anti-"cara de IA" (04/12, ordem do Gerente, item 4): imagens que crescem no hover saem. A foto fica quieta;
  o retorno do hover, quando existe, é do contentor (borda, cor), sem crescer a foto. A trava lê cada classe com
  hover:scale / group-hover:scale em src/ e procura a etiqueta que a carrega: nunca uma imagem (img, Image, BrandImage,
  picture, video). O botão de play (um botão) pode crescer.
  Roda: node --test src/lib/estilo/imagens-quietas-no-hover.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const RAIZ = new URL("../../", import.meta.url).pathname;
const fontes = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return fontes(p);
    return /\.tsx$/.test(n) ? [p] : [];
  });

/** A etiqueta JSX dentro da qual está a posição i (a última "<Nome" aberta antes dela). */
function etiquetaEm(s: string, i: number): string {
  const antes = s.slice(0, i);
  const m = [...antes.matchAll(/<([A-Za-z][\w.]*)/g)].pop();
  return m?.[1] ?? "";
}

const IMAGEM = /^(img|Image|BrandImage|picture|video|FotoDoInicio)$/;
const ESCALA = /(?<![\w-])(?:group-)?hover(?:\/[\w-]+)?:scale-[\w[\].]+/g;

test("nenhuma imagem cresce no hover (hover:scale / group-hover:scale numa etiqueta de imagem)", () => {
  const achados: string[] = [];
  for (const p of fontes(RAIZ)) {
    const s = readFileSync(p, "utf8");
    for (const m of s.matchAll(ESCALA)) {
      const tag = etiquetaEm(s, m.index!);
      if (IMAGEM.test(tag)) achados.push(`${p.slice(RAIZ.length)}:${s.slice(0, m.index).split("\n").length} <${tag}> ${m[0]}`);
    }
  }
  assert.deepEqual(achados, []);
});

test("o detector apanha a imagem e deixa passar o botão", () => {
  const amostra = `<button className="group"><Image\n  alt=""\n  className="object-cover group-hover:scale-105" /></button><span className="transition-transform group-hover:scale-105" />`;
  const tags = [...amostra.matchAll(ESCALA)].map((m) => etiquetaEm(amostra, m.index!));
  assert.deepEqual(tags, ["Image", "span"]);
});
