/*
  E1432 (aprovado pelo Daniel, mockup e1432-endereco-identificacao-aviso.html) — trava do passo do endereço.
  1. O aviso de privacidade abre a etapa, antes de qualquer campo.
  2. Cada valor no seu campo: Rua, Número, Complemento, CEP, Bairro, Cidade e ESTADO (campo próprio, visível); a cidade
     sem a UF colada ("Uberlândia", não "Uberlândia (MG)").
  3. A identificação: o que vem do ViaCEP (e da busca pelo endereço) põe o bairro no Bairro e a UF no Estado — o nome do
     estado ("Minas Gerais", que o ViaCEP também manda) nunca vai para o Bairro.
  4. A vista pública dentro da etapa: só o bairro e a região, nunca a rua nem o número.
  Roda: node --test src/components/cadastro-v2/e1432-endereco-identificacao.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { EnderecoVista, VistaPublicaEndereco } = await import("./etapa-endereco.tsx");
const { ENDERECO } = await import("../../lib/prototipos/cadastro/textos.ts");
const { buscarCep, buscarPorEndereco } = await import("../../lib/cep/buscar.ts");
const { aplicarResultadoCep } = await import("../../lib/cep/aplicar.ts");

const cheios = {
  busca: "",
  cep: "38402-288",
  rua: "Avenida Comendador Alexandrino Garcia",
  numero: "3441",
  complemento: "",
  bairro: "Cazeca",
  cidade: "Uberlândia",
  estado: "MG",
};
const render = (props: Record<string, unknown> = {}) => renderToStaticMarkup(h(EnderecoVista, { valores: cheios, comPino: true, ...props } as never));
const rotulos = (html: string) => [...html.matchAll(/<label for="[^"]+" class="text-sm font-semibold text-ink">([^<]+)<\/label>/g)].map((m) => m[1]);
const valorDe = (html: string, id: string) => html.match(new RegExp(`<input id="${id}"[^>]*value="([^"]*)"`))?.[1];

test("o aviso de privacidade abre a etapa, antes de qualquer campo", () => {
  const html = render();
  const aviso = html.indexOf('data-testid="aviso-endereco-protegido"');
  assert.ok(aviso > 0, "o aviso está na etapa");
  assert.ok(aviso < html.indexOf("<label"), "antes do primeiro campo");
  assert.ok(html.includes(ENDERECO.aviso.titulo), "o título do aviso");
  assert.ok(html.includes(ENDERECO.aviso.texto), "o texto do aviso");
  assert.match(ENDERECO.aviso.titulo, /^Seu endereço exato fica protegido\.$/);
  assert.match(ENDERECO.aviso.texto, /não aparece no anúncio/);
  assert.doesNotMatch(`${ENDERECO.aviso.titulo} ${ENDERECO.aviso.texto}`, /(?<!com)partilh/, "pt-BR: compartilhar, não partilhar");
});

test("os campos do mockup, na ordem: Rua, Número, Complemento, CEP, Bairro, Cidade e Estado", () => {
  const html = render();
  assert.deepEqual(rotulos(html), [ENDERECO.buscar, "Rua", "Número", "Complemento", "CEP", "Bairro", "Cidade", "Estado"]);
  assert.equal(ENDERECO.buscar, "CEP ou endereço");
});

test("cada valor no seu campo: bairro é bairro, cidade é cidade, estado é estado", () => {
  const html = render();
  assert.equal(valorDe(html, "bairro"), "Cazeca");
  assert.equal(valorDe(html, "cidade"), "Uberlândia");
  assert.equal(valorDe(html, "estado"), "MG");
  const estado = html.match(/<input id="estado"[^>]*\/>/)![0];
  assert.ok(estado.includes('maxLength="2"'), "a sigla do estado, duas letras");
});

test("a linha do mapa pergunta se o pino está no lugar certo", () => {
  assert.equal(ENDERECO.pino, "O pino está no lugar certo? Se não estiver, arraste o pino até a porta do imóvel.");
  assert.ok(render().includes(ENDERECO.pino));
});

// O ViaCEP devolve também o NOME do estado ("estado": "Minas Gerais", campo novo da API). Ele nunca é o bairro.
const respostaViaCep = { cep: "38402-288", logradouro: "Avenida Comendador Alexandrino Garcia", bairro: "Cazeca", localidade: "Uberlândia", uf: "MG", estado: "Minas Gerais" };
const responde = (corpo: unknown) => async () => ({ ok: true, status: 200, json: async () => corpo });

test("identificação pelo CEP: bairro no Bairro, cidade na Cidade, UF no Estado (o nome do estado nunca no Bairro)", async () => {
  const r = await buscarCep("38402-288", responde(respostaViaCep));
  assert.deepEqual(r, { tipo: "rua", rua: "Avenida Comendador Alexandrino Garcia", bairro: "Cazeca", cidade: "Uberlândia", uf: "MG" });
  const a = aplicarResultadoCep(r, { rua: "", bairro: "", cidade: "" }, new Set());
  assert.equal(a.bairro, "Cazeca");
  assert.equal(a.cidade, "Uberlândia");
  assert.equal(a.uf, "MG");
  assert.notEqual(a.bairro, "Minas Gerais");
});

test("identificação pela busca do endereço: a opção leva bairro, cidade e UF, cada um no seu lugar", async () => {
  const { opcoes } = await buscarPorEndereco("MG", "Uberlândia", "Comendador Alexandrino", responde([respostaViaCep]));
  assert.deepEqual(opcoes, [{ cep: "38402-288", rua: "Avenida Comendador Alexandrino Garcia", bairro: "Cazeca", cidade: "Uberlândia", uf: "MG" }]);
});

test("o assistente real liga o campo Estado à UF do formulário e mostra a cidade sem a UF colada", () => {
  const real = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/etapa-onde-fica.tsx", import.meta.url), "utf8");
  assert.match(real, /estado: p\.uf,/);
  assert.match(real, /cidade: p\.city,/);
  assert.doesNotMatch(real, /cidadeNoCampo\(/, "a cidade não leva mais a UF entre parênteses");
  assert.match(real, /campo === "estado"/);
  assert.match(real, /"data-testid": "cadastro-estado"/);
  const pagina = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8");
  assert.match(pagina, /setUf=\{setUf\}/, "a página entrega o setter da UF ao passo");
});

test("a vista pública dentro da etapa: o bairro e a região, nunca a rua nem o número", () => {
  const html = renderToStaticMarkup(h(VistaPublicaEndereco, { bairro: "Cazeca", cidade: "Uberlândia", uf: "MG" } as never));
  assert.match(html, /data-testid="vista-publica-endereco"/);
  assert.ok(html.includes("Localização aproximada: bairro Cazeca."));
  assert.ok(html.includes("Uberlândia, MG"));
  assert.ok(html.includes(ENDERECO.publica.nota));
  assert.doesNotMatch(html, /Alexandrino|3441|38402/, "sem rua, número nem CEP");
});

test("o real põe a vista pública na etapa", () => {
  const real = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/etapa-onde-fica.tsx", import.meta.url), "utf8");
  assert.match(real, /<VistaPublicaEndereco bairro=\{p\.neighborhood\} cidade=\{p\.city\} uf=\{p\.uf\} \/>/);
});
