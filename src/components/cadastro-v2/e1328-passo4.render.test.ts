/*
  E1328 (Cadastro v2, etapa D, Passo 4 — Detalhes) — prova de RENDERIZAÇÃO da DetalhesVista, a peça que o protótipo e o
  assistente real partilham, e da EtapaDetalhes do real (os .tsx reais; só as bordas são dublês, render-harness/loader.mjs).
  Prende o que sai na tela: os cinco rótulos aprovados na ordem e na grelha do desenho (Quartos | Banheiros | Área,
  Pessoas | Vagas), nada mais no bloco; o número do meio do real é campo digitável com o desenho do número do protótipo e
  o vazio mostra "0" sem gravar nada (W-3); o erro da área com a frase aprovada; as marcas do real junto do contador.
  Roda: node --test src/components/cadastro-v2/e1328-passo4.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { DetalhesVista } = await import("./etapa-detalhes.tsx");
const { EtapaDetalhes, numeroDoCampo } = await import("../../app/(dashboard)/dashboard/imoveis/novo/etapa-detalhes.tsx");
const { DETALHES, ERRO_DA_ETAPA } = await import("../../lib/prototipos/cadastro/textos.ts");

const zeros = { quartos: 0, banheiros: 0, pessoas: 0, vagas: 0 };
const vista = (props: Record<string, unknown>) => renderToStaticMarkup(h(DetalhesVista, { valores: zeros, aoMudar: () => {}, area: "", ...props } as never));
const nada = () => {};
const real = (props: Record<string, unknown>) =>
  renderToStaticMarkup(
    h(EtapaDetalhes, {
      bedrooms: "",
      setBedrooms: nada,
      bathrooms: "",
      setBathrooms: nada,
      areaM2: "",
      setAreaM2: nada,
      maxGuests: "",
      setMaxGuests: nada,
      parkingSpots: "",
      setParkingSpots: nada,
      sugerido: () => false,
      tirarSugestao: nada,
      erros: {},
      ...props,
    } as never),
  );
const rotulos = (html: string) => [...html.matchAll(/class="text-sm font-semibold text-ink">([^<]+)<\/(?:p|label)>/g)].map((m) => m[1]);

test("os cinco rótulos aprovados, na ordem do desenho, e nada mais no bloco", () => {
  const html = vista({});
  assert.deepEqual(rotulos(html), ["Quartos", "Banheiros", "Área (m²)", "Pessoas", "Vagas"]);
  assert.deepEqual(Object.values(DETALHES), rotulos(html));
  assert.match(html, /^<div class="grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="v2-detalhes">/);
  assert.match(html, /<div class="col-span-2 rounded-lg border bg-white p-3 sm:col-span-1 border-line" data-testid="v2-contador-area">/);
  assert.doesNotMatch(html, /placeholder=|v2-erro|marca-sugerido|veio-da-matricula/);
});

test("o real: os mesmos rótulos e grelha; o número do meio é campo (testids de sempre) e o vazio mostra 0 sem valor (W-3)", () => {
  const html = real({});
  assert.deepEqual(rotulos(html), ["Quartos", "Banheiros", "Área (m²)", "Pessoas", "Vagas"]);
  for (const [id, testid] of [["quartos", "cadastro-quartos"], ["banheiros", "cadastro-banheiros"], ["pessoas", "cadastro-capacidade"], ["vagas", "cadastro-vagas"]]) {
    const campo = html.match(new RegExp(`<input type="number"[^>]*data-testid="${testid}"[^>]*/>`));
    assert.ok(campo, testid);
    assert.ok(campo[0].includes('value=""'), `${testid} vazio continua vazio`);
    assert.ok(campo[0].includes('placeholder="0"'), `${testid} mostra 0`);
    assert.ok(campo[0].includes(`aria-labelledby="${id}-rotulo"`), `${testid} rotulado`);
    assert.ok(campo[0].includes("field-sizing-content min-w-8") && campo[0].includes("text-lg! font-semibold text-ink") && campo[0].includes("placeholder:text-ink"), `${testid} com o desenho do número`);
  }
  assert.match(html, /<input id="area" inputMode="numeric" class="[^"]*border-line" data-testid="cadastro-area" value=""\/>/);
  assert.doesNotMatch(html, /<span class="min-w-8/, "no real, nenhum número só de leitura");
  assert.doesNotMatch(html, /marca-sugerido|veio-da-matricula|v2-erro/);
});

test("o real mostra o que está gravado; o número do contador é o do campo (vazio ou inválido = 0)", () => {
  const html = real({ bedrooms: "2", bathrooms: "1", areaM2: "62", maxGuests: "3", parkingSpots: "1" });
  assert.match(html, /data-testid="cadastro-quartos" value="2"\/>/);
  assert.match(html, /data-testid="cadastro-area" value="62"/);
  assert.equal(numeroDoCampo(""), 0);
  assert.equal(numeroDoCampo("  "), 0);
  assert.equal(numeroDoCampo("x"), 0);
  assert.equal(numeroDoCampo("3"), 3);
});

test("o erro da área: borda vermelha, a frase aprovada e aria-describedby", () => {
  const html = real({ areaM2: "0", erros: { area: ERRO_DA_ETAPA[4].mensagem } });
  assert.equal(ERRO_DA_ETAPA[4].mensagem, "A área precisa ser maior que 0 m².");
  assert.match(html, /<input id="area" inputMode="numeric" aria-invalid="true" aria-describedby="area-erro" class="[^"]*border-red-700" data-testid="cadastro-area" value="0"\/><p id="area-erro" role="alert" class="mt-2 text-sm font-semibold text-red-700" data-testid="v2-erro">A área precisa ser maior que 0 m²\.<\/p>/);
  assert.match(html, /class="col-span-2 rounded-lg border bg-white p-3 sm:col-span-1 border-red-700"/);
});

test("junto do contador, só quando há o que dizer: a marca de sugerido (IA) e a de veio da matrícula", () => {
  const html = real({ sugerido: (c: string) => c === "capacidade", daMatricula: new Set(["vagas", "area"]) });
  assert.equal((html.match(/data-testid="marca-sugerido"/g) ?? []).length, 1);
  assert.match(html, /data-testid="cadastro-capacidade" value=""\/><button[^>]*aria-label="Mais pessoas"[^]*?<\/button><\/div><p class="mt-2"><span[^>]*data-testid="marca-sugerido"/);
  assert.equal((html.match(/data-testid="veio-da-matricula"/g) ?? []).length, 2);
  assert.match(html, /data-testid="cadastro-area" value=""\/><span[^>]*data-testid="veio-da-matricula"/);
});
