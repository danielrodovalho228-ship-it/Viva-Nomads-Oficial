/*
  E1348 (classe B, dados) — rascunho antigo com draft_data PARCIAL abria no assistente com os campos que faltam no
  draft_data vazios (o assistente só lia o draft_data; o cartão sobrepõe as colunas). Ao publicar, os vazios
  regravavam as colunas. A correção fica na CARGA: o que falta no draft_data vem das colunas gravadas; o que o
  draft_data tem vence. Sem conseguir ler as colunas, o rascunho parcial não abre (como o E1035).
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CHAVES_DAS_COLUNAS, rascunhoComColunas, rascunhoParcial, type ColunasGravadas } from "./rascunho-com-colunas.ts";

const colunas: ColunasGravadas = {
  title: "Apto 2 quartos no Centro",
  propertyType: "apartamento",
  description: "Descrição gravada na coluna.",
  bedrooms: 2,
  bathrooms: 1,
  areaM2: 64,
  minPeriodDays: 60,
  maxPeriodDays: 365,
  availableFrom: "2026-01-10T00:00:00Z",
  monthlyPrice: 2400,
  condoFee: 380,
  neighborhood: "Centro",
  city: "Uberlândia",
  photos: ["https://x/a.jpg", "https://x/b.jpg"],
};

test("P1 — draft_data só com o título: o resto vem das colunas", () => {
  const r = rascunhoComColunas({ title: "Título do rascunho" }, colunas);
  assert.equal(r.title, "Título do rascunho");
  assert.equal(r.description, "Descrição gravada na coluna.");
  assert.equal(r.bedrooms, "2");
  assert.equal(r.bathrooms, "1");
  assert.equal(r.areaM2, "64");
  assert.equal(r.minPeriod, "60");
  assert.equal(r.maxPeriod, "365");
  assert.equal(r.availableFrom, "2026-01-10");
  assert.equal(r.monthlyPrice, "2400");
  assert.equal(r.condoFee, "380");
  assert.equal(r.neighborhood, "Centro");
  assert.equal(r.city, "Uberlândia");
  assert.equal(r.propertyType, "apartamento");
  assert.deepEqual((r.photos as { url: string }[]).map((p) => p.url), colunas.photos);
});

test("P2 — o que o draft_data tem vence a coluna (mesmo diferente)", () => {
  const r = rascunhoComColunas({ bedrooms: "3", neighborhood: "Tibery", photos: [{ id: "p", url: "https://x/z.jpg" }] }, colunas);
  assert.equal(r.bedrooms, "3");
  assert.equal(r.neighborhood, "Tibery");
  assert.deepEqual((r.photos as { url: string }[]).map((p) => p.url), ["https://x/z.jpg"]);
});

test("P3 — vazio no draft_data (\"\", null, lista vazia) conta como falta", () => {
  const r = rascunhoComColunas({ description: "", bedrooms: null, photos: [] }, colunas);
  assert.equal(r.description, "Descrição gravada na coluna.");
  assert.equal(r.bedrooms, "2");
  assert.equal((r.photos as unknown[]).length, 2);
});

test("P4 — coluna zerada/vazia não inventa valor; chaves fora do mapa ficam intactas", () => {
  const r = rascunhoComColunas({ step: 4, faixas: { a: true } }, { ...colunas, bathrooms: 0, description: "", photos: [] });
  assert.equal("bathrooms" in r, false);
  assert.equal("description" in r, false);
  assert.equal("photos" in r, false);
  assert.equal(r.step, 4);
  assert.deepEqual(r.faixas, { a: true });
});

test("P5 — não muda o draft_data recebido", () => {
  const d = { title: "T" };
  rascunhoComColunas(d, colunas);
  assert.deepEqual(d, { title: "T" });
});

test("P6 — rascunhoParcial: falta alguma chave do mapa → parcial; draft_data completo → não; nulo → não (é o E1035)", () => {
  assert.equal(rascunhoParcial({ title: "T" }), true);
  const completo = Object.fromEntries(CHAVES_DAS_COLUNAS.map((k) => [k, k === "photos" ? [{ url: "u" }] : "v"]));
  assert.equal(rascunhoParcial(completo), false);
  assert.equal(rascunhoParcial({ ...completo, city: "" }), true);
  assert.equal(rascunhoParcial(null), false);
});

const PAGINA = readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8");
const abertura = (() => {
  const i = PAGINA.indexOf("const r = await abrirRascunho(draftParam)");
  return PAGINA.slice(i, PAGINA.indexOf("fichaDentroDoImovel(draftParam)", i));
})();

test("A1 — o assistente lê as colunas quando o draft_data é parcial e aplica o draft_data COMPLETADO", () => {
  assert.match(abertura, /rascunhoParcial\(d\)/);
  assert.match(abertura, /aplicarDraft\(rascunhoComColunas\(d as Record<string, unknown>, gravado\)\)/);
});

test("A2 — sem conseguir ler as colunas, o rascunho parcial não abre (motivo indisponivel)", () => {
  const bloco = abertura.slice(abertura.indexOf("rascunhoParcial(d)"));
  assert.match(bloco, /if \(!gravado\) \{\s*setFechado\(\{ id: draftParam, motivo: "indisponivel" \}\);\s*return;/);
});
