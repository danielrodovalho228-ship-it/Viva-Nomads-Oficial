/*
  H17, mordida da Pista 3 (05/12) — prova de RENDERIZAÇÃO da fileira de cartões de valor e da foto do "Publicamos para você"
  de /para-proprietarios (os .tsx reais; só as bordas são dublês, h17-render-harness/loader.mjs). Os fugitivos:
   • H4: o texto dos cartões tem de ser MOSTRADO, não só estar no código — renderizado, fora de qualquer classe ou atributo
     que o esconda (sr-only, hidden, invisible, opacity-0, aria-hidden…);
   • H16: o título renderizado é o título, nunca o identificador do cartão;
   • H5: o link dos pedidos vive SÓ no cartão dos pedidos (e a página não o tem fora dele);
   • H9: a foto no celular está ausente de verdade — não há <img> no servidor nem no 1.º desenho; só entra depois de o
     navegador confirmar a largura de computador (a prova no navegador, a 390 e a 1280, é a spec t2279).
  Roda: node --test src/components/institucional/h17-proprietarios.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";
import { TEXTO_ENDERECO_EXATO } from "../../lib/visitas/endereco-visita.ts";

register("./h17-render-harness/loader.mjs", import.meta.url);

const { CartoesValorProprietarios, CARTOES_VALOR } = await import("./cartoes-valor-proprietarios.tsx");
const { FotoSoNoComputador } = await import("./foto-so-no-computador.tsx");

const fileira = renderToStaticMarkup(h(CartoesValorProprietarios));
const cartoes = fileira.split("<li ").slice(1).map((c) => "<li " + c);
// Asserção alterada (E1374, 10/12): o ícone de linha deu lugar ao desenho da família (E1370), que é decorativo
// (aria-hidden="true", como o ícone já era) e tem classes de cor nos traços. O H4 olha o cartão sem o desenho; o H4b vê
// a classe do desenho (a etiqueta <svg>), não as dos traços. A trava da fornada 4 (e1374-f4-cartoes-secao) cobra o desenho.
const semDesenho = (c: string) => c.replace(/<svg\b[^>]*data-ilustracao="[^"]*"[^>]*>[\s\S]*?<\/svg>/g, "");
const soEtiquetaDoDesenho = (c: string) => c.replace(/(<svg\b[^>]*data-ilustracao="[^"]*"[^>]*>)[\s\S]*?<\/svg>/g, "$1</svg>");
const ESCONDE = /(?:^|\s)(sr-only|hidden|invisible|opacity-0|text-transparent|h-0|w-0|max-h-0|max-w-0|size-0|scale-0|collapse)(?=\s|$)/;
const ESPERADOS = [
  ["Pedidos de moradia da sua cidade chegam até você", "Receba solicitações compatíveis perto do seu imóvel"],
  // Asserção alterada (regra decidida pelo Gerente, 13/12/2026: o aluguel não é serviço e não tem nota fiscal; o documento
  // de cada pagamento ao proprietário é o recibo de aluguel). O cartão nomeia o recibo de aluguel; guarda: anunciar-aluguel-guardas.
  ["Contrato digital e recibo de aluguel", "Assine tudo digitalmente; cada pagamento confirmado gera o recibo de aluguel"],
  ["Você recebe direto, sem a Viva segurar o pagamento", "Transferência direto para sua conta, de forma segura"],
  // Asserção alterada (A21, 16/12): a frase fechada pelo coordenador, lida da constante única (o aceite, só, não liberta nada).
  ["Endereço protegido", TEXTO_ENDERECO_EXATO],
] as const;

test("H4: o título e o texto de cada cartão são renderizados e mostrados (nada os esconde)", () => {
  assert.equal(cartoes.length, 4, "quatro cartões");
  ESPERADOS.forEach(([titulo, texto], i) => {
    assert.ok(cartoes[i].includes(`<h2 class="font-title text-lg font-semibold text-forest">${titulo}</h2>`), `título do cartão ${i + 1}`);
    assert.ok(cartoes[i].includes(`<p class="mt-1 text-base text-muted">${texto}</p>`), `texto do cartão ${i + 1}`);
  });
  for (const m of semDesenho(fileira).matchAll(/class="([^"]*)"/g)) assert.doesNotMatch(m[1], ESCONDE, `classe que esconde: ${m[1]}`);
  assert.doesNotMatch(semDesenho(fileira), /\shidden(?:=|\s|>)|aria-hidden="true"|display:\s*none|visibility:\s*hidden/);
});

test("H16: o título mostrado é o título, nunca o identificador do cartão", () => {
  const titulos: string[] = [...fileira.matchAll(/<h2[^>]*>([^<]*)<\/h2>/g)].map((m) => m[1]);
  assert.deepEqual(titulos, ESPERADOS.map(([t]) => t));
  for (const c of CARTOES_VALOR) assert.ok(!(titulos as string[]).includes(c.id), `o identificador "${c.id}" não pode ser o título`);
});

test("H5: o link dos pedidos vive só no cartão dos pedidos (e a página não o tem fora dele)", () => {
  assert.equal((fileira.match(/href="\/dashboard\/pedidos-cidade"/g) ?? []).length, 1);
  const pedidos = cartoes.find((c) => c.includes('data-testid="proprietarios-pedidos-cidade"'));
  assert.ok(pedidos, "o cartão dos pedidos tem a marca proprietarios-pedidos-cidade (a t1770 procura-a)");
  assert.match(pedidos, /<a href="\/dashboard\/pedidos-cidade"[^>]*data-testid="proprietarios-ver-pedidos"[^>]*>Ver pedidos da cidade/);
  for (const c of cartoes.filter((c) => c !== pedidos)) assert.doesNotMatch(c, /pedidos-cidade/);
  const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(public)/para-proprietarios/page.tsx", import.meta.url), "utf8"));
  assert.doesNotMatch(pagina, /\/dashboard\/pedidos-cidade/, "a página não tem outro link dos pedidos fora do cartão");
});

test("H9: no servidor e no 1.º desenho a foto NÃO é renderizada (nenhum <img>), só o espaço dela", () => {
  const html = renderToStaticMarkup(h(FotoSoNoComputador, { src: "/x.webp", alt: "sala", sizes: "40vw", className: "relative hidden md:block md:w-2/5", testid: "proprietarios-publicamos-foto" }));
  assert.doesNotMatch(html, /<img/);
  assert.match(html, /data-testid="proprietarios-publicamos-foto" data-foto-desenhada="nao"/);
  const fonte = fonteSemComentarios(readFileSync(new URL("./foto-so-no-computador.tsx", import.meta.url), "utf8"));
  assert.match(fonte, /\{computador && <BrandImage /);
  assert.match(fonte, /window\.matchMedia\(LARGURA_DA_FOTO\)/);
});

// Delta da mordida da Pista 3 (05/12): H4b — o texto com altura de 1 píxel e corte passava (a 390 o corte fica abaixo da
// dobra); H5b — o link dos pedidos montado por concatenação passava pela procura no código da página.
const LIMITA_ALTURA = /(?:^|\s)(?:[\w-]+:)*(?:h-(?:px|0\.5|1|1\.5|2|\[[^\]]*\])|max-h-[\w.[\]-]+|size-(?:px|\[[^\]]*\]|[0-3])|line-clamp-[\w[\]-]+|truncate|overflow-(?:hidden|clip|y-hidden|y-clip)|text-\[0[^\]]*\]|leading-(?:\[0[^\]]*\]|none)|clip-[\w[\]-]+|\[clip[^\]]*\]|\[clip-path[^\]]*\]|\[height:[^\]]*\]|\[max-height:[^\]]*\])(?=\s|$)/;

test("H4b: nenhum elemento do cartão limita a altura ou corta o texto (classes exatas de cada um)", () => {
  assert.equal(cartoes.length, 4);
  cartoes.forEach((c, i) => {
    const classes = [...soEtiquetaDoDesenho(c).matchAll(/class="([^"]*)"/g)].map((m) => m[1]);
    const esperadas = [
      "flex gap-4 rounded-xl border border-line bg-white p-6 sm:flex-col",
      "h-15 w-20 shrink-0", // Asserção alterada (E1374, 10/12): era a bolinha do ícone de linha.
      "flex flex-1 flex-col",
      "font-title text-lg font-semibold text-forest",
      "mt-1 text-base text-muted",
      ...(i === 0 ? ["alvo-toque mt-auto inline-flex items-center gap-1 pt-3 font-medium text-forest underline-offset-2 hover:underline"] : []),
    ];
    assert.deepEqual(classes, esperadas, `cartão ${i + 1}: as classes de cada elemento`);
    for (const k of classes.filter((x) => !x.startsWith("h-15 w-20") /* Asserção alterada (E1374, 10/12) */)) assert.doesNotMatch(k, LIMITA_ALTURA, `cartão ${i + 1}: classe que limita a altura: ${k}`);
    assert.doesNotMatch(c, /style="/, `cartão ${i + 1}: sem estilo em linha`);
  });
  for (const k of ["h-px overflow-hidden", "max-h-px", "h-[1px]", "line-clamp-1", "truncate", "text-[0px]", "md:h-px", "overflow-clip", "[height:1px]"]) assert.match(` ${k} `, LIMITA_ALTURA, k);
});

test("H5b: um só link para os pedidos no HTML (qualquer forma do endereço) e nenhum montado na página", () => {
  const links = [...fileira.matchAll(/<a\b[^>]*href="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(links, ["/dashboard/pedidos-cidade"], "a fileira só tem o link dos pedidos, uma vez");
  const pedidos = cartoes.find((c) => c.includes('data-testid="proprietarios-pedidos-cidade"'))!;
  assert.equal((pedidos.match(/<a\b/g) ?? []).length, 1);
  // Na página: os pedaços de texto juntados por "+" ou por modelo `${…}` voltam a ser um só antes de procurar.
  const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(public)/para-proprietarios/page.tsx", import.meta.url), "utf8"));
  const junta = (s: string) => s.replace(/["'`]\s*\+\s*["'`]/g, "").replace(/\$\{\s*["'`]([^"'`]*)["'`]\s*\}/g, "$1");
  assert.doesNotMatch(junta(pagina), /pedidos-?cidade|pedidos["'`]?\s*[,)\]]\s*["'`]?-?cidade/i, "a página não monta outro link dos pedidos");
  for (const m of ['"/dashboard/" + "pedidos-cidade"', '"/dashboard/pedidos" + "-cidade"', "`/dashboard/${\"pedidos-cidade\"}`", '["/dashboard", "pedidos-cidade"].join("/")'])
    assert.match(junta(m), /pedidos-?cidade/, m);
});
