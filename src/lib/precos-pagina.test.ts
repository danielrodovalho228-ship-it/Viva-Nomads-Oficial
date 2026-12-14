/* Roda: node --test src/lib/precos-pagina.test.ts */
import { test } from "node:test";
import assert from "node:assert/strict";
import { DESTAQUES_PRECOS, FRASES_REGRA, INCLUIDO_CONTRATO, OPCIONAIS_PRECOS, SUBTITULO_OPCIONAIS, cartoesCompare } from "./precos-pagina.ts";
import { FAIXAS_COMISSAO_PADRAO, TAXA_COMISSAO_PADRAO, pctTexto } from "./cobranca/regra.ts";
import { achadosNoTexto, semFraseDaCaucao } from "./varredura-texto.ts";
import { REGRA_CAUCAO } from "./caucao-regra.ts";

test("prompt 13: toda grade de caixas da página tem número PAR", () => {
  for (const [nome, n] of [
    ["destaques", DESTAQUES_PRECOS.length],
    ["incluído", INCLUIDO_CONTRATO.length],
    ["opcionais", OPCIONAIS_PRECOS("x").length],
    ["compare", cartoesCompare().length],
  ] as const) {
    assert.equal(n % 2, 0, `${nome}: ${n}`);
    assert.equal(n, 4, nome);
  }
});

test("prompt 13: destaques vêm de regra.ts (12% e até 6%), sem número solto", () => {
  const textos = DESTAQUES_PRECOS.map((d) => `${d.n} ${d.t}`);
  // Asserção alterada (ordem do Gerente de 12/12/2026, Auditoria Pública 2 do Astra: a base é o valor mensal × os meses do período e a renovação não se omite): antes `${pctTexto(TAXA_COMISSAO_PADRAO)} só com contrato fechado` (12% dito como taxa geral); o 12% diz a faixa.
  assert.ok(textos.includes(`${pctTexto(TAXA_COMISSAO_PADRAO)} com 1–2 imóveis ativos`));
  // Asserção alterada (varredura pública de 12/12/2026: o eixo da escada dito com todas as letras, imóveis ATIVOS (faixaPorImoveisAtivos)): antes "com mais imóveis".
  assert.ok(textos.includes(`até ${pctTexto(Math.min(...FAIXAS_COMISSAO_PADRAO.map((f) => f.taxa)))} com mais imóveis ativos`));
  assert.deepEqual(textos.filter((t) => t.startsWith("R$ 0")), ["R$ 0 para anunciar", "R$ 0 para quem vem morar"]);
  assert.equal(FRASES_REGRA.length, 3);
});

test("prompt 13: Compare = Viva, Airbnb, Booking.com e anúncio por conta própria; sem QuintoAndar; % só com fonte", () => {
  const c = cartoesCompare();
  assert.deepEqual(c.map((x) => x.id), ["viva", "airbnb", "booking", "proprio"]);
  assert.ok(!c.some((x) => /quintoandar/i.test(x.nome)));
  for (const x of c.filter((x) => x.id !== "viva")) {
    if (x.pct !== null) assert.ok(x.fonte?.url.startsWith("https://") && x.conferidoEm, `${x.nome}: % sem fonte`);
  }
  const booking = c.find((x) => x.id === "booking")!;
  assert.equal(booking.pct, null, "Booking sem página oficial com o % para o Brasil: não mostra número");
  assert.match(booking.regra, /varia por contrato/);
});

test("prompt 13: vocabulário (sem inquilino, locação, aluguel, comissão) e Caução com a constante", () => {
  const textos = [
    ...DESTAQUES_PRECOS.map((d) => d.t),
    ...FRASES_REGRA,
    ...INCLUIDO_CONTRATO.flatMap((b) => [b.titulo, b.texto]),
    ...OPCIONAIS_PRECOS("").flatMap((o) => [o.titulo, o.texto]),
    SUBTITULO_OPCIONAIS,
    ...cartoesCompare().filter((x) => x.id !== "viva" && x.id !== "airbnb").map((x) => x.regra),
  ];
  for (const t of textos) {
    // ORDEM-1786 P2: a regra fixa da caução (REGRA_CAUCAO) é a exceção nomeada E1119 para "aluguel".
    assert.doesNotMatch(semFraseDaCaucao(t), /inquilin|loca[çc][ãa]o|aluguel|comiss[ãa]o/i, t);
    // Asserção alterada (Gerente, 14/12/2026: "Conferência de entrada" passa a "Vistoria de entrada" no texto público, pela decisão do Daniel, CK-22); "vistoria de entrada" é a única "vistoria" aceite aqui.
    assert.deepEqual(achadosNoTexto(t.replace(/[Vv]istoria de entrada/g, ""), { vocabulario: true }), [], t);
  }
  assert.ok(SUBTITULO_OPCIONAIS.includes(REGRA_CAUCAO), "a caução do subtítulo é a regra fixa");
  assert.doesNotMatch(SUBTITULO_OPCIONAIS, /combinad/i);
  assert.match(OPCIONAIS_PRECOS("FRASE-DA-CONSTANTE")[0].texto, /^FRASE-DA-CONSTANTE /);
});
