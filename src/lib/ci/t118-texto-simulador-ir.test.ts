// ORDEM-DUET-2253, item 2 (redação do coordenador, 10/12): no "o que esta conta não inclui" do simulador, a linha do
// imposto passa a "imposto de renda sobre o que você recebe pelo imóvel". Só essa linha fica aprovada; o resto do
// parágrafo segue PROPOSTA DE TEXTO, sem mudança.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { O_QUE_NAO_INCLUI } from "../exemplo-simulador.ts";
import { achadosNoTexto, rotaVarreLeis, rotaVarreTermos, rotaVarreVocabulario } from "../varredura-texto.ts";

const FONTE = readFileSync(new URL("../exemplo-simulador.ts", import.meta.url), "utf8");

test("a linha do imposto tem a redação do coordenador", () => {
  assert.match(O_QUE_NAO_INCLUI, /^O que esta conta não inclui: imposto de renda sobre o que você recebe pelo imóvel, /);
  assert.doesNotMatch(O_QUE_NAO_INCLUI, /aluguel/i);
});

test("as outras linhas ficam como estavam", () => {
  assert.equal(
    O_QUE_NAO_INCLUI.replace("imposto de renda sobre o que você recebe pelo imóvel", "<IR>"),
    "O que esta conta não inclui: <IR>, manutenção e reparos do imóvel (além da reposição da mobília), seguro, limpeza, valorização do imóvel e financiamento.",
  );
});

test("o detetor real da t118 já não acha nada no parágrafo (o vermelho do lab era 'aluguel' aqui)", () => {
  const rota = "/dashboard/simulador";
  const opcoes = { termos: rotaVarreTermos(rota), vocabulario: rotaVarreVocabulario(rota), leis: rotaVarreLeis(rota) };
  // Com as mesmas opções da t118, o texto antigo dava o achado do laboratório; o novo não dá nenhum.
  const antigo = O_QUE_NAO_INCLUI.replace("imposto de renda sobre o que você recebe pelo imóvel", "imposto de renda sobre o aluguel");
  assert.ok(achadosNoTexto(antigo, opcoes).some((a) => /aluguel/.test(a)), achadosNoTexto(antigo, opcoes).join(" | "));
  assert.deepEqual(achadosNoTexto(O_QUE_NAO_INCLUI, opcoes), []);
});

test("só a linha do imposto fica aprovada; o resto segue PROPOSTA DE TEXTO", () => {
  const bloco = FONTE.slice(FONTE.indexOf("// E1361 (desenho): a linha que o Daniel pediu"), FONTE.indexOf("export const O_QUE_NAO_INCLUI"));
  assert.match(bloco, /APROVADO \(coordenador, 10\/12, ORDEM-DUET-2253\): só a linha do imposto/);
  assert.match(bloco, /PROPOSTA DE TEXTO — as outras linhas/);
});
