/*
  E1434 (mockup aprovado pelo Daniel em 11/12/2026: e1434-o-que-ha-perto-categorias.html) — o "O que há perto" cobre a
  vida do bairro. Antes: 5 categorias (Saúde, Educação, Trabalho, Mercado, Transporte). Agora, na ordem do mockup:
  Saúde, Educação, Mercado, Comer e beber, Corpo e bem-estar, Trabalho e serviços, Transporte, Lazer. Raio de 2 km.
  Roda: node --test src/lib/proximidades/e1434-categorias.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { ORDEM_CATEGORIAS, ROTULO_CATEGORIA, TIPOS_LUGAR, consultaOverpass, escolherProximidades, categoriaDoTipo, RAIO_METROS } from "./osm.ts";
import { readFileSync } from "node:fs";
import { CATEGORIAS_MAPBOX, lugaresDoMapbox, raioDoTipo, urlCategoriaMapbox } from "./mapbox.ts";
import { ORDEM_CATEGORIAS_PAGINA, proximidadesVisiveis, tipoServico, categoriasPresentes } from "../anuncio/proximidades.ts";

const ORIGEM = { lat: -18.9, lng: -48.25 };
/** Um ponto `m` metros ao norte da origem. */
const norte = (m: number) => ({ lat: ORIGEM.lat + m / 111_195, lon: ORIGEM.lng });

test("as categorias do mockup, na ordem do mockup, com os rótulos do mockup", () => {
  assert.deepEqual([...ORDEM_CATEGORIAS], ["saude", "educacao", "mercado", "comer_beber", "bem_estar", "trabalho", "transporte", "lazer"]);
  assert.deepEqual(ORDEM_CATEGORIAS.map((c) => ROTULO_CATEGORIA[c]), ["Saúde", "Educação", "Mercado", "Comer e beber", "Corpo e bem-estar", "Trabalho e serviços", "Transporte", "Lazer"]);
  assert.deepEqual([...ORDEM_CATEGORIAS_PAGINA], [...ORDEM_CATEGORIAS], "a página pública usa a mesma ordem (fonte única)");
  assert.equal(RAIO_METROS, 2000, "raio de 2 km");
});

test("cada lugar do mockup cai na sua categoria (Overpass)", () => {
  const casos: [Record<string, string>, string, string][] = [
    [{ amenity: "hospital", name: "HC-UFU" }, "hospital", "saude"],
    [{ amenity: "pharmacy", name: "Farmácia São Paulo" }, "farmacia", "saude"],
    [{ amenity: "university", name: "UFU, Campus Umuarama" }, "universidade", "educacao"],
    [{ shop: "supermarket", name: "Supermercado D'Ville" }, "mercado", "mercado"],
    [{ shop: "bakery", name: "Padaria Pão Dourado" }, "padaria", "mercado"],
    [{ amenity: "restaurant", name: "Restaurante Sabor Mineiro" }, "restaurante", "comer_beber"],
    [{ amenity: "cafe", name: "Café Aroma" }, "cafe", "comer_beber"],
    [{ leisure: "fitness_centre", name: "Academia Corpo Livre" }, "academia", "bem_estar"],
    [{ shop: "hairdresser", name: "Salão Bella Praça" }, "salao", "bem_estar"],
    [{ shop: "beauty", name: "Estética Bela" }, "salao", "bem_estar"],
    [{ amenity: "coworking_space", name: "Coworking Espaço Udi" }, "coworking", "trabalho"],
    [{ amenity: "bank", name: "Banco do Brasil" }, "banco", "trabalho"],
    [{ amenity: "bus_station", name: "Terminal Central" }, "terminal", "transporte"],
    [{ leisure: "park", name: "Parque do Sabiá" }, "parque", "lazer"],
    [{ amenity: "cinema", name: "Cine Udi" }, "cinema", "lazer"],
  ];
  for (const [tags, tipo, categoria] of casos) {
    const [l] = escolherProximidades({ elements: [{ ...norte(400), tags }] }, ORIGEM);
    assert.ok(l, JSON.stringify(tags));
    assert.equal(l.tipo, tipo, JSON.stringify(tags));
    assert.equal(l.categoria, categoria, JSON.stringify(tags));
  }
});

test("a academia sai da Saúde e vai para Corpo e bem-estar; o que já estava gravado como Saúde segue o tipo", () => {
  assert.equal(categoriaDoTipo("academia"), "bem_estar");
  const itens = proximidadesVisiveis([{ category: "saude", name: "Academia Antiga", tipo: "academia", origem: "osm", distanciaM: 800 }]);
  assert.equal(itens[0].categoria, "bem_estar");
  // Manual sem tipo: fica na categoria que o dono escolheu; categoria desconhecida não aparece.
  assert.equal(proximidadesVisiveis([{ category: "lazer", name: "Praça", origem: "manual", distanciaM: 300 }])[0].categoria, "lazer");
  assert.equal(proximidadesVisiveis([{ category: "inexistente" as never, name: "X", origem: "manual", distanciaM: 300 }]).length, 0);
});

test("a busca do Overpass pede os tipos novos; terminal no raio todo; os tipos densos até 1,5 km; até 600 elementos", () => {
  const q = consultaOverpass(ORIGEM.lat, ORIGEM.lng);
  for (const f of ['["shop"="bakery"]', '["amenity"="restaurant"]', '["amenity"="cafe"]', '["shop"="hairdresser"]', '["shop"="beauty"]', '["amenity"="bank"]', '["amenity"="bus_station"]', '["leisure"="park"]', '["amenity"="cinema"]']) {
    assert.ok(q.includes(f), f);
  }
  assert.ok(q.includes(`node["amenity"="bus_station"](around:2000,`), "terminal: 2 km");
  assert.ok(q.includes(`node["highway"="bus_stop"](around:600,`), "parada: 600 m, como antes");
  for (const f of ['["amenity"="restaurant"]', '["amenity"="cafe"]', '["shop"="hairdresser"]', '["shop"="bakery"]']) assert.ok(q.includes(`node${f}(around:1500,`), `${f}: 1,5 km`);
  assert.match(q, /out center 600;$/);
  // O lugar denso além de 1,5 km não entra (a consulta e a escolha usam o mesmo raio).
  assert.equal(escolherProximidades({ elements: [{ ...norte(1700), tags: { amenity: "restaurant", name: "Longe" } }] }, ORIGEM).length, 0);
  assert.equal(escolherProximidades({ elements: [{ ...norte(1700), tags: { amenity: "bus_station", name: "Terminal" } }] }, ORIGEM).length, 1);
});

test("até 3 por categoria, na ordem do mockup", () => {
  const elements = [
    { ...norte(300), tags: { leisure: "park", name: "Parque" } },
    { ...norte(100), tags: { amenity: "restaurant", name: "R1" } },
    { ...norte(200), tags: { amenity: "restaurant", name: "R2" } },
    { ...norte(300), tags: { amenity: "cafe", name: "C1" } },
    { ...norte(400), tags: { amenity: "cafe", name: "C2" } },
    { ...norte(500), tags: { amenity: "hospital", name: "H" } },
  ];
  const l = escolherProximidades({ elements }, ORIGEM);
  assert.deepEqual(l.map((x) => x.nome), ["H", "R1", "R2", "C1", "Parque"]);
});

test("o Mapbox do editor conhece todos os tipos (menos empresa, que vem das âncoras)", () => {
  const tipos = TIPOS_LUGAR.map((t) => t.tipo).filter((t) => t !== "empresa");
  assert.deepEqual(Object.keys(CATEGORIAS_MAPBOX).sort(), [...tipos].sort());
  for (const t of tipos) assert.ok(CATEGORIAS_MAPBOX[t as keyof typeof CATEGORIAS_MAPBOX].length > 0, t);
});

// Pista 3 (#4591, M2): os ids de categoria do Mapbox dos tipos novos, um a um (trocar um id deixaria a categoria vazia).
test("M2: os ids do Mapbox dos tipos novos do E1434, exatamente", () => {
  const novos = Object.fromEntries((["padaria", "restaurante", "cafe", "salao", "banco", "terminal", "parque", "cinema", "academia"] as const).map((t) => [t, [...CATEGORIAS_MAPBOX[t]]]));
  assert.deepEqual(novos, {
    padaria: ["bakery"],
    restaurante: ["restaurant"],
    cafe: ["cafe"],
    salao: ["hair_salon", "beauty_salon"],
    banco: ["bank"],
    terminal: ["bus_station"],
    parque: ["park"],
    cinema: ["cinema"],
    academia: ["fitness_center", "gym"],
  });
  // A URL leva o id tal e qual, por tipo.
  assert.match(urlCategoriaMapbox(CATEGORIAS_MAPBOX.salao[1], { lat: ORIGEM.lat, lng: ORIGEM.lng }, "tk"), /\/category\/beauty_salon\?/);
});

// Pista 3 (#4591, M1): o raio de 1,5 km dos tipos densos também no caminho do Mapbox (busca e escolha).
test("M1: no Mapbox, os tipos densos buscam e ficam até 1,5 km; os outros até 2 km; a parada até 600 m", () => {
  assert.equal(raioDoTipo("restaurante"), 1500);
  assert.equal(raioDoTipo("cafe"), 1500);
  assert.equal(raioDoTipo("salao"), 1500);
  assert.equal(raioDoTipo("padaria"), 1500);
  assert.equal(raioDoTipo("hospital"), RAIO_METROS);
  assert.equal(raioDoTipo("terminal"), RAIO_METROS);
  assert.equal(raioDoTipo("onibus"), 600);
  // A caixa da busca do restaurante tem 1,5 km de raio (meia altura em graus de latitude).
  const bbox = (u: string) => new URL(u).searchParams.get("bbox")!.split(",").map(Number);
  const [, sul, , norteLat] = bbox(urlCategoriaMapbox("restaurant", { lat: ORIGEM.lat, lng: ORIGEM.lng }, "tk", raioDoTipo("restaurante")));
  assert.ok(Math.abs((norteLat - sul) / 2 - 1500 / 111_320) < 2e-6, "caixa de 1,5 km");
  // A escolha das respostas do Mapbox: restaurante a 1,8 km fica de fora, a 1,2 km entra; hospital a 1,8 km entra.
  const feat = (nome: string, m: number) => ({ type: "Feature", geometry: { coordinates: [ORIGEM.lng, ORIGEM.lat + m / 111_195] }, properties: { name: nome } });
  const lugares = lugaresDoMapbox(
    [
      { tipo: "restaurante", json: { features: [feat("Restaurante Longe", 1800), feat("Restaurante Perto", 1200)] } },
      { tipo: "hospital", json: { features: [feat("Hospital Longe", 1800)] } },
    ],
    ORIGEM,
  );
  assert.deepEqual(lugares.map((l) => l.nome).sort(), ["Hospital Longe", "Restaurante Perto"]);
  // E o servidor busca cada tipo com o raio dele (não o de 2 km de todos).
  const servidor = readFileSync(new URL("./mapbox-servidor.ts", import.meta.url), "utf8");
  assert.match(servidor, /urlCategoriaMapbox\(categoria, ponto, token, raioDoTipo\(tipo\)\)/);
});

test("os chips de serviço não confundem: terminal não é 'ponto de ônibus', padaria não é 'mercado'", () => {
  assert.equal(tipoServico({ categoria: "transporte", tipo: "terminal", nome: "Terminal Central" }), null);
  assert.equal(tipoServico({ categoria: "mercado", tipo: "padaria", nome: "Padaria" }), null);
  assert.equal(tipoServico({ categoria: "transporte", tipo: "onibus", nome: "Parada" }), "onibus");
  assert.equal(tipoServico({ categoria: "mercado", tipo: "mercado", nome: "Super" }), "mercado");
  assert.equal(tipoServico({ categoria: "transporte", tipo: null, nome: "Ponto manual" }), "onibus", "manual sem tipo segue a categoria");
});

test("a página: os filtros são 'Tudo' + as categorias que têm lugar, na ordem", () => {
  const itens = proximidadesVisiveis([
    { category: "transporte", name: "Terminal", tipo: "terminal", origem: "osm", distanciaM: 1800 },
    { category: "saude", name: "HC", tipo: "hospital", origem: "osm", distanciaM: 1000 },
    { category: "comer_beber", name: "Sabor", tipo: "restaurante", origem: "osm", distanciaM: 700 },
  ]);
  assert.deepEqual(categoriasPresentes(itens), ["saude", "comer_beber", "transporte"]);
  // Fora de ordem na entrada, na ordem fixa na saída.
  const I = (categoria: string) => ({ categoria, tipo: null, nome: categoria, texto: "a 100 m", distanciaM: 100 }) as never;
  assert.deepEqual(categoriasPresentes([I("lazer"), I("saude"), I("lazer"), I("mercado")]), ["saude", "mercado", "lazer"]);
});
