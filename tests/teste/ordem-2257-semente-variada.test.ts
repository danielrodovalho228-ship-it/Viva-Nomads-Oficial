/*
  ORDEM-DUET-2257 — variedade na semente do ambiente de testes. Relato do Zeus (RELATORIO-Z-037): a busca de Uberlândia
  do ambiente de testes tinha 5 imóveis iguais (Centro, R$ 3.200, 1 quarto — os 4 "[semente]" de semear.mjs e o "Studio
  mobiliado — conta de teste (E2E)" de seed-test-data.mjs) e os ramos Garagem, Quartos 2+/3+ e "Até R$ 2.500" ficavam
  desactivados. A trava corre a ROTINA REAL: semear() → o porto real (portoSupabase, com um fetch falso que só responde)
  → personas.criarImovel; lê a linha que iria para `properties` e passa-a pelo filtro REAL da /buscar (passaNoPainel).
  Roda: node --test tests/teste/ordem-2257-semente-variada.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { ELENCO, IMOVEIS_DA_SEMENTE } from "../../scripts/teste/elenco.mjs";
import { semear, portoSupabase } from "../../scripts/teste/semear.mjs";
import { FILTROS_PAINEL_VAZIOS, passaNoPainel, tipoCanonico, type FiltrosPainel } from "../../src/lib/busca/painel-filtros.ts";
import { imoveisDoBairro, slugBairro } from "../../src/lib/bairros.ts";

type Linha = Record<string, unknown>;

/** Corre a semente inteira; os imóveis passam pelo porto REAL (fetch falso), o resto fica num banco em memória. */
async function semearECapturar(): Promise<Linha[]> {
  const linhas: Linha[] = [];
  const antes = globalThis.fetch;
  let k = 0;
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    const u = new URL(String(url instanceof Request ? url.url : url));
    const tabela = u.pathname.split("/").pop()!;
    if (tabela === "properties" && (init?.method ?? "GET") === "POST") {
      const corpo = JSON.parse(String(init?.body ?? "{}"));
      const id = `0000aa${String(k++).padStart(2, "0")}-0000-4000-8000-000000000000`;
      linhas.push({ ...corpo, id });
      return new Response(JSON.stringify({ id }), { status: 201, headers: { "content-type": "application/json" } });
    }
    return new Response(JSON.stringify({}), { status: 200, headers: { "content-type": "application/json" } });
  }) as typeof fetch;
  try {
    const real = await portoSupabase({ url: "http://semente.invalid", chaveServico: "servico", chaveAnon: "anon", senha: "x" });
    const perfis = new Map<string, Linha>();
    const titulos = new Map<string, string>();
    let n = 0;
    const porto = {
      listarContas: async () => [],
      criarConta: async (p: { email: string }) => `u-${p.email}`,
      atualizarConta: async () => undefined,
      gravarPerfil: async (id: string, m: Linha) => void perfis.set(id, { ...perfis.get(id), ...m }),
      lerPerfis: async (emails: string[]) => [...perfis.values()].filter((p) => emails.includes(String(p.email))),
      contarQaEntradas: async () => 0,
      temTotp: async () => true,
      inscreverTotp: async () => undefined,
      garantirCaixa: async () => undefined,
      acharImovel: async (t: string) => titulos.get(t) ?? null,
      criarImovel: async (dono: string, titulo: string, campos?: Linha) => {
        const id = await real.criarImovel(dono, titulo, campos);
        titulos.set(titulo, id);
        return id;
      },
      // ORDEM-DUET-2387: o documento do imóvel não interessa a esta prova (só os campos gravados do imóvel).
      garantirDocumentoAprovado: async () => false,
      acharContrato: async () => null,
      criarContrato: async () => `c${n++}`,
      renovarContrato: async () => true,
    };
    await semear({ porto, senha: "uma-senha-de-teste-com-16+", excecoes: [] });
  } finally {
    globalThis.fetch = antes;
  }
  return linhas;
}

/** A linha gravada como a /buscar a filtra. */
const filtravel = (l: Linha) =>
  ({ id: l.id, monthlyPrice: Number(l.monthly_price), bedrooms: Number(l.bedrooms), parkingSpots: Number(l.parking_spots ?? 0), propertyType: String(l.property_type), amenities: [] }) as unknown as Parameters<typeof passaNoPainel>[0];
const passa = (l: Linha, f: Partial<FiltrosPainel>) => passaNoPainel(filtravel(l), { ...FILTROS_PAINEL_VAZIOS, ...f });
const RAMOS: [string, Partial<FiltrosPainel>][] = [
  ["Garagem", { comodidades: ["garagem"] }],
  ["Quartos 2+", { minBedrooms: 2 }],
  ["Quartos 3+", { minBedrooms: 3 }],
  ["Até R$ 2.500", { maxPrice: 2500 }],
];

test("cada ramo (Garagem, 2+, 3+, Até R$ 2.500) tem pelo menos 1 imóvel da semente em Uberlândia — pelo filtro real", async () => {
  const linhas = (await semearECapturar()).filter((l) => l.city === "Uberlândia");
  assert.equal(linhas.length, IMOVEIS_DA_SEMENTE.length, "todo imóvel da semente vai pelo porto real e fica em Uberlândia");
  for (const [ramo, f] of RAMOS) assert.ok(linhas.some((l) => passa(l, f)), `${ramo}: nenhum imóvel da semente passa`);
});

test("um mesmo imóvel junta garagem, 2–3 quartos e preço diferente de R$ 3.200 (o anúncio que o Zeus pediu)", async () => {
  const linhas = await semearECapturar();
  const variado = linhas.filter((l) => passa(l, { comodidades: ["garagem"], minBedrooms: 2, maxPrice: 2500 }));
  assert.equal(variado.length, 1);
  const v = variado[0];
  assert.ok([2, 3].includes(Number(v.bedrooms)), "2 ou 3 quartos");
  assert.notEqual(Number(v.monthly_price), 3200, "preço diferente dos R$ 3.200");
  assert.ok(Number(v.parking_spots) >= 1, "pelo menos 1 vaga");
  assert.equal(v.status, "active", "publicado (aparece na busca)");
  assert.equal(v.city, "Uberlândia");
});

test("os 4 imóveis que já existiam seguem iguais (Centro, R$ 3.200, 1 quarto, sem vaga) — os 5 actuais podem ficar", async () => {
  const linhas = await semearECapturar();
  // ASSERÇÃO ALTERADA (preparação Z-064/Z-067): os 4 antigos são os Imóveis 1 a 4, pelo título; antes, "todos os que
  // não passam em Garagem", que agora apanhava também os Imóveis 6 e 7 do proprietario2 (com os campos de omissão).
  const antigos = linhas.filter((l) => /^\[semente\] Imóvel [1-4] /.test(String(l.title)));
  assert.equal(antigos.length, 4);
  assert.ok(antigos.every((l) => !passa(l, { comodidades: ["garagem"] })));
  for (const l of antigos) {
    assert.deepEqual([l.address, Number(l.monthly_price), Number(l.bedrooms)], ["Centro", 3200, 1], String(l.title));
    for (const [ramo, f] of RAMOS) assert.equal(passa(l, f), false, `${l.title} não devia passar em ${ramo}`);
  }
});

test("o dono do imóvel variado é a proprietario2 do elenco (ORDEM-DUET-2260), e o imóvel não ganha contrato (os contratos seguem 2)", () => {
  // ASSERÇÃO ALTERADA (preparação Z-064): o imóvel variado é o Imóvel 5, pelo título; antes, "o único com campos", e o
  // Imóvel 6 (negociável, Z-064) também tem campos (a negociação).
  const novos = IMOVEIS_DA_SEMENTE.filter((i) => i.titulo.startsWith("[semente] Imóvel 5 "));
  assert.equal(novos.length, 1);
  const dono = ELENCO.find((c) => c.email === novos[0].dono);
  assert.equal(dono?.marcas.role, "owner");
  // ORDEM-DUET-2260: o dono é a proprietario2 (a conta das jornadas do Zeus, ORDEM-Z-038), com is_teste.
  assert.equal(novos[0].dono, "proprietario2@vivanomads.com.br");
  assert.equal((dono?.marcas as { is_teste?: boolean } | undefined)?.is_teste, true);
  assert.equal(novos[0].contratoCom, undefined);
  // ASSERÇÃO ALTERADA (preparação Z-067): três contratos (mais a estadia assinada do Zeus no Imóvel 7); antes, 2.
  assert.equal(IMOVEIS_DA_SEMENTE.filter((i) => i.contratoCom).length, 3);
  assert.ok(novos[0].titulo.startsWith("[semente] "), "chave natural [semente] (idempotente)");
});

// Cura da Pista 3 (ORDEM-DUET-2269), reescrita a partir da descrição: sobreviviam os mutantes "sem bairro" e "sem tipo"
// (o Imóvel 5 voltava a ser um Studio de 3 quartos no Centro e o filtro Tipo ficava com uma só opção). Pelo filtro real
// da /buscar (passaNoPainel, tipo) e pelo filtro real de bairro (imoveisDoBairro, que lê o address como neighborhood),
// o imóvel variado tem um tipo e um bairro que só ele tem na semente.
test("o imóvel variado tem um tipo e um bairro próprios — pelo filtro real da busca (cura da Pista 3)", async () => {
  const linhas = await semearECapturar();
  const [v] = linhas.filter((l) => passa(l, { comodidades: ["garagem"], minBedrooms: 2, maxPrice: 2500 }));
  assert.ok(v, "o imóvel variado existe");
  const tipo = tipoCanonico(String(v.property_type));
  assert.deepEqual(linhas.filter((l) => passa(l, { tipo })).map((l) => l.id), [v.id], `o tipo ${tipo} é só dele`);
  const tipos = new Set(linhas.map((l) => tipoCanonico(String(l.property_type))));
  assert.ok(tipos.size >= 2, "o filtro Tipo tem pelo menos duas opções na semente");
  const comBairro = linhas.map((l) => ({ id: String(l.id), neighborhood: String(l.address ?? "") }));
  const slug = slugBairro(String(v.address));
  assert.notEqual(slug, "centro", "o bairro não é o Centro dos outros");
  assert.deepEqual(imoveisDoBairro(slug, comBairro, () => false).map((l) => l.id), [v.id], `o bairro ${slug} é só dele`);
});
