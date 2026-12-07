/*
  E1328 (Cadastro v2, etapa D, Passo 10) — cura do Gerente (#4430): a prévia lateral mostra "R$ X/mês total" sempre que
  houver preço definido, tal e qual a captura aprovada passo-10-pendencias-1440 (protótipo). O grupo de preços da Revisão
  ("Como fica o anúncio") continua fora — a decisão de 06/12 manda não duplicar a prévia, não tirar a linha do total.
  Roda: node --test src/components/cadastro-v2/e1328-passo10-total-na-previa.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { PreviaAnuncio } = await import("../../app/(dashboard)/dashboard/imoveis/novo/previa-anuncio.tsx");
const { textosTotalMensal, calcularTudoIncluido } = await import("../../lib/precos.ts");
const { formatBRL } = await import("../../lib/utils.ts");
const PAGINA = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8");

const BASE = {
  foto: null, titulo: "", tipo: "apartment", quartos: 2, areaM2: 62, mobiliado: true, pets: false,
  bairro: "Centro", cidade: "Uberlândia", uf: "MG", publicado: false,
};
const desenhar = (total: string | null | undefined) =>
  renderToStaticMarkup(h(PreviaAnuncio as unknown as (p: Record<string, unknown>) => JSX.Element, { ...BASE, total }));

test("Total na prévia (a): com preço definido, a prévia lateral mostra a linha do total, logo depois de quartos e área", () => {
  const html = desenhar("R$ 3.270/mês total");
  assert.match(html, /data-testid="previa-total"[^>]*>R\$ 3\.270\/mês total</);
  assert.ok(html.indexOf('data-testid="previa-linha"') < html.indexOf('data-testid="previa-total"'));
  assert.ok(html.indexOf('data-testid="previa-total"') < html.indexOf('data-testid="previa-chips"'));
});

test("Total na prévia (b): sem preço definido, a linha não aparece", () => {
  assert.doesNotMatch(desenhar(null), /previa-total|mês total/);
  assert.doesNotMatch(desenhar(undefined), /previa-total|mês total/);
});

test("Total na prévia (c): a página liga a linha ao preço definido e ao total do cartão (textosTotalMensal)", () => {
  assert.equal((PAGINA.match(/total=\{Number\(monthlyPrice\) > 0 \? textosTotalMensal\(previewProperty\)\.destaque : null\}/g) ?? []).length, 1);
  assert.match(PAGINA, /import \{[^}]*\btextosTotalMensal\b[^}]*\} from "@\/lib\/precos"/);
});

test("Total na prévia (d): o texto é o mesmo do protótipo (calcularTudoIncluido) — R$ 3.000 + condomínio R$ 270 = R$ 3.270/mês total", () => {
  const imovel = { monthlyPrice: 3000, condoFee: 270, utilitiesMode: "fixed" as const, utilitiesEstimate: 0 };
  const destaque = textosTotalMensal(imovel as never).destaque;
  assert.match(destaque, /^R\$\s3\.270\/mês total$/);
  assert.equal(destaque, `${formatBRL(calcularTudoIncluido(imovel as never).total)}/mês total`);
});
