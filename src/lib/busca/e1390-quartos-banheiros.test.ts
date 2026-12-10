/*
  E1390 (busca à FF, decisão do Daniel 10/12): os filtros NOVOS da busca — Banheiros, Studio, "Número exato" e
  Acessibilidade — com a MESMA função da lista, do "Mostrar N" e do alerta (passaNoPainel). Nenhum filtro atual sai.
  Regra da casa: imóvel sem a informação não passa num filtro ligado; filtro desligado não tira ninguém.
  Roda: node --test src/lib/busca/e1390-quartos-banheiros.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FILTROS_PAINEL_VAZIOS,
  OPCOES_BANHEIROS,
  OPCOES_QUARTOS,
  contarFiltrosPainel,
  passaNoPainel,
  quartosBanheirosDaUrl,
  resumoFiltros,
} from "./painel-filtros.ts";
import { OPCOES_ACESSIBILIDADE, acessibilidadeDaUrl } from "./filtro-acessibilidade.ts";
import { imovelBateComBusca } from "./alerta-busca.ts";
import { normalizarBusca } from "./buscas-salvas.ts";

const base = { monthlyPrice: 2000, totalMes: 2000, bedrooms: 2, bathrooms: 1, tagHomeOffice: false, propertyType: "apartamento" };
const passa = (p: Partial<typeof base> & Record<string, unknown>, f: Partial<typeof FILTROS_PAINEL_VAZIOS>) =>
  passaNoPainel({ ...base, ...p } as Parameters<typeof passaNoPainel>[0], { ...FILTROS_PAINEL_VAZIOS, ...f });

test("Q1: Quartos vão de 1+ a 5+ e Banheiros de 1+ a 5+ (as barras da folha)", () => {
  assert.deepEqual(OPCOES_QUARTOS.map((o) => o.rotulo), ["1+", "2+", "3+", "4+", "5+"]);
  assert.deepEqual(OPCOES_BANHEIROS.map((o) => o.rotulo), ["1+", "2+", "3+", "4+", "5+"]);
});

test("Q2: banheiros — a partir de N; sem escolha não tira ninguém", () => {
  assert.equal(passa({ bathrooms: 1 }, { minBathrooms: 2 }), false);
  assert.equal(passa({ bathrooms: 2 }, { minBathrooms: 2 }), true);
  assert.equal(passa({ bathrooms: 3 }, { minBathrooms: 2 }), true);
  assert.equal(passa({ bathrooms: 0 }, {}), true);
});

test("Q3: Número exato — quartos e banheiros iguais ao escolhido, nem mais nem menos", () => {
  assert.equal(passa({ bedrooms: 3 }, { minBedrooms: 2 }), true);
  assert.equal(passa({ bedrooms: 3 }, { minBedrooms: 2, numeroExato: true }), false);
  assert.equal(passa({ bedrooms: 2 }, { minBedrooms: 2, numeroExato: true }), true);
  assert.equal(passa({ bathrooms: 2 }, { minBathrooms: 1, numeroExato: true }), false);
  assert.equal(passa({ bathrooms: 1 }, { minBathrooms: 1, numeroExato: true }), true);
  // "Número exato" sozinho não filtra nada (nem conta como filtro ligado).
  assert.equal(passa({ bedrooms: 4 }, { numeroExato: true }), true);
  assert.equal(contarFiltrosPainel({ ...FILTROS_PAINEL_VAZIOS, numeroExato: true }), 0);
});

test("Q4: Studio — sem quarto separado (0 quartos) ou do tipo Studio / kitnet; e só ele", () => {
  assert.equal(passa({ bedrooms: 0 }, { studioOnly: true }), true);
  assert.equal(passa({ bedrooms: 1, propertyType: "studio" }, { studioOnly: true }), true);
  assert.equal(passa({ bedrooms: 1, propertyType: "apartamento" }, { studioOnly: true }), false);
});

test("Q5: Acessibilidade — precisa ter TODOS os itens marcados; sem a informação não passa", () => {
  const chaves = OPCOES_ACESSIBILIDADE.map((o) => o.chave);
  assert.ok(chaves.includes("entradaSemDegrauOuRampa") && chaves.includes("banheiroAdaptado"));
  assert.equal(passa({ acessibilidade: ["elevadorOuTerreo"] }, { acessibilidade: ["elevadorOuTerreo"] }), true);
  assert.equal(passa({ acessibilidade: ["elevadorOuTerreo"] }, { acessibilidade: ["elevadorOuTerreo", "portas80cm"] }), false);
  assert.equal(passa({}, { acessibilidade: ["elevadorOuTerreo"] }), false);
  assert.equal(passa({}, { acessibilidade: [] }), true);
});

test("Q6: contagem e resumo contam os filtros novos", () => {
  const f = { ...FILTROS_PAINEL_VAZIOS, minBathrooms: 2, studioOnly: true, acessibilidade: ["portas80cm", "elevadorOuTerreo"] as const };
  assert.equal(contarFiltrosPainel({ ...f, acessibilidade: [...f.acessibilidade] }), 4);
  const r = resumoFiltros({ ...f, acessibilidade: [...f.acessibilidade] });
  assert.match(r, /Studio/);
  assert.match(r, /2\+ banheiros/);
  assert.match(r, /Portas largas/);
});

test("Q7: a URL — ?quartos=1..5, ?studio=1, ?banheiros=1..5, ?exato=1, ?acess=a,b; lixo é ignorado", () => {
  const sp = new URLSearchParams("quartos=5&banheiros=3&exato=1");
  assert.deepEqual(quartosBanheirosDaUrl(sp), { minBedrooms: 5, studioOnly: false, minBathrooms: 3, numeroExato: true });
  assert.deepEqual(quartosBanheirosDaUrl(new URLSearchParams("quartos=9&banheiros=0&studio=1")), { minBedrooms: 0, studioOnly: true, minBathrooms: 0, numeroExato: false });
  // Na ordem da folha, sem a chave inventada.
  assert.deepEqual(acessibilidadeDaUrl("portas80cm,inventado,elevadorOuTerreo"), ["elevadorOuTerreo", "portas80cm"]);
  assert.deepEqual(acessibilidadeDaUrl(null), []);
});

test("Q8: o alerta da busca salva usa a MESMA regra (banheiros e acessibilidade)", () => {
  const p = { ...base, id: "x", city: "Uberlândia", neighborhood: "Centro", bathrooms: 1 } as unknown as Parameters<typeof imovelBateComBusca>[1];
  assert.equal(imovelBateComBusca("banheiros=2", p), false);
  assert.equal(imovelBateComBusca("banheiros=1", p), true);
  assert.equal(imovelBateComBusca("acess=portas80cm", p), false);
  assert.equal(imovelBateComBusca("quartos=5", p), false);
});

test("Q9: a busca salva guarda os parâmetros novos (mesma busca = mesmo texto)", () => {
  assert.equal(normalizarBusca("?banheiros=2&studio=1&exato=1&acess=portas80cm"), normalizarBusca("?acess=portas80cm&exato=1&studio=1&banheiros=2"));
  assert.match(normalizarBusca("?banheiros=2&acess=portas80cm&exato=1&studio=1"), /banheiros=2/);
  assert.match(normalizarBusca("?acess=portas80cm"), /acess=portas80cm/);
  assert.match(normalizarBusca("?studio=1"), /studio=1/);
  assert.match(normalizarBusca("?quartos=2&exato=1"), /exato=1/);
});

// Pista 3 (ORDEM-DUET-2302): o filtro só vale se a acessibilidade CHEGA ao imóvel. Na lista (listProperties) já chegava,
// mas sem trava (o mutante que a tira passava); e no imóvel avulso (getProperty) não chegava — é por ele que o alerta da
// busca salva (avisarBuscasDoImovel) e o resumo semanal leem o anúncio, então "?acess=" nunca avisava ninguém.
test("Q10: a acessibilidade do proprietário chega à lista E ao imóvel avulso (o alerta lê por aí)", async () => {
  const { readFileSync } = await import("node:fs");
  const fonte = readFileSync(new URL("../data/properties.ts", import.meta.url), "utf8");
  const corpo = (nome: string) => {
    const i = fonte.indexOf(`function ${nome}(`);
    assert.ok(i >= 0, nome);
    return fonte.slice(i, fonte.indexOf("\n}\n", i));
  };
  assert.match(corpo("listProperties"), /await attachAcessibilidade\(supabase, mapped\);/);
  assert.match(corpo("getPropertySemCache"), /await attachAcessibilidade\(supabase, \[base\]\);/);
});
