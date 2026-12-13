/*
  E1434 (mockup aprovado pelo Daniel em 11/12/2026: e1434-o-que-ha-perto-categorias.html) — a apresentação do
  "O que há perto" no cadastro (Telas 1 e 2) e na página do imóvel (Tela 3).
  Renderiza o componente REAL ProximidadesAutomaticas (dublês só nos vizinhos, e1434-harness/: o cartão mostra nome e distância).
  Roda: node --test src/components/anuncio/e1434-perto-categorias.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

register("./e1434-harness/loader.mjs", import.meta.url);
const { renderToStaticMarkup } = await import("react-dom/server");
const { createElement } = await import("react");
const { ProximidadesAutomaticas } = await import("./blocos-cadastro.tsx");
// A lista dos lugares adicionados pelo dono é dublê dentro do bloco (harness do E145): aqui, o componente REAL.
const { ManualProximities } = await import("../property/manual-proximities.tsx");

const L = (tipo: string, categoria: string, nome: string, distanciaM: number) => ({ tipo, categoria, nome, distanciaM });
// Os lugares das Telas 1 e 2 do mockup (Lazer sem nada achado).
const ITENS = [
  L("hospital", "saude", "HC-UFU", 1000),
  L("farmacia", "saude", "Farmácia São Paulo", 600),
  L("universidade", "educacao", "UFU, Campus Umuarama", 1400),
  L("mercado", "mercado", "Supermercado D'Ville", 900),
  L("padaria", "mercado", "Padaria Pão Dourado", 450),
  L("restaurante", "comer_beber", "Restaurante Sabor Mineiro", 700),
  L("cafe", "comer_beber", "Café Aroma", 1100),
  L("academia", "bem_estar", "Academia Corpo Livre", 800),
  L("salao", "bem_estar", "Salão Bella Praça", 500),
  L("salao", "bem_estar", "Barbearia do Zé", 1300),
  L("coworking", "trabalho", "Coworking Espaço Udi", 1600),
  L("banco", "trabalho", "Banco do Brasil", 1200),
  L("terminal", "transporte", "Terminal Central", 1800),
];
const BASE = { carregando: false, buscou: true, fonte: "osm", onAlternar() {}, manuais: [], onManuais() {}, medir: async () => null, reportar: null, onTentarDeNovo() {} };
const render = (o: Record<string, unknown> = {}) =>
  renderToStaticMarkup(createElement(ProximidadesAutomaticas, { ...BASE, itens: ITENS, desmarcados: [], alvo: { cep: "38402-288", rua: "Av. Comendador Alexandrino Garcia, 3441" }, ...o } as never));
const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

test("Telas 1 e 2: as 8 categorias, na ordem do mockup, com os rótulos do mockup", () => {
  const html = render();
  const cats = [...html.matchAll(/<section aria-label="[^"]+" data-testid="proximidades-cat-([a-z_]+)"/g)].map((m) => m[1]);
  assert.deepEqual(cats, ["saude", "educacao", "mercado", "comer_beber", "bem_estar", "trabalho", "transporte", "lazer"]);
  const t = texto(html);
  let i = 0;
  for (const r of ["Saúde", "Educação", "Mercado", "Comer e beber", "Corpo e bem-estar", "Trabalho e serviços", "Transporte", "Lazer"]) {
    const j = t.indexOf(r, i);
    assert.ok(j >= i, `${r} na ordem`);
    i = j;
  }
});

test("Tela 1: o título e a frase de abertura do mockup", () => {
  const t = texto(render());
  assert.ok(t.includes("O que há perto"), "título do mockup");
  assert.ok(t.includes("Achamos pelo endereço, num raio de 2 km. Desligue o que não quiser mostrar no anúncio."));
});

test("cada lugar: o nome, a distância e o interruptor; desligado diz que não aparece", () => {
  const html = render({ desmarcados: ["salao|Barbearia do Zé"] });
  const t = texto(html);
  for (const [nome, dist] of [["HC-UFU", "a 1 km"], ["Farmácia São Paulo", "a 600 m"], ["Padaria Pão Dourado", "a 500 m"], ["Café Aroma", "a 1,1 km"], ["Terminal Central", "a 1,8 km"]]) {
    assert.ok(t.includes(nome), nome);
    assert.ok(t.includes(dist), `${nome}: ${dist}`);
  }
  assert.match(t, /Barbearia do Zé a 1,3 km · desligado, não aparece/);
  assert.equal((html.match(/data-mostrar="0"/g) ?? []).length, 1);
});

test("Tela 2: categoria sem lugar diz 'Nada achado nesta categoria.' com 'Adicionar um lugar' ali mesmo", () => {
  const html = render();
  const lazer = html.slice(html.indexOf('data-testid="proximidades-cat-lazer"'));
  const bloco = lazer.slice(0, lazer.indexOf("</section>"));
  assert.ok(texto(bloco).includes("Nada achado nesta categoria."));
  assert.match(bloco, /data-testid="proximidades-adicionar-na-categoria"/);
  assert.ok(texto(bloco).includes("Adicionar um lugar"));
});

test("a lista achada antes do E1434 (em cache por 30 dias) põe a academia em Corpo e bem-estar, não em Saúde", () => {
  const html = render({ itens: [L("academia", "saude", "Academia Antiga", 800), L("farmacia", "saude", "Farmácia", 300)] });
  const sec = (c: string) => html.match(new RegExp(`data-testid="proximidades-cat-${c}" data-qtd="(\\d+)"`))?.[1];
  assert.equal(sec("saude"), "1");
  assert.equal(sec("bem_estar"), "1");
});

test("Tela 2: no fim, '+ Adicionar um lugar' e a frase de quem conhece um lugar que faltou", () => {
  const t = texto(render());
  assert.ok(t.includes("Adicionar um lugar"));
  assert.ok(t.includes("Faltou algum lugar que você conhece?"));
  assert.ok(t.includes("Ele entra marcado como indicado por você."));
});

test("Tela 3 (página do imóvel): a nota, os filtros por categoria e a frase das distâncias", () => {
  const src = readFileSync(new URL("../property/location-nearby.tsx", import.meta.url), "utf8");
  assert.match(src, /data-testid="perto-nota"/);
  // Asserção alterada (defeito do Gerente, prova ao vivo de 14/12): o raio da nota sai dos lugares mostrados — "a até
  // 2 km" (o texto do E1434) quando cabem nos 2 km, o raio real quando não. Antes: src.includes("Quem fica de 30 a 180
  // dias vive o bairro. Estas são as referências a até 2 km do imóvel.").
  assert.ok(src.includes("Quem fica de 30 a 180 dias vive o bairro. {fraseDoRaio(proximities)}"));
  assert.match(src, /data-testid="perto-filtros"/);
  assert.match(src, /"Tudo"/);
  assert.match(src, /categoriasPresentes\(/);
  assert.ok(src.includes("Distâncias medidas a partir do endereço do imóvel, conferidas pelo proprietário."));
  assert.match(src, /ROTULO_CATEGORIA\[/, "o rótulo da categoria vem da fonte única");
});

// Pista 3 (#4591, MP1): a marca "· indicado por você" aparece em cada lugar que o dono adicionou e só nele.
test("MP1: '· indicado por você' só nos lugares adicionados pelo dono, um por lugar; nunca nos achados", () => {
  const manuais = [
    { category: "comer_beber", name: "Pastelaria da Dona Ana", origem: "manual", distanciaM: 300, endereco: "Rua Tapajós, 100" },
    { category: "lazer", name: "Parque do Sabiá", origem: "manual", distanciaM: 1700, endereco: "Rua Haia, 10" },
  ];
  const lista = renderToStaticMarkup(createElement(ManualProximities, { value: manuais, onChange() {}, medir: async () => null } as never));
  assert.equal((lista.match(/data-testid="proximidade-indicado"/g) ?? []).length, 2);
  assert.equal((lista.match(/data-testid="proximidade-manual-item"/g) ?? []).length, 2);
  const tl = texto(lista);
  assert.match(tl, /Pastelaria da Dona Ana · a 300 m · indicado por você/);
  assert.match(tl, /Parque do Sabiá · a 1,7 km · indicado por você/);
  // Lista vazia: nenhuma marca.
  assert.equal((renderToStaticMarkup(createElement(ManualProximities, { value: [], onChange() {}, medir: async () => null } as never)).match(/indicado por você/g) ?? []).length, 0);
  // Os achados pelo endereço nunca levam a marca.
  const html = render({ manuais });
  const t = texto(html);
  for (const it of ITENS) {
    const i = t.indexOf(it.nome);
    assert.ok(i >= 0, it.nome);
    assert.ok(!t.slice(i, i + it.nome.length + 40).includes("indicado por você"), `${it.nome} não é indicado pelo dono`);
  }
  assert.equal((html.match(/data-testid="proximidade-indicado"/g) ?? []).length, 0, "nenhum achado com a marca");
});
