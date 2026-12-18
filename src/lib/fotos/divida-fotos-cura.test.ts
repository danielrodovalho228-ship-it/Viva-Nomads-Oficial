/*
  Frente de desempenho, resto da parte 3 (ordem do Daniel de 17/12, pista temporária): os casos de fotos ainda acima do
  orçamento na lista de dívida da t9609 (DIVIDA_FOTOS, tests/e2e/fixtures/orcamento-desempenho.ts, #4854). A régua é a do
  limite 4: no celular (390 px, densidade 2), a largura PEDIDA não passa do menor tamanho do Next que cobre 2× a mostrada.
  Aqui a prova pura de cada cura (o pedido que o navegador faz com o `sizes` ou a largura fixa de cada foto); a medida de
  verdade é a do laboratório, e a catraca obriga a tirar da lista o caso que passa a caber.
  Roda: node --test src/lib/fotos/divida-fotos-cura.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NO_CELULAR } from "./sizes-no-celular.ts";
import { larguraPermitida, TAMANHOS_DE_IMAGEM } from "../../../tests/e2e/fixtures/orcamento-desempenho.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const avaliar = (expr: string, vw: number): number =>
  Function(`"use strict"; return (${expr.replace(/^calc\(/, "(").replace(/(\d+(?:\.\d+)?)vw/g, (_, n) => String((Number(n) * vw) / 100)).replace(/px/g, "")});`)() as number;
/** O que o navegador pede a densidade 2 para uma largura de `sizes`: o menor tamanho do Next que cobre o dobro. */
const pedido = (larguraCss: number) => TAMANHOS_DE_IMAGEM.find((t) => t >= Math.ceil(larguraCss * 2))!;
/** Uma foto de largura fixa (`width` sem `sizes`): o srcset é 1x e 2x, e a 2x é o menor tamanho que cobre 2× a largura. */
const pedidoFixo = (width: number) => pedido(width);

test("/guia-fotos: a foto do par ocupa a coluna (390 − 32 de margem − 4 de borda = 354 px) e pede 750, não o arquivo de 1200", () => {
  assert.equal(NO_CELULAR.guiaFotos, "calc(100vw - 36px)");
  for (const [vw, px] of [[360, 324], [390, 354], [414, 378]] as const) assert.equal(avaliar(NO_CELULAR.guiaFotos, vw), px);
  assert.equal(pedido(avaliar(NO_CELULAR.guiaFotos, 390)), 750);
  assert.ok(pedido(354) <= larguraPermitida(354));
  const g = ler("src/components/fotos/guia-fotos.tsx");
  // A foto passa pelo otimizador (next/image), com o `sizes` da coluna: no celular, a largura toda menos a margem.
  assert.match(g, /import Image from "next\/image";/);
  assert.match(g, /sizes=\{SIZES_EXEMPLO\}/);
  assert.match(g, /const SIZES_EXEMPLO = `\(min-width: 640px\) 360px, \$\{NO_CELULAR\.guiaFotos\}`;/);
  assert.doesNotMatch(g, /<img\b/);
  // Nada se apaga: o arquivo que não abre continua a mostrar o "Exemplo em breve".
  assert.match(g, /onError=\{\(\) => setFalhou\(true\)\}/);
  assert.match(g, /Exemplo em breve/);
});

test("/parceiros/buscar: o avatar do cartão (56 px) pede 128 pelo otimizador, não o arquivo de 640", () => {
  assert.equal(pedidoFixo(56), 128);
  assert.ok(pedidoFixo(56) <= larguraPermitida(56));
  const c = ler("src/components/parceiros/cartao-parceiro.tsx");
  assert.match(c, /<Image src=\{p\.avatarUrl\} alt=\{`Foto de \$\{p\.nomePublico\}`\} width=\{56\} height=\{56\} className="h-14 w-14 rounded-full object-cover" \/>/);
  assert.doesNotMatch(c, /<img src=\{p\.avatarUrl\}/);
});

test("/parceiros/[slug]: o avatar (96 px no celular, 128 no computador) pede 256 pelo otimizador, não o arquivo de 640", () => {
  assert.equal(pedidoFixo(128), 256);
  assert.ok(pedidoFixo(128) <= larguraPermitida(96));
  const p = ler("src/app/(public)/parceiros/[slug]/page.tsx");
  assert.match(p, /<Image src=\{p\.avatarUrl\} alt=\{`Foto de \$\{p\.nomePublico\}`\} width=\{128\} height=\{128\} className="h-24 w-24 shrink-0 rounded-full border-4 border-white bg-white object-cover sm:h-32 sm:w-32" data-testid="parceiro-avatar" \/>/);
  assert.doesNotMatch(p, /<img src=\{p\.avatarUrl\}/);
});

test("a catraca: os casos curados aqui saem da lista de dívida (a régua do laboratório confirma no PR)", async () => {
  const { DIVIDA_FOTOS } = await import("../../../tests/e2e/fixtures/orcamento-desempenho.ts");
  for (const k of Object.keys(DIVIDA_FOTOS)) {
    assert.doesNotMatch(k, /^\/guia-fotos · /, k);
    assert.doesNotMatch(k, /^\/parceiros\/buscar · foto enviada · 56 px$/, k);
    assert.doesNotMatch(k, /^\/parceiros\/\[slug\] · foto enviada · 96 px$/, k);
  }
});

test("os dois da foto enviada a 828 eram reuso da cache: a dívida das fotos fica vazia e a medida não herda a cache", async () => {
  const { DIVIDA_FOTOS } = await import("../../../tests/e2e/fixtures/orcamento-desempenho.ts");
  assert.deepEqual(DIVIDA_FOTOS, {});
  const spec = ler("tests/e2e/specs/t9609-orcamento-desempenho.spec.ts");
  // O endereço resolve-se num contexto que fecha antes da medida; a medida abre o seu.
  assert.match(spec, /const ctxDoEndereco = await browser\.newContext\(opcoes\);\n\s*const destino = await resolver\(await ctxDoEndereco\.newPage\(\), sup\)\.finally\(\(\) => ctxDoEndereco\.close\(\)\);\n\s*const ctx = await browser\.newContext\(opcoes\);/);
});
