/*
  Trava da cura da t12 (ORDEM-DUET-2215): a regra "sem planos nem mensalidade" do simulador aceita só a negação aprovada
  "Sem mensalidade." e continua a reprovar nomes de planos e qualquer oferta com mensalidade.
  O corpo de referência é o da prévia que falhou (E2E da prévia do #4481 e da main c4eeab213, 10/12/2026), nas linhas que
  falam de mensal; a regra roda de verdade (tests/e2e/fixtures/sem-planos.ts, a mesma função que a t12 chama).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { violacaoDePlano } from "../e2e/fixtures/sem-planos.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

// Alterada (varredura pública de 12/12/2026: o eixo da escada dito com todas as letras, imóveis ATIVOS (faixaPorImoveisAtivos)): antes "(menor com mais imóveis)"; a cura da t12 continua a mesma (só o eixo foi dito).
// Asserção alterada (ordem do Gerente de 12/12/2026, Auditoria Pública 2 do Astra: a base é o valor mensal × os meses do período e a renovação não se omite): antes "12% sobre o valor total do contrato fechado (menor com mais imóveis ativos), cobrado do proprietário. Sem mensalidade."; a negação aprovada "Sem mensalidade." e a cura da t12 ficam iguais.
const FRASE_APROVADA = "De 12% a 6% sobre o valor mensal × os meses do período, pela faixa de imóveis ativos, uma vez por contrato e uma vez por renovação, cobrado do proprietário. Sem mensalidade.";

const CORPO_DA_PREVIA = [
  "Simulador do imóvel",
  "Média mensal no bolso (sua simulação)",
  "Valor mensal pretendidodo exemplo",
  "Incluído no valor mensal",
  "Imóveis ativos na Viva: 16 · taxa de serviço 6% sobre o valor mensal × meses de cada contrato",
  "Taxa de contrato: 1 valor mensal a cada (meses)do exemplo",
  "Valor mensal: R$ 3.888 (10% abaixo do seu valor)",
  "Quanto fica de cada mês em cada canal",
  `Viva Nomads — ${FRASE_APROVADA}`,
  "≈ 12,0%",
  "Contrato tradicional (12+ meses) — Administração de 10% ao mês + 1 valor mensal a cada 30 meses de contrato (os números do contrato tradicional acima).",
  "A Viva Nomads calcula e documenta; o valor mensal vai direto ao proprietário — a plataforma nunca retém valores.",
  "Anunciar meu imóvel",
].join("\n");

test("P1 — o corpo real da prévia (com a negação aprovada 'Sem mensalidade.') passa", () => {
  assert.equal(violacaoDePlano(CORPO_DA_PREVIA), null);
  assert.equal(violacaoDePlano("Sem mensalidade."), null);
});

test("P2 — reintroduzir um nome de plano reprova (mesmo ao lado da negação aprovada)", () => {
  for (const nome of ["Recomendado para você", "Gratuito", "Essencial", "Profissional", "Plano Gestor", "plano essencial"]) {
    assert.ok(violacaoDePlano(`${CORPO_DA_PREVIA}\n${nome}`), nome);
  }
});

test("P3 — frase afirmativa com mensalidade reprova", () => {
  for (const f of [
    "Plano com mensalidade de R$ 49.",
    "com mensalidade de R$ 99,90",
    "Mensalidade: R$ 29/mês",
    "A mensalidade é de R$ 59.",
    "Assinatura mensal de R$ 39.",
    "Plano mensal a partir de R$ 19.",
    "Taxa mensal de R$ 49 por imóvel.",
  ]) {
    assert.ok(violacaoDePlano(`${CORPO_DA_PREVIA}\n${f}`), f);
  }
});

test("P4 — trocar a negação por uma oferta disfarçada reprova", () => {
  for (const troca of [
    "Sem mensalidade no primeiro mês.",
    "Sem mensalidade nos 3 primeiros meses, depois R$ 49.",
    "Sem mensalidade até 2 imóveis; acima disso, mensalidade de R$ 29.",
    "Sem mensalidade*",
    "Sem mensalidade.*", // Pista 3 (mutante S2): a nota colada ao ponto não é a frase aprovada
    "Sem mensalidade.¹",
    "Sem mensalidade, só R$ 9,90 de manutenção mensal da assinatura.",
    "Com mensalidade.",
    "Mensalidade zero.",
    "sem mensalidade. Assinatura mensal opcional.",
    "Temos planos com e sem mensalidade.",
  ]) {
    const corpo = CORPO_DA_PREVIA.replace("Sem mensalidade.", troca);
    assert.ok(violacaoDePlano(corpo), troca);
  }
});

test("P5 — a negação aceite é a da frase aprovada do código, e a t12 usa esta regra", () => {
  assert.ok(ler("src/config/compare-precos.ts").includes(FRASE_APROVADA), "a frase aprovada mudou: rever a cura da t12");
  const spec = ler("tests/e2e/specs/t12-planos.spec.ts");
  assert.match(spec, /expect\(violacaoDePlano\(corpo\)\)\.toBeNull\(\)/);
  assert.doesNotMatch(spec, /not\.toMatch\(\/[^/]*mensalidade/);
});
