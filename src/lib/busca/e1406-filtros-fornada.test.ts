/*
  ORDEM-DUET-2404 (E1406 a E1413 + M8) — as regras puras da fornada dos filtros, achados da varredura da Pista 3
  (ordem 2358, produção, sem sessão, 390 e 1280, os 15 exemplos de Uberlândia). Trava nascida vermelha.
   • E1406: preço mínimo e máximo juntos sobrevivem ao URL e voltam dele;
   • E1407: um só valor de preço mostrado — o orçamento da folha Buscar tem as MESMAS opções da folha Filtros (com o 5.000+);
   • E1410: a cidade casa com ou sem acento e em qualquer caixa;
   • E1411: o estado vazio só fala da data quando há data, e só fala de filtros quando há filtros;
   • E1413: "Menor preço" ordena pelo MESMO número que o cartão mostra (o total do cartão);
   • M8: o nome da cidade nos títulos vem da lista oficial (CITIES; fora dela, o nome oficial do IBGE).
  Roda: node --test src/lib/busca/e1406-filtros-fornada.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { FILTROS_PAINEL_VAZIOS, OPCOES_ORCAMENTO, orcamentoDoValor, precoDaUrl, rotuloPrecoEscolhido, valorDoOrcamento, precoDeOrdem, SEGMENTOS_PRECO } from "./painel-filtros.ts";
import { localCasaImovel, nomeDoLocalNoTitulo } from "./cidades-da-busca.ts";
import { situacaoBuscaVazia } from "../busca-vazia.ts";
import { totalDoCartao } from "../cartao-modelo.ts";

const sp = (q: string) => new URLSearchParams(q);

test("E1406: mínimo e máximo juntos sobrevivem à leitura do URL", () => {
  assert.deepEqual(precoDaUrl(sp("precomin=2500&preco=3500")), { minPrice: 2500, maxPrice: 3500 });
  assert.deepEqual(precoDaUrl(sp("preco=3500&precomin=2500")), { minPrice: 2500, maxPrice: 3500 }, "a ordem no URL não importa");
  assert.deepEqual(precoDaUrl(sp("orcamento=5000&precomin=3500")), { minPrice: 3500, maxPrice: 5000 }, "o orçamento do herói vale como teto");
  assert.deepEqual(precoDaUrl(sp("precomin=5000")), { minPrice: 5000, maxPrice: 0 });
  assert.deepEqual(precoDaUrl(sp("preco=2500")), { minPrice: 0, maxPrice: 2500 });
  assert.deepEqual(precoDaUrl(sp("")), { minPrice: 0, maxPrice: 0 });
});

test("E1406: valores fora da faixa ou contraditórios não entram", () => {
  assert.deepEqual(precoDaUrl(sp("preco=100&precomin=99999")), { minPrice: 0, maxPrice: 0 }, "fora de 300..50000");
  assert.deepEqual(precoDaUrl(sp("precomin=5000&preco=2500")), { minPrice: 0, maxPrice: 2500 }, "mínimo acima do teto: fica o teto (a leitura de antes)");
  assert.deepEqual(precoDaUrl(sp("precomin=3500&preco=3500")), { minPrice: 3500, maxPrice: 3500 }, "igual vale");
});

test("E1406/E1407: o rótulo do preço diz o intervalo quando há os dois", () => {
  assert.equal(rotuloPrecoEscolhido({ minPrice: 2500, maxPrice: 3500 }), "R$ 2.500 a R$ 3.500");
  assert.equal(rotuloPrecoEscolhido({ minPrice: 5000, maxPrice: 0 }), "R$ 5.000+");
  assert.equal(rotuloPrecoEscolhido({ minPrice: 0, maxPrice: 3500 }), "Até R$ 3.500");
  assert.equal(rotuloPrecoEscolhido({ minPrice: 0, maxPrice: 0 }), null);
});

test("E1407: o orçamento da folha Buscar tem as mesmas opções da barra do Preço da folha Filtros", () => {
  assert.equal(OPCOES_ORCAMENTO.length, SEGMENTOS_PRECO.length);
  assert.deepEqual(
    OPCOES_ORCAMENTO.map((o) => [o.maxPrice, o.minPrice]),
    SEGMENTOS_PRECO.map((s) => [s.max ?? 0, s.min ?? 0]),
  );
  assert.deepEqual(OPCOES_ORCAMENTO.map((o) => o.rotulo), ["Até R$ 2.500", "Até R$ 3.500", "Até R$ 5.000", "R$ 5.000+"]);
});

test("E1407: o valor escolhido numa folha é o valor mostrado na outra (ida e volta pelo mesmo estado)", () => {
  for (const o of OPCOES_ORCAMENTO) {
    const f = { ...FILTROS_PAINEL_VAZIOS, ...orcamentoDoValor(o.valor) };
    assert.equal(valorDoOrcamento(f), o.valor, o.rotulo);
    assert.equal(rotuloPrecoEscolhido(f), o.rotulo, "o rótulo do resumo é o da opção");
  }
  // O 5.000+ escolhido na folha Filtros aparece na folha Buscar (antes: "Qualquer orçamento").
  assert.equal(valorDoOrcamento({ ...FILTROS_PAINEL_VAZIOS, minPrice: 5000 }), "min-5000");
  // Escolher um teto na folha Buscar apaga o mínimo (antes: ficava o 5.000+ escondido e a lista zerava).
  assert.deepEqual(orcamentoDoValor("max-2500"), { maxPrice: 2500, minPrice: 0 });
  assert.deepEqual(orcamentoDoValor(""), { maxPrice: 0, minPrice: 0 }, "Qualquer orçamento apaga os dois");
  // Um intervalo vindo do URL (E1406) aparece como ele é, sem fingir uma opção.
  assert.equal(valorDoOrcamento({ ...FILTROS_PAINEL_VAZIOS, minPrice: 2500, maxPrice: 3500 }), "faixa-2500-3500");
  assert.deepEqual(orcamentoDoValor("faixa-2500-3500"), { maxPrice: 3500, minPrice: 2500 });
});

test("E1410: a cidade casa com ou sem acento e em qualquer caixa", () => {
  const im = { neighborhood: "Santa Mônica", city: "Uberlândia" };
  for (const t of ["Uberlândia", "uberlandia", "UBERLANDIA", "UBERLÂNDIA", "  uberlândia ", "Santa Monica", "santa mônica uberlandia"]) {
    assert.equal(localCasaImovel(t, im), true, t);
  }
  assert.equal(localCasaImovel("", im), true, "sem local, tudo casa");
  assert.equal(localCasaImovel("Goiânia", im), false);
  assert.equal(localCasaImovel("sao paulo", im), false);
});

const MUN = { MG: ["Uberlândia", "Uberaba"], SP: ["São Paulo", "Santos"] };

test("M8: o nome da cidade nos títulos vem da lista oficial", () => {
  for (const t of ["uberlandia", "UBERLANDIA", "Uberlândia", "uberlândia, mg"]) assert.equal(nomeDoLocalNoTitulo(t, MUN), "Uberlândia", t);
  assert.equal(nomeDoLocalNoTitulo("sao paulo", MUN), "São Paulo", "fora de CITIES: o nome oficial do IBGE");
  assert.equal(nomeDoLocalNoTitulo("SANTOS", MUN), "Santos");
  assert.equal(nomeDoLocalNoTitulo("  ", MUN), "");
  assert.equal(nomeDoLocalNoTitulo("Santa Mônica", MUN), "Santa Mônica", "um bairro não é cidade: fica como foi escrito");
});

const doLocal = [{ availableFrom: "2027-02-01" }, { availableFrom: null }];

test("E1411: sem data escolhida, a mensagem não fala de data", () => {
  const s = situacaoBuscaVazia({ local: "Uberlândia", imoveisNoLocal: doLocal, hoje: "2026-12-11", temData: false, temFiltros: true });
  assert.equal(s.tipo, "sem_disponibilidade");
  if (s.tipo !== "sem_disponibilidade") return;
  assert.doesNotMatch(`${s.titulo} ${s.detalhe}`, /data|disponível a partir/i);
  assert.equal(s.titulo, "Há 2 imóveis em Uberlândia, mas nenhum com esses filtros.");
  assert.equal(s.detalhe, "Tire algum filtro para ver.");
});

test("E1411: com data e sem filtros, só fala da data", () => {
  const s = situacaoBuscaVazia({ local: "Uberlândia", imoveisNoLocal: doLocal, hoje: "2026-12-11", temData: true, temFiltros: false });
  if (s.tipo !== "sem_disponibilidade") return assert.fail(s.tipo);
  assert.equal(s.titulo, "Há 2 imóveis em Uberlândia, mas nenhum para essa data.");
  assert.equal(s.detalhe, "O mais próximo fica disponível a partir de 01/02/2027. Mude a data de entrada para ver.");
  assert.doesNotMatch(`${s.titulo} ${s.detalhe}`, /filtro/i);
});

test("E1411: com data e filtros, fala dos dois (a mensagem de antes)", () => {
  const s = situacaoBuscaVazia({ local: "Uberlândia", imoveisNoLocal: doLocal, hoje: "2026-12-11", temData: true, temFiltros: true });
  if (s.tipo !== "sem_disponibilidade") return assert.fail(s.tipo);
  assert.equal(s.titulo, "Há 2 imóveis em Uberlândia, mas nenhum para essa data e esses filtros.");
  assert.equal(s.detalhe, "O mais próximo fica disponível a partir de 01/02/2027. Mude a data de entrada ou tire algum filtro para ver.");
});

test("E1411: sem data e sem filtros (só moradores, por exemplo), não culpa nem data nem filtro", () => {
  const s = situacaoBuscaVazia({ local: "", imoveisNoLocal: doLocal, hoje: "2026-12-11", temData: false, temFiltros: false });
  if (s.tipo !== "sem_disponibilidade") return assert.fail(s.tipo);
  assert.doesNotMatch(`${s.titulo} ${s.detalhe}`, /data|filtro/i);
  assert.equal(s.titulo, "Há 2 imóveis, mas nenhum para essa busca.");
  assert.equal(s.detalhe, "Mude a busca para ver.");
});

const anuncio = (monthlyPrice: number, minPeriodDays: number) => ({
  monthlyPrice, minPeriodDays, condoFee: 0, utilitiesMode: "inclusas", utilitiesEstimate: 0, limpezaEstadia: null,
}) as unknown as Parameters<typeof totalDoCartao>[0];

test("E1413: 'Menor preço' usa o mesmo número que o cartão mostra (o total do cartão)", () => {
  const a = anuncio(3000, 90); // cartão: 3 meses × 3.000 = 9.000
  const b = anuncio(3500, 30); // cartão: 1 mês × 3.500 = 3.500
  assert.equal(precoDeOrdem(a, undefined), totalDoCartao(a, undefined).valor);
  assert.equal(precoDeOrdem(b, undefined), totalDoCartao(b, undefined).valor);
  assert.ok(precoDeOrdem(b, undefined) < precoDeOrdem(a, undefined), "sem duração, o cartão de b mostra menos: b vem primeiro");
  assert.equal(precoDeOrdem(a, 2), totalDoCartao(a, 2).valor, "com a duração da busca, o total dessa duração");
  assert.ok(precoDeOrdem(a, 2) < precoDeOrdem(b, 2));
});

test("M8: a cidade atendida da busca é a mesma de CITIES (a lista oficial)", async () => {
  const { readFileSync } = await import("node:fs");
  const { CIDADES_DA_BUSCA } = await import("./cidades-da-busca.ts");
  const constantes = readFileSync(new URL("../constants.ts", import.meta.url), "utf8");
  const cities = [...constantes.matchAll(/\{ slug: "([a-z-]+)", name: "([^"]+)", state: "([A-Z]{2})" \}/g)].map((m) => ({ nome: m[2], uf: m[3] }));
  assert.ok(cities.length > 0, "CITIES lida de constants.ts");
  assert.deepEqual([...CIDADES_DA_BUSCA], cities);
});

// ——— A ligação no ecrã (fonte): as regras acima são as que a /buscar e as folhas usam. ———
const lerFonte = async (rel: string) => (await import("node:fs")).readFileSync(new URL(rel, import.meta.url), "utf8");
const semComentarios = (s: string) => s.replace(/\{\/\*[\s\S]*?\*\/\}/g, "").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

test("ecrã E1406/E1410/M8/E1411/E1413: a /buscar usa as regras puras", async () => {
  const b = semComentarios(await lerFonte("../../app/(public)/buscar/search-client.tsx"));
  assert.match(b, /const preco = precoDaUrl\(sp\);\s*if \(preco\.maxPrice\) setMaxPrice\(preco\.maxPrice\);\s*if \(preco\.minPrice\) setMinPrice\(preco\.minPrice\);/, "E1406");
  assert.doesNotMatch(b, /num\("precomin"\)/, "E1406: nenhuma leitura paralela do mínimo");
  assert.match(b, /\} else if \(!localCasaImovel\(locationQuery, p\)\) \{/, "E1410");
  assert.doesNotMatch(b, /\.toLowerCase\(\)\.includes\(loc\)/, "E1410: a comparação crua saiu");
  assert.match(b, /nomeDoLocalNoTitulo\(locationQuery, MUNICIPIOS\)/, "M8");
  assert.match(b, /contagemDaBusca\(\{ n: results\.length, local: localDoTitulo \|\| cidadeDaLista \}\)/, "M8: a contagem");
  assert.match(b, /`Ainda não temos imóvel para essa busca em \$\{localDoTitulo\}\.`/, "M8: o título do estado vazio");
  assert.doesNotMatch(b, /em \$\{locationQuery/, "M8: nenhum título com o texto cru");
  assert.match(b, /situacaoBuscaVazia\(\{ local: localDoTitulo, imoveisNoLocal: baseVisivel, hoje: hojeBR\(\), temData: !!dataEntrada, temFiltros: temFiltrosDaFolha \}\)/, "E1411");
  assert.match(b, /const temFiltrosDaFolha = contarFiltrosPainel\(\{ \.\.\.filtrosPainel, entrada: "", datasFlexiveis: false \}\) > 0;/, "E1411: a data não conta como filtro");
  assert.match(b, /const mesesDoCartao = maxPeriod > 0 \? Math\.round\(maxPeriod \/ 30\) : undefined;/, "E1413");
  assert.match(b, /sort === "price-asc"\) list = \[\.\.\.list\]\.sort\(\(a, b\) => precoDeOrdem\(a, mesesDoCartao\) - precoDeOrdem\(b, mesesDoCartao\)/, "E1413: menor preço");
  assert.match(b, /sort === "price-desc"\) list = \[\.\.\.list\]\.sort\(\(a, b\) => precoDeOrdem\(b, mesesDoCartao\) - precoDeOrdem\(a, mesesDoCartao\)/, "E1413: maior preço");
  assert.equal((b.match(/periodMonths=\{mesesDoCartao\}/g) ?? []).length, 3, "E1413: os cartões usam a mesma duração da ordem");
});

test("ecrã E1408/E1409: os dois 'Limpar' limpam tudo pela mesma fonte", async () => {
  const b = semComentarios(await lerFonte("../../app/(public)/buscar/search-client.tsx"));
  const fora = b.slice(b.indexOf("function limparForaDaFolha()"), b.indexOf("function clearFilters()"));
  for (const s of ["setAdults(1)", "setChildren(0)", 'setFaixa("")', "setFurnishedOnly(false)", "setWorkLocatedOnly(false)"]) assert.ok(fora.includes(s), `fora da folha: ${s}`);
  const limpar = b.slice(b.indexOf("function clearFilters()"), b.indexOf("const filtrosPainel"));
  for (const s of ["definirFiltrosDoPainel(FILTROS_PAINEL_VAZIOS)", "limparForaDaFolha()", 'setLocationQuery("")', "setGeoCenter(null)", 'setSort("relevance")', "setReinicioDescricao("]) assert.ok(limpar.includes(s), `E1408: ${s}`);
  assert.match(b, /onLimpar=\{\(\) => \{\s*definirFiltrosDoPainel\(FILTROS_PAINEL_VAZIOS\);\s*limparForaDaFolha\(\);\s*\}\}/, "E1409");
  // A fonte única zera os que o clearFilters de antes esquecia.
  const def = b.slice(b.indexOf("function definirFiltrosDoPainel("), b.indexOf("function aplicarPainel("));
  for (const s of ["setMinPrice(f.minPrice ?? 0)", "setSilenciosoOnly(f.silenciosoOnly ?? false)", "setContasOnly(f.contasOnly ?? false)"]) assert.ok(def.includes(s), s);
});

test("ecrã E1407: a folha Buscar escreve o mesmo estado de preço, com as opções da folha Filtros", async () => {
  const f = semComentarios(await lerFonte("../../components/busca/folha-busca.tsx"));
  assert.match(f, /value=\{valorDoOrcamento\(f\)\} onChange=\{\(e\) => muda\(orcamentoDoValor\(e\.target\.value\)\)\}/);
  assert.match(f, /<option value="">Qualquer orçamento<\/option>/);
  assert.match(f, /\{valorDoOrcamento\(f\)\.startsWith\("faixa-"\) && <option value=\{valorDoOrcamento\(f\)\}>\{rotuloPrecoEscolhido\(f\)\}<\/option>\}/);
  assert.match(f, /\{OPCOES_ORCAMENTO\.map\(\(o\) => \(/);
  assert.doesNotMatch(f, /OPCOES_PRECO/);
  assert.match(f, /periodo: 0, maxPrice: 0, minPrice: 0 \}/, "o Limpar da folha leva o mínimo");
});

test("ecrã M9/E1412: o 'exato' só com número escolhido, diz 'Exatamente {n}', nas duas folhas", async () => {
  const q = semComentarios(await lerFonte("../../components/busca/folha-quartos.tsx"));
  assert.match(q, /const nQuartos = r\.studioOnly \? 0 : r\.minBedrooms;/);
  assert.match(q, /const nBanheiros = r\.minBathrooms \?\? 0;/);
  assert.match(q, /\{nQuartos > 0 && <CaixaExato n=\{nQuartos\}/);
  assert.match(q, /\{nBanheiros > 0 && \(\s*<CaixaExato n=\{nBanheiros\}/);
  assert.match(q, /<span data-testid=\{rotuloTestId\}>Exatamente \{n\}<\/span>/);
  assert.doesNotMatch(q, /Número exato\s*<\/label>/);
  // Desmarcar o número (ou passar a Studio) desliga o exato — nada ligado às escondidas.
  assert.match(q, /muda\(\{ studioOnly: !r\.studioOnly, minBedrooms: 0, numeroExato: false \}\)/);
  assert.match(q, /minBedrooms: ativo \? 0 : o\.valor, \.\.\.\(ativo \? \{ numeroExato: false \} : \{\}\)/);
  assert.match(q, /minBathrooms: ativo \? 0 : o\.valor, \.\.\.\(ativo \? \{ exatoBanheiros: false \} : \{\}\)/);
  assert.doesNotMatch(q, /exatoBanheiros = false/, "E1412: nenhuma prop esconde o exato dos banheiros na folha Filtros");
  const folha = semComentarios(await lerFonte("../../components/busca/painel-filtros-celular.tsx"));
  assert.match(folha, /<BarrasQuartosBanheiros r=\{rascunho\}/);
});
