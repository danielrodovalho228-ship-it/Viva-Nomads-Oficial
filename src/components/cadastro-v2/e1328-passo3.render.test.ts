/*
  E1328 (Cadastro v2, etapa D, Passo 3 — Endereço) — prova de RENDERIZAÇÃO da EnderecoVista, a peça que o protótipo e o
  assistente real partilham (os .tsx reais; só as bordas são dublês, render-harness/loader.mjs).
  Prende o que sai na tela: a busca pelo CEP ou pela rua e os seis campos com os rótulos aprovados, na ordem e na grelha
  do desenho (CEP | Rua, Número | Complemento, Bairro | Cidade), sem exemplo dentro dos campos; o erro junto do campo
  (borda, frase e aria-describedby); o mapa com a linha "Arraste o pino até a entrada do prédio." (zona tapada na trava
  de fidelidade); o pino só com rua; o mapa do real no lugar do pino desenhado; o que o real diz junto de um campo.
  Roda: node --test src/components/cadastro-v2/e1328-passo3.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { EnderecoVista } = await import("./etapa-endereco.tsx");
const { ENDERECO } = await import("../../lib/prototipos/cadastro/textos.ts");

const vazios = { busca: "", cep: "", rua: "", numero: "", complemento: "", bairro: "", cidade: "" };
const cheios = { busca: "Rua Rio Grande do Norte, 1200", cep: "38408-100", rua: "Rua Rio Grande do Norte", numero: "1200", complemento: "Apto 302", bairro: "Santa Mônica", cidade: "Uberlândia (MG)" };
const render = (props: Record<string, unknown>) => renderToStaticMarkup(h(EnderecoVista, { valores: vazios, comPino: false, ...props } as never));
const rotulos = (html: string) => [...html.matchAll(/<label for="[^"]+" class="text-sm font-semibold text-ink">([^<]+)<\/label>/g)].map((m) => m[1]);

test("os rótulos aprovados, na ordem do desenho; nenhum exemplo dentro dos campos", () => {
  const html = render({});
  assert.deepEqual(rotulos(html), ["Buscar pelo CEP ou pela rua", "CEP", "Rua", "Número", "Complemento", "Bairro", "Cidade"]);
  assert.deepEqual(Object.values(ENDERECO).slice(0, 7), rotulos(html));
  assert.doesNotMatch(html, /placeholder=/);
  assert.doesNotMatch(html, /v2-erro/, "sem erro de início");
});

test("a grelha do desenho: busca à largura toda; CEP 2/6 | Rua 4/6, Número 2/6 | Complemento 4/6, Bairro 3/6 | Cidade 3/6", () => {
  const html = render({});
  assert.match(html, /^<div data-testid="v2-endereco"><div><label for="busca"/);
  const colunas = [...html.matchAll(/<div class="(sm:col-span-\d)"><label for="([a-z]+)"/g)].map((m) => `${m[2]}:${m[1]}`);
  assert.deepEqual(colunas, ["cep:sm:col-span-2", "rua:sm:col-span-4", "numero:sm:col-span-2", "complemento:sm:col-span-4", "bairro:sm:col-span-3", "cidade:sm:col-span-3"]);
  assert.match(html, /<div class="mt-4 grid gap-4 sm:grid-cols-6">/);
});

test("o mapa: caixa 16:9 tapada na trava, a linha do pino; o pino desenhado só com rua", () => {
  const vazio = render({});
  assert.match(vazio, /data-mascara="mapa" data-testid="v2-mapa"><p class="absolute inset-x-0 bottom-0 z-\[500\] bg-white px-3 py-2 text-sm text-muted">Arraste o pino até a entrada do prédio\.<\/p><\/div><\/div>$/);
  assert.doesNotMatch(vazio, /<svg/, "sem rua, sem pino");
  const comRua = render({ valores: cheios, comPino: true });
  assert.match(comRua, /data-testid="v2-mapa"><svg data-icone="MapPin" class="h-8 w-8 text-forest"><\/svg><p /);
});

test("o real: valores controlados, o mapa dele no lugar do pino desenhado, atributos e o que diz junto do campo", () => {
  let mudou: unknown[] = [];
  const html = render({
    valores: cheios,
    comPino: true,
    aoMudar: (...a: unknown[]) => (mudou = a),
    mapa: h("div", { "data-testid": "mapa-real" }),
    atributos: { cep: { "data-testid": "cadastro-cep", name: "vn-cadastro-a1", inputMode: "numeric" } },
    junto: { cep: h("span", { "data-testid": "cep-resultado" }, "Endereço encontrado") },
  });
  const cep = html.match(/<input id="cep"[^>]*\/>/)![0];
  for (const a of ['data-testid="cadastro-cep"', 'name="vn-cadastro-a1"', 'inputMode="numeric"', 'value="38408-100"']) assert.ok(cep.includes(a), a);
  assert.match(html, /value="Uberlândia \(MG\)"/);
  assert.match(html, /<span data-testid="cep-resultado">Endereço encontrado<\/span><\/div>/);
  assert.match(html, /data-testid="v2-mapa"><div class="absolute inset-0 z-0"><div data-testid="mapa-real"><\/div><\/div>/);
  assert.doesNotMatch(html, /MapPin/, "o mapa do real no lugar do pino desenhado");
  assert.deepEqual(mudou, [], "renderizar não muda nada");
});

test("o erro junto do campo: borda vermelha, a frase aprovada e aria-describedby", () => {
  const html = render({ erros: { numero: "Informe o número." } });
  assert.match(html, /<input id="numero" aria-invalid="true" aria-describedby="numero-erro" class="[^"]*border-red-700" value=""\/><p id="numero-erro" role="alert" class="mt-2 text-sm font-semibold text-red-700" data-testid="v2-erro">Informe o número\.<\/p>/);
  assert.equal((html.match(/border-red-700/g) ?? []).length, 1, "só o campo com erro");
});
