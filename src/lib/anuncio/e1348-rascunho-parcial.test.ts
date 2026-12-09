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

/* ── Delta família K (ORDEM-DUET-2009 §4, retomada pela ORDEM-DUET-2078): os fugitivos da mordida da Pista 3. ── */

/** Colunas com TODOS os campos do mapa preenchidos, cada um com um valor distinto. */
const TODAS: ColunasGravadas = {
  title: "Título da coluna",
  propertyType: "casa",
  description: "Descrição da coluna",
  bedrooms: 3,
  bathrooms: 2,
  areaM2: 87,
  parkingSpots: 1,
  maxGuests: 4,
  minPeriodDays: 30,
  maxPeriodDays: 180,
  availableFrom: "2026-02-01T12:00:00Z",
  availableUntil: "2026-08-31T23:59:00Z",
  monthlyPrice: 3100,
  airbnbMonthlyPrice: 4200,
  condoFee: 450,
  neighborhood: "Martins",
  city: "Uberlândia",
  videoUrl: "https://video/x.mp4",
  internetMbps: 300,
  photos: ["https://x/1.jpg", "https://x/2.jpg"],
};

/** Chave do draft_data → o valor esperado a partir de TODAS (a coluna certa, com a conversão da edição). */
const ESPERADO: Record<string, unknown> = {
  title: "Título da coluna",
  propertyType: "casa",
  description: "Descrição da coluna",
  bedrooms: "3",
  bathrooms: "2",
  areaM2: "87",
  parkingSpots: "1",
  maxGuests: "4",
  minPeriod: "30",
  maxPeriod: "180",
  availableFrom: "2026-02-01",
  availableUntil: "2026-08-31",
  monthlyPrice: "3100",
  airbnbMensal: "4200",
  condoFee: "450",
  neighborhood: "Martins",
  city: "Uberlândia",
  videoUrl: "https://video/x.mp4",
  internetMbps: "300",
  photos: [
    { id: "col-0", url: "https://x/1.jpg", name: "", path: null, demo: false },
    { id: "col-1", url: "https://x/2.jpg", name: "", path: null, demo: false },
  ],
};

test("K-mapa (K1, K3–K9, K11–K13) — as chaves do mapa são exatamente estas, na ordem", () => {
  assert.deepEqual([...CHAVES_DAS_COLUNAS], Object.keys(ESPERADO));
});

test("K-mapa — draft_data vazio: cada chave vem da SUA coluna, com a conversão certa (uma asserção por chave)", () => {
  const r = rascunhoComColunas({}, TODAS);
  for (const [k, v] of Object.entries(ESPERADO)) assert.deepEqual(r[k], v, `chave ${k}`);
  assert.deepEqual(Object.keys(r).sort(), Object.keys(ESPERADO).sort(), "nenhuma chave a mais");
});

test("K-mapa — cada chave sozinha: só ela falta no draft_data, só ela é preenchida, e com o valor da sua coluna", () => {
  for (const k of Object.keys(ESPERADO)) {
    const cheio = Object.fromEntries(Object.keys(ESPERADO).filter((x) => x !== k).map((x) => [x, `draft-${x}`]));
    const r = rascunhoComColunas(cheio, TODAS);
    assert.deepEqual(r[k], ESPERADO[k], `chave ${k}`);
    for (const x of Object.keys(cheio)) assert.equal(r[x], `draft-${x}`, `${k}: a chave ${x} do draft_data venceu`);
    assert.equal(rascunhoParcial(cheio), true, `${k}: faltar só ela já é parcial`);
  }
});

test("K-mapa — colunas numéricas zeradas, negativas ou não finitas não inventam valor (cada uma)", () => {
  const NUM: [keyof ColunasGravadas, string][] = [
    ["bedrooms", "bedrooms"], ["bathrooms", "bathrooms"], ["areaM2", "areaM2"], ["parkingSpots", "parkingSpots"],
    ["maxGuests", "maxGuests"], ["minPeriodDays", "minPeriod"], ["maxPeriodDays", "maxPeriod"], ["monthlyPrice", "monthlyPrice"],
    ["airbnbMonthlyPrice", "airbnbMensal"], ["condoFee", "condoFee"], ["internetMbps", "internetMbps"],
  ];
  for (const [col, k] of NUM) for (const v of [0, -5, Number.NaN, Number.POSITIVE_INFINITY, null]) {
    const r = rascunhoComColunas({}, { ...TODAS, [col]: v });
    assert.equal(k in r, false, `${col}=${v} → ${k} não entra`);
  }
});

test("K17/K18 — espaço em branco conta como vazio: no draft_data é falta; na coluna não preenche", () => {
  for (const k of ["title", "propertyType", "description", "neighborhood", "city", "videoUrl"]) {
    const r = rascunhoComColunas({ [k]: "   \n\t" }, TODAS);
    assert.equal(r[k], ESPERADO[k], `${k}: só espaços no draft_data → vem da coluna`);
    assert.equal(rascunhoParcial({ ...Object.fromEntries(Object.keys(ESPERADO).map((x) => [x, "v"])), [k]: "   " }), true, `${k}: só espaços é parcial`);
  }
  const TEXTO: [keyof ColunasGravadas, string][] = [
    ["title", "title"], ["propertyType", "propertyType"], ["description", "description"], ["neighborhood", "neighborhood"],
    ["city", "city"], ["videoUrl", "videoUrl"], ["availableFrom", "availableFrom"], ["availableUntil", "availableUntil"],
  ];
  for (const [col, k] of TEXTO) {
    const r = rascunhoComColunas({}, { ...TODAS, [col]: "   " });
    assert.equal(k in r, false, `coluna ${col} só com espaços → ${k} não entra`);
  }
});

test("K24 — draft_data em forma de lista não é um rascunho parcial (nem vazia, nem com itens)", () => {
  assert.equal(rascunhoParcial([]), false);
  assert.equal(rascunhoParcial([{ title: "T" }]), false);
  assert.equal(rascunhoParcial("texto"), false);
  assert.equal(rascunhoParcial(42), false);
  assert.equal(rascunhoParcial(undefined), false);
});

test("K25–K27 — forma das fotos vindas das colunas: id col-N pela posição, name vazio, path nulo, demo falso; só URLs de texto não vazias", () => {
  const r = rascunhoComColunas({}, { ...TODAS, photos: ["https://x/a.jpg", "", null as unknown as string, 7 as unknown as string, "https://x/b.jpg"] });
  assert.deepEqual(r.photos, [
    { id: "col-0", url: "https://x/a.jpg", name: "", path: null, demo: false },
    { id: "col-1", url: "https://x/b.jpg", name: "", path: null, demo: false },
  ]);
  for (const vazias of [[], ["", ""], null]) {
    const s = rascunhoComColunas({}, { ...TODAS, photos: vazias as string[] | null });
    assert.equal("photos" in s, false, JSON.stringify(vazias));
  }
});
