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
const TAG_IMAGEM = /<(?:img|Image|BrandImage|picture|video|FotoDoInicio)\b/;
// Reforço (mordida da Pista 3, P4): a escala também por classe arbitrária (hover:[transform:scale(1.05)],
// group-hover:[scale:1.05]) e atrás de outras variantes (hover:motion-safe:scale-105, motion-safe:group-hover:scale-105).
const ESCALA = /(?<![\w-])(?:[\w-]+:)*(?:group-|peer-)?hover(?:\/[\w-]+)?:(?:[\w-]+:)*(?:scale-[\w[\].-]+|\[(?:[^\]\s]*scale[^\]\s]*)\])/g;

/**
 * Reforço (mordida da Pista 3, P2): o elemento com a escala embrulha uma imagem? Lê o conteúdo do elemento (do fim da
 * etiqueta de abertura até ao fecho do mesmo nome) e procura uma etiqueta de imagem. O contentor que cresce faz a foto
 * crescer com ele.
 */
function embrulhaImagem(s: string, i: number, tag: string): boolean {
  if (!tag) return false;
  let fim = i;
  let prof = 0;
  for (; fim < s.length; fim++) {
    const c = s[fim];
    if (c === "{") prof++;
    else if (c === "}") prof--;
    else if (c === ">" && prof === 0) break;
  }
  if (s[fim - 1] === "/") return false; // auto-fechada: não tem conteúdo
  const fecho = s.indexOf(`</${tag}>`, fim);
  const conteudo = s.slice(fim + 1, fecho === -1 ? fim + 1 : fecho);
  return TAG_IMAGEM.test(conteudo);
}

test("nenhuma imagem cresce no hover (hover:scale / group-hover:scale numa etiqueta de imagem)", () => {
  const achados: string[] = [];
  for (const p of fontes(RAIZ)) {
    const s = readFileSync(p, "utf8");
    for (const m of s.matchAll(ESCALA)) {
      const tag = etiquetaEm(s, m.index!);
      if (IMAGEM.test(tag) || embrulhaImagem(s, m.index!, tag)) achados.push(`${p.slice(RAIZ.length)}:${s.slice(0, m.index).split("\n").length} <${tag}> ${m[0]}`);
    }
  }
  assert.deepEqual(achados, []);
});

test("P2/P4: o detector apanha o contentor da foto e a escala por classe arbitrária; deixa passar o botão sem imagem", () => {
  const casos: [string, boolean][] = [
    [`<span className="relative block overflow-hidden transition-transform group-hover:scale-105">\n  <Image src={a} alt="" fill />\n</span>`, true],
    [`<div className="h-40 transition-transform hover:scale-105"><div className="relative"><img src="/a.webp" alt="" /></div></div>`, true],
    [`<Image src={a} alt="" className="object-cover transition-transform group-hover:[transform:scale(1.05)]" />`, true],
    [`<img src="/a.webp" alt="" className="hover:[scale:1.05]" />`, true],
    [`<Image src={a} alt="" className="transition-transform hover:motion-safe:scale-110" />`, true],
    [`<Image src={a} alt="" className="transition-transform motion-safe:group-hover:scale-105" />`, true],
    [`<button className="transition-transform hover:scale-105"><Play className="h-6 w-6" /></button>`, false],
    [`<span className="transition-transform group-hover:scale-105" />`, false],
  ];
  for (const [amostra, esperado] of casos) {
    const apanha = [...amostra.matchAll(ESCALA)].some((m) => {
      const tag = etiquetaEm(amostra, m.index!);
      return IMAGEM.test(tag) || embrulhaImagem(amostra, m.index!, tag);
    });
    assert.equal(apanha, esperado, amostra);
  }
});

test("o detector apanha a imagem e deixa passar o botão", () => {
  const amostra = `<button className="group"><Image\n  alt=""\n  className="object-cover group-hover:scale-105" /></button><span className="transition-transform group-hover:scale-105" />`;
  const tags = [...amostra.matchAll(ESCALA)].map((m) => etiquetaEm(amostra, m.index!));
  assert.deepEqual(tags, ["Image", "span"]);
});
