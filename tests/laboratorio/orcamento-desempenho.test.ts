import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { imageConfigDefault } from "next/dist/shared/lib/image-config.js";
import {
  DIVIDA_FOTOS,
  DIVIDA_JS,
  JS_KB_POR_ROTA,
  casosDeFotos,
  catraca,
  chaveDoCaso,
  chavesVistas,
  dividaNaoVista,
  nomeDaFoto,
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

const SITE = "http://localhost:3123";

test("nome da foto: o arquivo do site pelo caminho; a foto enviada (Storage ou fora) pelo papel, não pelo arquivo", () => {
  assert.equal(nomeDaFoto("http://localhost:3123/_next/image?url=%2Fimages%2Fhome%2Fpersona-nomade.webp&w=828&q=75", SITE), "/images/home/persona-nomade.webp");
  assert.equal(
    nomeDaFoto("http://localhost:3123/_next/image?url=http%3A%2F%2F127.0.0.1%3A54321%2Fstorage%2Fv1%2Fobject%2Fpublic%2Fproperty-photos%2Flab%2Fsala.png&w=828&q=75", SITE),
    "foto enviada",
  );
  // Só o otimizador do próprio site é lido pelo url=; outro caminho que acabe em /image é arquivo comum.
  assert.equal(nomeDaFoto("/cdn/image?url=%2Fimages%2Fa.webp", SITE), "/cdn/image");
  // Relativo ao site, sem otimizador: o caminho.
  assert.equal(nomeDaFoto("/images/home/a.webp", SITE), "/images/home/a.webp");
  assert.equal(nomeDaFoto("http://localhost:3123/images/app/x.webp", SITE), "/images/app/x.webp");
  assert.equal(nomeDaFoto("https://images.unsplash.com/photo-1?w=800", SITE), "foto enviada");
});

test("casos: só os que estouram, um por foto e largura mostrada na superfície, com o maior pedido", () => {
  const fotos = [
    { src: "/_next/image?url=%2Fimages%2Fa.webp&w=828&q=75", mostrada: 300.4, natural: 828 },
    { src: "/_next/image?url=%2Fimages%2Fa.webp&w=828&q=75", mostrada: 300.2, natural: 828 },
    { src: "/_next/image?url=%2Fimages%2Fa.webp&w=750&q=75", mostrada: 299.9, natural: 750 }, // menor, depois: fica o 828
    { src: "/_next/image?url=%2Fimages%2Fjusta.webp&w=384&q=75", mostrada: 170, natural: 384 }, // pede o permitido: não é caso
    { src: "/_next/image?url=%2Fimages%2Fb.webp&w=640&q=75", mostrada: 390, natural: 640 },
    { src: "/_next/image?url=http%3A%2F%2Fs%2Fp%2F1.png&w=384&q=75", mostrada: 108, natural: 384 },
    { src: "/_next/image?url=http%3A%2F%2Fs%2Fp%2F2.png&w=640&q=75", mostrada: 108, natural: 400 }, // o original é menor: conta o pedido
  ];
  const c = casosDeFotos("/", fotos, SITE);
  assert.deepEqual(
    c.map((x) => [chaveDoCaso(x), x.pedida, x.permitida]),
    [
      ["/ · /images/a.webp · 300 px", 828, 640],
      ["/ · foto enviada · 108 px", 640, 256],
    ],
  );
});

test("catraca: falha por caso novo ou por caso da lista que piorou; caso da lista visto e que já cabe tem de sair", () => {
  const caso = (foto: string, mostrada: number, pedida: number) => ({ superficie: "/s", foto, mostrada, pedida, permitida: 256 });
  const divida = { "/s · a · 100 px": 640, "/s · b · 100 px": 640, "/s · c · 100 px": 384, "/s · d · 100 px": 640, "/outra · a · 100 px": 828 };
  // A chave de outra superfície entre as vistas não pode obrigar /s a nada.
  const vistas = new Set(["/s · a · 100 px", "/s · b · 100 px", "/s · c · 100 px", "/s · n · 100 px", "/outra · a · 100 px"]);
  const r = catraca("/s", [caso("a", 100, 640), caso("b", 100, 828), caso("n", 100, 384)], divida, vistas);
  assert.deepEqual(r.novos, ["/s · n · 100 px: pede 384 px (permitido 256)"]);
  assert.deepEqual(r.pioraram, ["/s · b · 100 px: pede 828 px, a dívida registada é 640"]);
  // c foi vista e já cabe: sai. d não apareceu neste laboratório (depende dos dados): não se julga aqui.
  assert.deepEqual(r.sairDaLista, ["/s · c · 100 px"]);
  // Igual à dívida não é piorar; melhorar sem caber ainda não obriga a sair; outra superfície não entra na conta.
  const ok = catraca("/s", [caso("a", 100, 640), caso("b", 100, 384), caso("c", 100, 384)], divida, vistas);
  assert.deepEqual(ok, { novos: [], pioraram: [], sairDaLista: [] });
  assert.deepEqual(dividaNaoVista("/s", divida, vistas), ["/s · d · 100 px"]);
  assert.deepEqual(dividaNaoVista("/outra", divida, new Set()), ["/outra · a · 100 px"]);
});

test("vistas: todas as fotos medidas, dentro ou fora do orçamento, pela mesma chave dos casos", () => {
  const fotos = [
    { src: "/_next/image?url=%2Fimages%2Fa.webp&w=640&q=75", mostrada: 300.4, natural: 640 }, // cabe
    { src: "/_next/image?url=%2Fimages%2Fb.webp&w=828&q=75", mostrada: 167.2, natural: 828 }, // estoura
    { src: "/_next/image?url=%2Fimages%2Fa.webp&w=640&q=75", mostrada: 299.6, natural: 640 }, // mesma chave
  ];
  assert.deepEqual([...chavesVistas("/", fotos, SITE)].sort(), ["/ · /images/a.webp · 300 px", "/ · /images/b.webp · 167 px"]);
});

test("a dívida registada só tem casos que estouram de facto e com chave bem formada", () => {
  for (const [chave, pedida] of Object.entries(DIVIDA_FOTOS)) {
    const m = /^(\/\S*) · (.+) · (\d+) px$/.exec(chave);
    assert.ok(m, `chave mal formada: ${chave}`);
    assert.ok(pedida > larguraPermitida(Number(m[3])), `${chave}: ${pedida} cabe no orçamento, não é dívida`);
  }
});

test("§40 (18/12): o JS tem dívida com catraca; o /dashboard (teto 605 KB) já saiu, curado pela main (#4865)", () => {
  // Asserção alterada (§40, 18/12): o /dashboard entrou com teto de 605 KB e o lab mediu 475 KB, por isso saiu.
  assert.deepEqual(DIVIDA_JS, {});
  const divida = { "/dashboard": 605 };
  // Dentro do teto: passa.
  assert.deepEqual(estourosDeJs({ "/dashboard": 605 }, JS_KB_POR_ROTA, divida), []);
  // Acima do teto: reprova, a dizer o teto.
  assert.deepEqual(estourosDeJs({ "/dashboard": 606 }, JS_KB_POR_ROTA, divida), ["/dashboard: 606 KB > 605 KB (teto da dívida)"]);
  // Já cabe no orçamento: a catraca manda tirar a rota da dívida (foi o que aconteceu: 475 KB).
  assert.deepEqual(estourosDeJs({ "/dashboard": 475 }, JS_KB_POR_ROTA, divida), ["/dashboard: 475 KB já cabe no orçamento (540 KB): sai da dívida"]);
  // Sem dívida, o /dashboard volta ao orçamento de 540 KB.
  assert.deepEqual(estourosDeJs({ "/dashboard": 541 }, JS_KB_POR_ROTA, DIVIDA_JS), ["/dashboard: 541 KB > 540 KB"]);
  assert.deepEqual(estourosDeJs({ "/": 501 }, JS_KB_POR_ROTA, DIVIDA_JS), ["/: 501 KB > 500 KB"]);
});

test("reuso: o mesmo endereço é um download só; quem o mostra largo justifica-o, e as cópias pequenas não contam como pedido", () => {
  const u = (w: number) => `${SITE}/_next/image?url=${encodeURIComponent("http://127.0.0.1:54321/storage/v1/object/public/property-photos/lab/sala.png")}&w=${w}&q=75`;
  // A galeria (390 px, a toda a largura) pede 828 com razão; a miniatura de 97 px do mesmo arquivo reusa o 828 que já está na cache.
  const comGaleria = [
    { src: u(828), mostrada: 390, natural: 828 },
    { src: u(828), mostrada: 97, natural: 828 },
  ];
  assert.deepEqual(casosDeFotos("/imoveis/[id]", comGaleria, SITE), []);
  // Contraprova: sem ninguém que o justifique, o mesmo 828 numa foto de 97 px é caso, como antes.
  const sozinha = [{ src: u(828), mostrada: 97, natural: 828 }];
  assert.deepEqual(
    casosDeFotos("/imoveis/[id]", sozinha, SITE).map((c) => chaveDoCaso(c)),
    ["/imoveis/[id] · foto enviada · 97 px"],
  );
  // E duas fotos pequenas do mesmo endereço não se justificam uma à outra.
  const duasPequenas = [
    { src: u(828), mostrada: 97, natural: 828 },
    { src: u(828), mostrada: 215, natural: 828 },
  ];
  assert.equal(casosDeFotos("/proprietario/[id]", duasPequenas, SITE).length, 2);
  // Endereço com outro w é outro download: não justifica.
  assert.equal(casosDeFotos("/x", [{ src: u(1080), mostrada: 500, natural: 1080 }, { src: u(828), mostrada: 97, natural: 828 }], SITE).length, 1);
});
