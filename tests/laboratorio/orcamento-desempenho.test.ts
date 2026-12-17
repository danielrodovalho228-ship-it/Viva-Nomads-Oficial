import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { imageConfigDefault } from "next/dist/shared/lib/image-config.js";
import {
  JS_KB_POR_ROTA,
  ORCAMENTO,
  TAMANHOS_DE_IMAGEM,
  conteudoEstoura,
  estourosDeFotos,
  estourosDeJs,
  larguraPermitida,
  larguraPedida,
  mediana,
  ttfbEstoura,
} from "../e2e/fixtures/orcamento-desempenho.ts";

/**
 * Guarda da t9609 (orçamento de desempenho, decisão do coordenador de 17/12): as regras puras que o spec usa para dizer
 * se um limite foi ultrapassado. O spec mede no navegador; aqui se prova que a régua corta onde deve.
 */

test("as metas fixadas pelo coordenador", () => {
  assert.equal(ORCAMENTO.conteudoMoradorMs, 2000);
  assert.equal(ORCAMENTO.ttfbBuscarCacheMs, 300);
  assert.equal(ORCAMENTO.fatorFoto, 2);
});

test("orçamento de JS: a medida do laboratório de 17/12 mais 10%, arredondada à dezena acima", () => {
  const medido = { "/": 450, "/buscar": 594, "/imoveis/[id]": 502, "/dashboard": 483 };
  const esperado = Object.fromEntries(Object.entries(medido).map(([r, kb]) => [r, Math.ceil((kb * 1.1) / 10) * 10]));
  assert.deepEqual(JS_KB_POR_ROTA, esperado);
  assert.deepEqual(estourosDeJs(medido, JS_KB_POR_ROTA), []);
});

test("mediana: ímpar, par (o maior do meio) e sem mexer na lista", () => {
  assert.equal(mediana([5, 1, 3]), 3);
  assert.equal(mediana([4, 1, 3, 2]), 3);
  const l = [9, 2, 7];
  mediana(l);
  assert.deepEqual(l, [9, 2, 7]);
  assert.throws(() => mediana([]), /vazia/);
});

test("conteúdo do morador: 2 s cabe, um milissegundo a mais estoura", () => {
  assert.equal(conteudoEstoura(2000), false);
  assert.equal(conteudoEstoura(2001), true);
  assert.equal(conteudoEstoura(150), false);
});

test("TTFB da /buscar: abaixo de 300 ms; 300 já estoura", () => {
  assert.equal(ttfbEstoura(299), false);
  assert.equal(ttfbEstoura(300), true);
  assert.equal(ttfbEstoura(40), false);
});

test("os tamanhos de imagem são os do Next, em ordem, e o next.config.ts não os muda", () => {
  assert.deepEqual(TAMANHOS_DE_IMAGEM, [32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840]);
  assert.deepEqual([...TAMANHOS_DE_IMAGEM], [...imageConfigDefault.imageSizes, ...imageConfigDefault.deviceSizes].sort((a, b) => a - b));
  assert.doesNotMatch(readFileSync("next.config.ts", "utf8"), /deviceSizes|imageSizes/, "mudou os tamanhos: atualize TAMANHOS_DE_IMAGEM");
});

test("largura permitida: o menor tamanho do Next que cobre 2× a largura mostrada", () => {
  assert.equal(larguraPermitida(170), 384); // 340 → 384
  assert.equal(larguraPermitida(192), 384); // 384 → 384 (exato)
  assert.equal(larguraPermitida(193), 640); // 386 → 640
  assert.equal(larguraPermitida(358), 750); // 716 → 750
  assert.equal(larguraPermitida(390), 828); // 780 → 828
  assert.equal(larguraPermitida(170.4), 384); // 340,8 → 384
  assert.equal(larguraPermitida(192.2), 640); // 384,4 → 385 (arredonda para cima) → 640
  assert.equal(larguraPermitida(2000), 4000); // acima do maior tamanho: o próprio dobro
});

test("largura pedida: o w do otimizador; sem otimizador, a largura do arquivo", () => {
  assert.equal(larguraPedida({ src: "http://localhost:3123/_next/image?url=%2Fa.jpg&w=828&q=75", natural: 640 }), 828);
  assert.equal(larguraPedida({ src: "https://x.supabase.co/storage/v1/object/public/f/a.jpg", natural: 1600 }), 1600);
  assert.equal(larguraPedida({ src: "/_next/image?url=%2Fa.jpg&q=75", natural: 500 }), 500);
});

test("fotos: acusa só a que pediu mais do que o permitido, com os números", () => {
  const fotos = [
    { src: "/_next/image?url=%2Fa.jpg&w=384&q=75", mostrada: 170, natural: 384 },
    { src: "/_next/image?url=%2Fb.jpg&w=828&q=75", mostrada: 170, natural: 640 },
    { src: "/_next/image?url=%2Fc.jpg&w=828&q=75", mostrada: 390, natural: 828 },
  ];
  const e = estourosDeFotos(fotos);
  assert.equal(e.length, 1);
  assert.match(e[0], /b\.jpg/);
  assert.match(e[0], /pediu 828/);
  assert.match(e[0], /permitido 384/);
  assert.deepEqual(estourosDeFotos([]), []);
  // Fora do otimizador, um arquivo só um pouco acima do permitido também é acusado (sem folga escondida).
  const justo = estourosDeFotos([{ src: "https://x.supabase.co/f/d.jpg", mostrada: 170, natural: 400 }]);
  assert.equal(justo.length, 1);
  assert.match(justo[0], /pediu 400 px, mostrada 170 px, permitido 384 px/);
});

test("JS por rota: acima do orçamento estoura; rota sem orçamento também é acusada", () => {
  const orc = { "/": 300, "/buscar": 400 };
  assert.deepEqual(estourosDeJs({ "/": 300, "/buscar": 399 }, orc), []);
  const e = estourosDeJs({ "/": 301, "/buscar": 100, "/nova": 50 }, orc);
  assert.equal(e.length, 2);
  assert.match(e[0], /^\/: 301 KB > 300 KB/);
  assert.match(e[1], /^\/nova: sem orçamento \(medido 50 KB\)/);
});
