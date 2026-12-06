/*
  Fecho da Pista 3 (mordida do 4315, E1294) — o haReal tem de chegar à saída pelo CAMINHO REAL, não só às peças soltas.
  A R5 renderiza o ExemploVisita direto e lê o PropertyDetail por regex; os mutantes que forçavam o haReal no meio do
  caminho sobreviviam:
   • VisitaVideo / VisitaPresencial a passar haReal (verdadeiro) ao PedidoVisita;
   • o PedidoVisita a ignorar a prop que recebe;
   • o PropertyDetail a passar à BarraFixaCelular outra coisa que não o seu haReal (o regex casava o haReal={haReal}
     de outro componente, mais abaixo).
  Aqui: as folhas das duas visitas renderizam-se ABERTAS pelo componente exportado (o que o PropertyDetail usa), nos
  dois estados; e o elemento <BarraFixaCelular …/> lê-se recortado (só ele), sem comentários.
  Roda: node --test src/components/property/fecho-4315.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

register("./e1294-render-harness/loader.mjs", import.meta.url);
register("./fecho-4315-harness/portal.mjs", import.meta.url);
(globalThis as Record<string, unknown>).document ??= { body: {} };

const { VisitaVideo, VisitaPresencial } = await import("./visita-video.tsx");
const conta = (html: string, testid: string) => html.split(`data-testid="${testid}"`).length - 1;
const VER_REAIS = /<a href="\/buscar"[^>]*data-testid="([\w-]+-ver-reais)"[^>]*>Ver imóveis reais<\/a>/;

for (const [nome, Comp, prefixo] of [
  ["VisitaVideo", VisitaVideo, "visita-video"],
  ["VisitaPresencial", VisitaPresencial, "visita-presencial"],
] as const) {
  test(`fecho 4315 — ${nome} aberta num exemplo: sem real, a folha explica sem a saída; com real, a saída para /buscar`, () => {
    const props = (haReal: boolean) => ({ propertyId: "ube-003", exemplo: true, haReal, abrirInicial: true });
    const sem = renderToStaticMarkup(h(Comp, props(false)));
    assert.equal(conta(sem, `${prefixo}-demo`), 1, "a folha do exemplo está aberta");
    assert.equal(conta(sem, `${prefixo}-ver-reais`), 0, "sem real, nenhuma saída");
    assert.doesNotMatch(sem, /Ver imóveis reais/);
    const com = renderToStaticMarkup(h(Comp, props(true)));
    assert.equal(conta(com, `${prefixo}-demo`), 1);
    assert.equal(com.match(VER_REAIS)?.[1], `${prefixo}-ver-reais`, "com real, a saída");
  });
}

test("fecho 4315 — o PropertyDetail passa à BarraFixaCelular o seu próprio haReal (o elemento recortado)", () => {
  const f = fonteSemComentarios(readFileSync(new URL("../../app/(public)/imoveis/[id]/property-detail.tsx", import.meta.url), "utf8"));
  const i = f.indexOf("<BarraFixaCelular");
  assert.ok(i > 0);
  const fim = f.indexOf("/>\n", i);
  const el = f.slice(i, fim);
  assert.doesNotMatch(el.slice(1), /<[A-Za-z]/, "o recorte é um elemento só");
  const props = el.match(/\bhaReal=\{([^}]*)\}/g) ?? [];
  assert.deepEqual(props, ["haReal={haReal}"], "uma prop haReal, igual à do PropertyDetail");
});
