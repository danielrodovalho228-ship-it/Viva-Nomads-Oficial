/*
  E1328 (Cadastro v2, etapa D, Passo 3 — Endereço) — prova de RENDERIZAÇÃO da EnderecoVista, a peça que o protótipo e o
  assistente real partilham (os .tsx reais; só as bordas são dublês, render-harness/loader.mjs).
  Prende o que sai na tela. E1432 (mockup aprovado) trocou a ordem e a grelha: o aviso de privacidade, a busca ("CEP ou
  endereço") e os sete campos em duas colunas (Rua à largura toda, Número | Complemento, CEP | Bairro, Cidade | Estado),
  sem exemplo dentro dos campos; o erro junto do campo (borda, frase e aria-describedby); o mapa com a pergunta do pino
  (zona tapada na trava de fidelidade); o pino só com rua; o mapa do real no lugar do pino desenhado; o que o real diz
  junto de um campo. A identificação e a vista pública: e1432-endereco-identificacao.render.test.ts.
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

const vazios = { busca: "", cep: "", rua: "", numero: "", complemento: "", bairro: "", cidade: "", estado: "" };
const cheios = { busca: "Rua Rio Grande do Norte, 1200", cep: "38408-100", rua: "Rua Rio Grande do Norte", numero: "1200", complemento: "Apto 302", bairro: "Santa Mônica", cidade: "Uberlândia", estado: "MG" };
const render = (props: Record<string, unknown>) => renderToStaticMarkup(h(EnderecoVista, { valores: vazios, comPino: false, ...props } as never));
const rotulos = (html: string) => [...html.matchAll(/<label for="[^"]+" class="text-sm font-semibold text-ink">([^<]+)<\/label>/g)].map((m) => m[1]);

test("os rótulos aprovados, na ordem do desenho; nenhum exemplo dentro dos campos", () => {
  const html = render({});
  assert.deepEqual(rotulos(html), ["CEP ou endereço", "Rua", "Número", "Complemento", "CEP", "Bairro", "Cidade", "Estado"]);
  assert.deepEqual(Object.values(ENDERECO).slice(0, 8), rotulos(html));
  assert.doesNotMatch(html, /placeholder=/);
  assert.doesNotMatch(html, /v2-erro/, "sem erro de início");
});

test("a grelha do mockup E1432: o aviso, a busca à largura toda, a Rua à largura toda e o resto aos pares", () => {
  const html = render({});
  assert.match(html, /^<div data-testid="v2-endereco"><div class="[^"]*" data-testid="aviso-endereco-protegido">.*?<\/div><div><label for="busca"/);
  const colunas = [...html.matchAll(/<div(?: class="([^"]*)")?><label for="([a-z]+)"/g)].map((m) => `${m[2]}:${m[1] ?? "1"}`);
  assert.deepEqual(colunas, ["busca:1", "rua:col-span-2", "numero:1", "complemento:1", "cep:1", "bairro:1", "cidade:1", "estado:1"]);
  assert.match(html, /<div class="mt-4 grid grid-cols-2 gap-x-3 gap-y-4">/);
});

test("o mapa: caixa 16:9 tapada na trava, a linha do pino; o pino desenhado só com rua", () => {
  const vazio = render({});
  // Asserção alterada (Grupo C do laboratório, t614/t621, 17/12): sem mapa, a caixa declara o estado só ao leitor de ecrã
  // (role="status", sr-only), antes da linha do pino; o desenho não muda.
  assert.match(vazio, /data-mascara="mapa" data-testid="v2-mapa"><p role="status" class="sr-only">O mapa aparece quando a rua e a cidade estiverem preenchidas\.<\/p><p class="absolute inset-x-0 bottom-0 z-\[500\] bg-white px-3 py-2 text-sm text-muted">O pino está no lugar certo\? Se não estiver, arraste o pino até a porta do imóvel\.<\/p><\/div><\/div>$/);
  assert.doesNotMatch(vazio, /data-icone="MapPin"/, "sem rua, sem pino");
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
  assert.match(html, /<input id="cidade"[^>]*value="Uberlândia"/);
  assert.match(html, /<input id="estado"[^>]*value="MG"/);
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
