/*
  H25 (auditoria Hallmark das páginas públicas, 05/12; fila do Gerente): o vídeo enviado pelo dono (video-arquivo.tsx)
  não tinha poster. Entre o clique e o primeiro quadro aparecia uma caixa vazia: primeiro o esqueleto (enquanto se pede o
  endereço do vídeo) e depois a caixa preta do <video> (enquanto carrega). Passa a mostrar a primeira imagem adequada do
  próprio conteúdo, a capa do anúncio (a 1ª foto), nas duas fases: como poster do <video> e no lugar do esqueleto.
  - Na página do anúncio, o leitor já recebe a capa; na galeria, a janela do vídeo passa a receber a capa também.
  - O poster usa o endereço otimizado da foto (getImageProps do next/image), não o original.
  - Regra geral: todo o <video> de src tem poster (os outros dois, o do topo da inicial e o institucional, já tinham).
  Roda: node --test src/components/h25-video-com-poster.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { fonteSemComentarios } from "../lib/fonte-sem-comentarios.ts";

const ler = (f: string) => fonteSemComentarios(readFileSync(new URL(f, import.meta.url), "utf8"));
const video = ler("./video-arquivo.tsx");
const galeria = ler("./property-gallery.tsx");
const detalhe = ler("../app/(public)/imoveis/[id]/property-detail.tsx");

/** O corpo de uma função (do nome até ao fecho da chaveta que a abre). */
function corpo(src: string, nome: string): string {
  const i = src.indexOf(`function ${nome}(`);
  assert.ok(i >= 0, `falta a função ${nome}`);
  // Fecha os parâmetros (contando parênteses) e começa na primeira chaveta depois deles.
  let p = 0, k0 = src.indexOf("(", i);
  for (; k0 < src.length; k0++) { if (src[k0] === "(") p++; else if (src[k0] === ")" && --p === 0) break; }
  const a = src.indexOf("{", k0);
  let prof = 0;
  for (let k = a; k < src.length; k++) {
    if (src[k] === "{") prof++;
    else if (src[k] === "}" && --prof === 0) return src.slice(i, k + 1);
  }
  return src.slice(i);
}

test("o <video> do vídeo enviado tem poster: a capa do anúncio, no endereço otimizado", () => {
  const tocador = corpo(video, "Tocador");
  assert.match(tocador, /function Tocador\(\{ imovelId, title, capa \}: \{ imovelId: string; title: string; capa\?: string \}\)/);
  // O valor do cartaz é provado em src/lib/fotos/cartaz-video.test.ts (com o otimizador verdadeiro); aqui, que o <video>
  // o usa com o getImageProps do next/image.
  assert.match(tocador, /<video\b[^>]*\bposter=\{cartazDoVideo\(capa, getImageProps\)\}/);
  assert.match(video, /import \{ getImageProps \} from "next\/image";/);
  assert.match(video, /import \{ cartazDoVideo \} from "@\/lib\/fotos\/cartaz-video";/);
});

test("enquanto se pede o endereço do vídeo, aparece a capa (não o esqueleto vazio); sem capa, o esqueleto fica", () => {
  const tocador = corpo(video, "Tocador");
  const espera = tocador.slice(tocador.indexOf("if (!url)"), tocador.indexOf("return <video"));
  assert.match(espera, /if \(!url\)\s*return capa \?/);
  assert.match(espera, /<BrandImage src=\{capa\}/);
  assert.match(espera, /aria-busy="true"/);
  assert.match(espera, /: <Skeleton className="h-full w-full rounded-none" \/>/);
});

test("a capa chega ao vídeo nos dois sítios: o leitor da página e a janela da galeria", () => {
  assert.match(corpo(video, "VideoArquivoPlayer"), /<Tocador imovelId=\{imovelId\} title=\{title\} capa=\{capa\} \/>/);
  const modal = corpo(video, "VideoArquivoModal");
  assert.match(modal, /function VideoArquivoModal\(\{ imovelId, title, capa, onClose \}: \{ imovelId: string; title: string; capa\?: string; onClose: \(\) => void \}\)/);
  assert.match(modal, /<Tocador imovelId=\{imovelId\} title=\{title\} capa=\{capa\} \/>/);
  assert.match(galeria, /<VideoArquivoModal imovelId=\{videoArquivoId\} title=\{title\} capa=\{fotos\[0\] \|\| undefined\} onClose=/);
  assert.match(detalhe, /<VideoArquivoPlayer imovelId=\{property\.id\} capa=\{property\.photos\[0\]\} title=\{property\.title\} \/>/);
});

/** Exceções nomeadas, com a razão: o <video> que mostra a câmara ao vivo (srcObject de getUserMedia) não tem conteúdo
 *  gravado de onde tirar uma capa — o que aparece é a imagem da própria câmara. */
const SEM_POSTER_COM_RAZAO: Record<string, string> = {
  "components/niveis/camera-prova.tsx": "câmara ao vivo (getUserMedia → srcObject) para a prova de nível: não há conteúdo gravado",
};

test("todo o <video> de src tem poster (fora as exceções nomeadas, que continuam a ser câmara ao vivo)", () => {
  for (const f of Object.keys(SEM_POSTER_COM_RAZAO)) assert.match(readFileSync(new URL(`../${f}`, import.meta.url), "utf8"), /getUserMedia[\s\S]*srcObject|srcObject[\s\S]*getUserMedia/, `${f} deixou de ser câmara ao vivo: sai da lista`);
  const sem: string[] = [];
  const andar = (dir: URL) => {
    for (const n of readdirSync(dir)) {
      const f = new URL(n, dir);
      if (statSync(f).isDirectory()) { andar(new URL(`${n}/`, dir)); continue; }
      if (!/\.(tsx|jsx)$/.test(n) || /\.test\./.test(n)) continue;
      const src = fonteSemComentarios(readFileSync(f, "utf8"));
      const rel = f.pathname.split("/src/")[1];
      if (rel in SEM_POSTER_COM_RAZAO) continue;
      for (const m of src.matchAll(/<video\b([^>]*)>/g)) if (!/\bposter=/.test(m[1])) sem.push(`${f.pathname.split("/src/")[1]}: ${m[0].slice(0, 60)}`);
    }
  };
  andar(new URL("../", import.meta.url));
  assert.deepEqual(sem, []);
});
