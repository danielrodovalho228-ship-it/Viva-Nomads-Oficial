/*
  #4863, cura da mordida da Pista 3 (DEFEITO na cabeça d78499030): os mutantes F9 (tirar o `fill` da foto do guia) e F10
  (`className="object-cover"` → `""`) sobreviviam a `npm test` inteiro, porque a trava de divida-fotos-cura.test.ts só lê o
  texto do `sizes`, do `onError` e do import.
  Aqui o GuiaFotos REAL é renderizado com o next/image VERDADEIRO (guia-harness: só o next/link é dublê). Assim:
    • sem `fill` (e sem width/height), o próprio next/image recusa-se a renderizar — o /guia-fotos e a etapa de fotos do
      cadastro cairiam; a trava falha no render;
    • com `fill`, o <img> sai a ocupar a moldura 4:3 inteira (posição absoluta, 100% × 100%, data-nimg="fill");
    • sem `object-cover`, a foto estica e deforma-se dentro do 4:3; a trava exige a classe no <img> que sai.
  Roda: node --test src/components/fotos/guia-fotos-foto.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./guia-harness/loader.mjs", import.meta.url);

const { GuiaFotos } = await import("./guia-fotos.tsx");
const { PARES_EXEMPLO } = await import("../../lib/fotos/guia.ts");

const OCUPA_A_MOLDURA = "position:absolute;height:100%;width:100%;left:0;top:0;right:0;bottom:0";

/** Cada foto de exemplo com a moldura que a envolve: <div class="relative aspect-[4/3] …"><img …>. */
function fotos(html: string) {
  return [...html.matchAll(/<div class="([^"]*)"><img ([^>]*)\/?>/g)].map((m) => ({ moldura: m[1], img: m[2] }));
}
const atributo = (img: string, nome: string) => new RegExp(`(?:^| )${nome}="([^"]*)"`).exec(img)?.[1];

for (const nivelTitulo of [3, 2] as const) {
  test(`#4863 F9/F10 — a foto do guia ocupa a moldura 4:3 inteira (fill) e corta sem deformar (object-cover), nivelTitulo ${nivelTitulo}`, () => {
    // F9: sem fill (nem width/height), o next/image real lança aqui e o teste cai.
    const html = renderToStaticMarkup(h(GuiaFotos, { nivelTitulo }));
    const lista = fotos(html);
    const esperadas = PARES_EXEMPLO.length * 2;
    assert.equal(lista.length, esperadas, `as ${esperadas} fotos de exemplo (Evite × Assim por ambiente)`);
    for (const { moldura, img } of lista) {
      const alt = atributo(img, "alt");
      assert.match(moldura, /(?:^| )relative(?: |$)/, `${alt}: a moldura é o pai posicionado do fill`);
      assert.match(moldura, /(?:^| )aspect-\[4\/3\](?: |$)/, `${alt}: a moldura 4:3`);
      // F9: o fill é o que põe a foto a ocupar a moldura toda.
      assert.equal(atributo(img, "data-nimg"), "fill", `${alt}: next/image em modo fill`);
      assert.ok(atributo(img, "style")?.startsWith(OCUPA_A_MOLDURA), `${alt}: ocupa a moldura inteira (${atributo(img, "style")})`);
      assert.equal(atributo(img, "width"), undefined, `${alt}: sem largura fixa (a largura é a da moldura)`);
      // F10: sem object-cover a foto estica dentro do 4:3.
      assert.deepEqual(atributo(img, "class")?.split(/\s+/), ["object-cover"], `${alt}: corta sem deformar`);
      // E pelo otimizador, com o sizes da coluna (o caso da dívida que esta cura fechou).
      assert.equal(atributo(img, "sizes"), "(min-width: 640px) 360px, calc(100vw - 36px)", `${alt}: sizes da coluna`);
      assert.match(atributo(img, "src") ?? "", /^\/_next\/image\?url=%2Fguia-fotos%2F/, `${alt}: passa pelo otimizador`);
    }
  });
}
