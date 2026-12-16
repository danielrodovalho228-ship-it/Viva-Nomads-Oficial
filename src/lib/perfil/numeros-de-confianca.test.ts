/*
  E1498 — os números de confiança do Perfil (melhoria da consulta do Airbnb, itens 1; textos fechados do coordenador,
  15/12). Regras PURAS: a métrica (meses = dias de estadias concluídas ÷ 30, para baixo), os textos (singular e plural),
  as linhas de resumo e a cerca (sem estadias concluídas, nenhum número, nem zero).
  Roda: node --test src/lib/perfil/numeros-de-confianca.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ARRANQUE_A_FRIO,
  DIAS_POR_MES,
  diasMorados,
  STATUS_ESTADIA_CONCLUIDA,
  juntarPecas,
  linhaResumoAnuncio,
  linhaResumoCandidatura,
  mesesDeEstadia,
  numerosVisiveis,
  somarEstadias,
  textoDiasEmEstadias,
  textoEstadias,
  textoMeses,
  textoNota,
} from "./numeros-de-confianca.ts";

test("E1498: a estadia conta só no estado final da E1419 (concluido); o mês tem 30 dias", () => {
  assert.equal(STATUS_ESTADIA_CONCLUIDA, "concluido");
  assert.equal(DIAS_POR_MES, 30);
});

test("E1498: meses = dias ÷ 30, arredondado para baixo; com a estadia mínima de 30 dias, nunca zero", () => {
  assert.equal(mesesDeEstadia(30), 1);
  assert.equal(mesesDeEstadia(59), 1);
  assert.equal(mesesDeEstadia(60), 2);
  assert.equal(mesesDeEstadia(215), 7);
  assert.equal(mesesDeEstadia(0), 0);
  assert.equal(mesesDeEstadia(-5), 0);
  assert.equal(mesesDeEstadia(Number.NaN), 0);
});

test("E1498: a soma vem só das linhas no estado concluido (as outras não entram)", () => {
  const n = somarEstadias([
    { status: "concluido", prazo_total_dias: 90 },
    { status: "concluido", prazo_total_dias: "120" },
    { status: "encerrado_em_acerto", prazo_total_dias: 60 },
    { status: "encerrado_sem_renovacao", prazo_total_dias: 60 },
    { status: "ativo", prazo_total_dias: 60 },
    { status: "cancelado", prazo_total_dias: 60 },
  ]);
  assert.deepEqual(n, { estadias: 2, dias: 210 });
  assert.deepEqual(somarEstadias([]), { estadias: 0, dias: 0 });
});

test("E1498: os textos fechados, no singular e no plural", () => {
  assert.equal(textoEstadias(1), "1 estadia concluída");
  assert.equal(textoEstadias(3), "3 estadias concluídas");
  assert.equal(textoMeses(1, "morador"), "1 mês morado pela Viva");
  assert.equal(textoMeses(7, "morador"), "7 meses morados pela Viva");
  assert.equal(textoMeses(1, "proprietario"), "1 mês alugado pela Viva");
  assert.equal(textoMeses(12, "proprietario"), "12 meses alugados pela Viva");
  assert.equal(textoDiasEmEstadias(215, 3), "215 dias em 3 estadias");
  assert.equal(textoDiasEmEstadias(90, 1), "90 dias em 1 estadia");
  assert.equal(textoNota({ media: 4.9, n: 5 }), "4,9 (5 avaliações)");
  assert.equal(textoNota({ media: 4.9, n: 1 }), "4,9 (1 avaliação)");
  assert.equal(textoNota({ media: 5, n: 2 }), "5,0 (2 avaliações)");
  assert.equal(ARRANQUE_A_FRIO, "Ainda não há estadias concluídas na Viva. Quando você concluir a primeira, seus números aparecem aqui.");
});

test("E1498: linha de resumo da candidatura (morador), no formato fechado", () => {
  assert.equal(
    linhaResumoCandidatura({ numeros: { estadias: 3, dias: 215 }, reputacao: { media: 4.9, n: 5 } }),
    "3 estadias concluídas · 7 meses morados pela Viva · 4,9 (5 avaliações)",
  );
  // Sem avaliações publicadas, a nota sai da linha (nunca "0,0").
  assert.equal(linhaResumoCandidatura({ numeros: { estadias: 1, dias: 30 }, reputacao: { media: 0, n: 0 } }), "1 estadia concluída · 1 mês morado pela Viva");
  assert.equal(linhaResumoCandidatura({ numeros: { estadias: 1, dias: 30 }, reputacao: null }), "1 estadia concluída · 1 mês morado pela Viva");
});

test("E1498: linha de resumo do anúncio (proprietário), no formato fechado", () => {
  assert.equal(
    linhaResumoAnuncio({ numeros: { estadias: 6, dias: 400 }, reputacao: { media: 4.8, n: 6 }, desde: "2025-03-10T12:00:00Z" }),
    "6 estadias concluídas · 4,8 (6 avaliações) · Na Viva desde março de 2025",
  );
  assert.equal(linhaResumoAnuncio({ numeros: { estadias: 1, dias: 60 }, reputacao: null, desde: null }), "1 estadia concluída");
});

test("E1498 (cerca): sem estadias concluídas, nenhuma linha nem número — nem zero; leitura que falhou também não", () => {
  for (const numeros of [{ estadias: 0, dias: 0 }, null, undefined]) {
    assert.equal(linhaResumoCandidatura({ numeros, reputacao: { media: 4.9, n: 5 } }), null);
    assert.equal(linhaResumoAnuncio({ numeros, reputacao: { media: 4.8, n: 6 }, desde: "2025-03-10" }), null);
    assert.deepEqual(numerosVisiveis({ numeros, papel: "morador", reputacao: { media: 4.9, n: 5 } }), []);
    assert.deepEqual(numerosVisiveis({ numeros, papel: "proprietario", reputacao: null, imoveisAtivos: 3 }), []);
  }
});

test("E1498: os números por papel (o toque nas estadias, e nos meses quando aparecem, dá os dias em estadias)", () => {
  // Asserção alterada (EX-4, decisão do coordenador de 15/12, 18:14: o detalhe "{d} dias em {e} estadias" está SEMPRE no
  // toque das estadias; nos meses, que só aparecem com 1 ou mais, continua como nos textos fechados de 15/12).
  assert.deepEqual(numerosVisiveis({ numeros: { estadias: 3, dias: 215 }, papel: "morador", reputacao: { media: 4.9, n: 5 } }), [
    { chave: "estadias", texto: "3 estadias concluídas", detalhe: "215 dias em 3 estadias" },
    { chave: "meses", texto: "7 meses morados pela Viva", detalhe: "215 dias em 3 estadias" },
    { chave: "avaliacoes", texto: "4,9 (5 avaliações)" },
  ]);
  assert.deepEqual(numerosVisiveis({ numeros: { estadias: 6, dias: 400 }, papel: "proprietario", reputacao: { media: 0, n: 0 }, imoveisAtivos: 2 }), [
    { chave: "estadias", texto: "6 estadias concluídas", detalhe: "400 dias em 6 estadias" },
    { chave: "meses", texto: "13 meses alugados pela Viva", detalhe: "400 dias em 6 estadias" },
    { chave: "imoveis", texto: "2 imóveis ativos" },
  ]);
  // Imóveis ativos: só o número da vitrine pública; leitura que falhou (null) não aparece, e o morador nunca o tem.
  assert.deepEqual(
    numerosVisiveis({ numeros: { estadias: 1, dias: 30 }, papel: "proprietario", reputacao: null, imoveisAtivos: null }).map((n) => n.chave),
    ["estadias", "meses"],
  );
  assert.deepEqual(
    numerosVisiveis({ numeros: { estadias: 1, dias: 30 }, papel: "proprietario", reputacao: null, imoveisAtivos: 1 }).at(-1),
    { chave: "imoveis", texto: "1 imóvel ativo" },
  );
  assert.deepEqual(
    numerosVisiveis({ numeros: { estadias: 1, dias: 30 }, papel: "morador", reputacao: null, imoveisAtivos: 4 }).map((n) => n.chave),
    ["estadias", "meses"],
  );
});

/*
  EX-4 — os meses a zero (decisão do coordenador, 15/12, 18:14). A peça dos meses só aparece com
  floor(dias concluídos ÷ 30) >= 1; com 0, não aparece em sítio nenhum (espelho, resumo da candidatura, resumo do
  anúncio). As estadias aparecem a partir de 1, e o toque nelas dá sempre "{d} dias em {e} estadias". A linha de resumo
  junta só as peças que existem, com " · ", sem separador solto nem lugar vazio.
*/
const SEM_SEPARADOR_SOLTO = (linha: string | null) => {
  assert.ok(linha, "a linha existe");
  assert.ok(!linha!.includes(" ·  · ") && !linha!.includes(" · · "), `separador duplo: "${linha}"`);
  assert.ok(!/(^\s*·|·\s*$)/.test(linha!), `separador na ponta: "${linha}"`);
  assert.ok(!/·\s*·/.test(linha!), `lugar vazio entre separadores: "${linha}"`);
};

test("EX-4: 1 estadia de 20 dias — '1 estadia concluída', nenhum '0 meses', e o toque dá '20 dias em 1 estadia'", () => {
  const numeros = { estadias: 1, dias: 20 };
  for (const papel of ["morador", "proprietario"] as const) {
    const vis = numerosVisiveis({ numeros, papel, reputacao: null, imoveisAtivos: null });
    assert.deepEqual(vis, [{ chave: "estadias", texto: "1 estadia concluída", detalhe: "20 dias em 1 estadia" }]);
    assert.ok(!vis.some((n) => /\b0 m[eê]s/.test(n.texto)), "nenhum 0 meses");
  }
  const cand = linhaResumoCandidatura({ numeros, reputacao: null });
  assert.equal(cand, "1 estadia concluída");
  SEM_SEPARADOR_SOLTO(cand);
  const candNota = linhaResumoCandidatura({ numeros, reputacao: { media: 5, n: 1 } });
  assert.equal(candNota, "1 estadia concluída · 5,0 (1 avaliação)");
  SEM_SEPARADOR_SOLTO(candNota);
  const anuncio = linhaResumoAnuncio({ numeros, reputacao: null, desde: "2025-03-10" });
  assert.equal(anuncio, "1 estadia concluída · Na Viva desde março de 2025");
  SEM_SEPARADOR_SOLTO(anuncio);
  for (const l of [cand, candNota, anuncio]) assert.doesNotMatch(l!, /\b0 m[eê]s/);
  // 29 dias continua a dar 0 meses: a peça não aparece.
  assert.equal(linhaResumoCandidatura({ numeros: { estadias: 1, dias: 29 }, reputacao: null }), "1 estadia concluída");
});

test("EX-4: 1 estadia de 45 dias — '1 mês morado pela Viva' (e '1 mês alugado' no proprietário)", () => {
  const numeros = { estadias: 1, dias: 45 };
  assert.deepEqual(numerosVisiveis({ numeros, papel: "morador", reputacao: null }), [
    { chave: "estadias", texto: "1 estadia concluída", detalhe: "45 dias em 1 estadia" },
    { chave: "meses", texto: "1 mês morado pela Viva", detalhe: "45 dias em 1 estadia" },
  ]);
  assert.equal(numerosVisiveis({ numeros, papel: "proprietario", reputacao: null }).find((n) => n.chave === "meses")?.texto, "1 mês alugado pela Viva");
  const cand = linhaResumoCandidatura({ numeros, reputacao: { media: 4.9, n: 5 } });
  assert.equal(cand, "1 estadia concluída · 1 mês morado pela Viva · 4,9 (5 avaliações)");
  SEM_SEPARADOR_SOLTO(cand);
});

test("EX-4: nenhuma estadia — nenhum número (o arranque a frio), nem com nota nem com imóveis", () => {
  for (const numeros of [{ estadias: 0, dias: 0 }, { estadias: 0, dias: 45 }, null]) {
    assert.deepEqual(numerosVisiveis({ numeros, papel: "morador", reputacao: { media: 4.9, n: 5 } }), []);
    assert.deepEqual(numerosVisiveis({ numeros, papel: "proprietario", reputacao: { media: 4.9, n: 5 }, imoveisAtivos: 2 }), []);
    assert.equal(linhaResumoCandidatura({ numeros, reputacao: { media: 4.9, n: 5 } }), null);
    assert.equal(linhaResumoAnuncio({ numeros, reputacao: { media: 4.9, n: 5 }, desde: "2025-03-10" }), null);
  }
});

test("EX-4: a linha de resumo nunca tem ' · · ' nem ' · ' na ponta, em todas as combinações de peças", () => {
  for (const dias of [20, 29, 30, 45, 215])
    for (const estadias of [1, 2])
      for (const reputacao of [null, { media: 0, n: 0 }, { media: 4.9, n: 5 }])
        for (const desde of [null, "", "2025-03-10"]) {
          const numeros = { estadias, dias };
          SEM_SEPARADOR_SOLTO(linhaResumoCandidatura({ numeros, reputacao }));
          SEM_SEPARADOR_SOLTO(linhaResumoAnuncio({ numeros, reputacao, desde }));
          const meses = mesesDeEstadia(dias);
          assert.equal(linhaResumoCandidatura({ numeros, reputacao })!.includes("morado"), meses >= 1, `meses ${meses}`);
        }
});

// Cadeado da junção (Gerente, 16/12, passo 4; o X3 da Pista 4, 7755297329): os chamadores de hoje nunca passam uma
// peça vazia, e por isso tirar o filtro das peças vazias não fazia falhar nada. Aqui a junção é provada diretamente:
// peça vazia, só de espaços, null, undefined ou false não deixa separador solto nem lugar vazio.
test("EX-4 (cadeado da junção): juntarPecas tira as peças vazias, só de espaços e ausentes", () => {
  assert.equal(juntarPecas(["1 estadia concluída", "", "4,9 (5 avaliações)"]), "1 estadia concluída · 4,9 (5 avaliações)");
  assert.equal(juntarPecas(["1 estadia concluída", "   ", null, undefined, false, "Na Viva desde março de 2025"]), "1 estadia concluída · Na Viva desde março de 2025");
  assert.equal(juntarPecas(["", "  ", "1 estadia concluída"]), "1 estadia concluída");
  assert.equal(juntarPecas(["1 estadia concluída", ""]), "1 estadia concluída");
  assert.equal(juntarPecas([" 2 estadias concluídas "]), "2 estadias concluídas");
  assert.equal(juntarPecas([]), "");
  assert.equal(juntarPecas(["", null]), "");
});

/*
  Decisão do coordenador (16/12): os dias efetivamente morados e o singular. Os dias de cada estadia concluída são o
  período do contrato (contratos.periodo, mantido pelos blocos), cortado na data de saída efetiva; sem blocos, o prazo do
  contrato (a regra A). A data de saída que existe é a da entrega das chaves (conferencias.chaves_entregues_em, da
  vistoria de saída, E1419); o pedido de encerramento não grava data de saída (o limite está escrito no código).
*/
test("dias morados: um contrato de 90 dias encerrado ao dia 40 conta 40 dias e '1 mês morado'", () => {
  // 01/01 a 31/03/2026 = 90 dias; as chaves entregues a 09/02 = o 40.º dia (o dia da entrega conta).
  const linha = { status: "concluido", prazo_total_dias: 90, periodo: "[2026-01-01,2026-04-01)", chaves_entregues_em: "2026-02-09" };
  assert.equal(diasMorados(linha), 40);
  const n = somarEstadias([linha]);
  assert.deepEqual(n, { estadias: 1, dias: 40 });
  const vis = numerosVisiveis({ numeros: n, papel: "morador", reputacao: null });
  assert.deepEqual(vis, [
    { chave: "estadias", texto: "1 estadia concluída", detalhe: "40 dias em 1 estadia" },
    { chave: "meses", texto: "1 mês morado pela Viva", detalhe: "40 dias em 1 estadia" },
  ]);
  assert.equal(linhaResumoCandidatura({ numeros: n, reputacao: null }), "1 estadia concluída · 1 mês morado pela Viva");
});

test("dias morados: sem saída antecipada registada, vale o período inteiro", () => {
  const base = { status: "concluido", prazo_total_dias: 90, periodo: "[2026-01-01,2026-04-01)" };
  assert.equal(diasMorados(base), 90);
  assert.equal(diasMorados({ ...base, chaves_entregues_em: null }), 90);
  // Chaves no último dia ou depois do fim: o período inteiro, nunca mais.
  assert.equal(diasMorados({ ...base, chaves_entregues_em: "2026-03-31" }), 90);
  assert.equal(diasMorados({ ...base, chaves_entregues_em: "2026-04-20" }), 90);
  // Chaves antes do início (dado incoerente) ou ilegíveis: o período inteiro, nunca zero nem negativo.
  assert.equal(diasMorados({ ...base, chaves_entregues_em: "2025-12-20" }), 90);
  assert.equal(diasMorados({ ...base, chaves_entregues_em: "lixo" }), 90);
  // No primeiro dia: 1 dia.
  assert.equal(diasMorados({ ...base, chaves_entregues_em: "2026-01-01" }), 1);
  // O período vem como o PostgREST o devolve ([) e também fechado ([]).
  assert.equal(diasMorados({ ...base, periodo: "[2026-01-01,2026-03-31]" }), 90);
});

test("dias morados: um contrato sem blocos (sem período) conta o período dele, o prazo do contrato", () => {
  assert.equal(diasMorados({ status: "concluido", prazo_total_dias: 90, periodo: null }), 90);
  assert.equal(diasMorados({ status: "concluido", prazo_total_dias: "120", periodo: undefined }), 120);
  // Sem período não há início para cortar: a data das chaves não muda nada (o limite conhecido).
  assert.equal(diasMorados({ status: "concluido", prazo_total_dias: 90, periodo: null, chaves_entregues_em: "2026-02-09" }), 90);
  assert.equal(diasMorados({ status: "concluido", prazo_total_dias: null, periodo: "lixo" }), 0);
  assert.deepEqual(
    somarEstadias([
      { status: "concluido", prazo_total_dias: 90, periodo: null },
      { status: "concluido", prazo_total_dias: 90, periodo: "[2026-01-01,2026-04-01)", chaves_entregues_em: "2026-02-09" },
      { status: "encerrado_em_acerto", prazo_total_dias: 60, periodo: "[2026-05-01,2026-06-30)" },
    ]),
    { estadias: 2, dias: 130 },
  );
});

test("o singular em textoDiasEmEstadias: '1 dia em 1 estadia', '{d} dias em 1 estadia', '1 dia em {e} estadias', '{d} dias em {e} estadias'", () => {
  assert.equal(textoDiasEmEstadias(1, 1), "1 dia em 1 estadia");
  assert.equal(textoDiasEmEstadias(40, 1), "40 dias em 1 estadia");
  assert.equal(textoDiasEmEstadias(1, 2), "1 dia em 2 estadias");
  assert.equal(textoDiasEmEstadias(215, 3), "215 dias em 3 estadias");
  // O toque nas estadias, numa estadia de um dia só.
  const um = numerosVisiveis({ numeros: { estadias: 1, dias: 1 }, papel: "morador", reputacao: null });
  assert.deepEqual(um, [{ chave: "estadias", texto: "1 estadia concluída", detalhe: "1 dia em 1 estadia" }]);
});
