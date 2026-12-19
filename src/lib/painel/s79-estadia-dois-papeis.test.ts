/*
  §79 (coordenador, 19/12): na inicial do Proprietário, uma conta com dois papéis só vê cartões em que é proprietária,
  escritos com as palavras do proprietário; na do Morador, só os seus, com as palavras do morador.
  O cartão da estadia a chegar vinha de um contrato em que a conta é DONA (o título já dizia "A próxima estadia"), mas a
  linha do 1º pagamento dizia "Entrada paga", palavra de quem paga. Cura: os textos do cartão vêm da fonte única dos
  textos por modo (textos-por-modo.ts), um por modo, e o cartão escolhe pelo papel da conta NESTE contrato.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cartaoAChegar, type EntradaAChegar } from "./estadia-a-chegar.ts";
import { estadiasDoModo } from "./inicio-morador.ts";
import { TEXTOS_ESTADIA_A_CHEGAR } from "./textos-por-modo.ts";
import { checklistAntesDaEntrada } from "../estadia/estadia.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

// O estado do checklist de um contrato assinado pelas duas partes, com o 1º pagamento já confirmado.
const estado = {
  assinadoProprietario: true,
  assinadoInquilino: true,
  primeiroPagamento: true,
  primeiroPagamentoRegistrado: true,
  caucao: "recebida" as const,
  conferencia: { estado: null, prazo: null },
  ocupantes: { preenchidos: 1, previstos: 1 },
  instrucoesPublicadas: true,
};

const entrada = (papel: "proprietario" | "inquilino", numero: string): EntradaAChegar => ({
  dias: 12,
  inicio: "2027-01-01",
  numeroContrato: numero,
  assinadoPelasDuas: true,
  valorEntrada: 3200,
  valorCaucao: 3200,
  checklist: checklistAntesDaEntrada(estado, papel),
  papel,
});

// O que só o morador diz da própria estadia.
const SO_DO_MORADOR = /Entrada paga|A sua estadia|Seu contrato|sua confirmação/;

test("§79: a fonte única tem os textos do cartão nos dois modos (o do dono ≠ o do morador)", () => {
  assert.equal(TEXTOS_ESTADIA_A_CHEGAR.inicioDaContagem.owner, "A próxima estadia");
  assert.equal(TEXTOS_ESTADIA_A_CHEGAR.inicioDaContagem.tenant, "A sua estadia");
  assert.equal(TEXTOS_ESTADIA_A_CHEGAR.entradaFeita.owner, "Entrada recebida");
  assert.equal(TEXTOS_ESTADIA_A_CHEGAR.entradaFeita.tenant, "Entrada paga");
  assert.equal(TEXTOS_ESTADIA_A_CHEGAR.assinadoPelasDuas.owner, "assinado pelas duas partes");
  assert.equal(TEXTOS_ESTADIA_A_CHEGAR.assinadoPelasDuas.tenant, "assinado pelas duas partes");
});

test("§79: o cartão do dono diz 'Entrada recebida'; o do morador, 'Entrada paga' (a contagem como estava)", () => {
  const dono = cartaoAChegar(entrada("proprietario", "VN-A"))!;
  assert.equal(dono.titulo, "A próxima estadia começa em 12 dias");
  assert.equal(dono.linhas.find((l) => l.id === "entrada")?.rotulo, "Entrada recebida");
  assert.equal(dono.contrato, "Contrato VN-A, assinado pelas duas partes");
  const morador = cartaoAChegar(entrada("inquilino", "VN-B"))!;
  assert.equal(morador.titulo, "A sua estadia começa em 12 dias");
  assert.equal(morador.linhas.find((l) => l.id === "entrada")?.rotulo, "Entrada paga");
  assert.equal(morador.contrato, "Contrato VN-B, assinado pelas duas partes");
});

test("§79: conta de dois papéis — na inicial do Proprietário só o contrato em que é dona, com as palavras da dona; na do Morador só o outro", () => {
  // A conta é dona do contrato A e moradora do contrato B (o papel é o desta conta EM CADA contrato, como no servidor).
  const estadias = [
    { contratoId: "A", papel: "proprietario" as const, aChegar: cartaoAChegar(entrada("proprietario", "VN-A")) },
    { contratoId: "B", papel: "inquilino" as const, aChegar: cartaoAChegar(entrada("inquilino", "VN-B")) },
  ];
  const doDono = estadiasDoModo(estadias, "owner");
  assert.deepEqual(doDono.map((e) => e.contratoId), ["A"]);
  const textoDoDono = JSON.stringify(doDono[0].aChegar);
  assert.doesNotMatch(textoDoDono, SO_DO_MORADOR, "palavra do morador no cartão da dona");
  assert.match(textoDoDono, /Entrada recebida/);
  const doMorador = estadiasDoModo(estadias, "tenant");
  assert.deepEqual(doMorador.map((e) => e.contratoId), ["B"]);
  assert.match(JSON.stringify(doMorador[0].aChegar), /Entrada paga/);
  assert.doesNotMatch(JSON.stringify(doMorador[0].aChegar), /Entrada recebida|A próxima estadia/);
});

test("§79: o cartão lê os textos da fonte única e o servidor passa o papel desta conta em cada contrato", () => {
  const cartao = ler("src/lib/painel/estadia-a-chegar.ts");
  assert.match(cartao, /from "\.\/textos-por-modo\.ts"/);
  assert.doesNotMatch(cartao, /"Entrada paga"|"Entrada recebida"|"A próxima estadia"|"A sua estadia"/, "texto do cartão fora da fonte única");
  const servidor = ler("src/lib/data/estadia.ts");
  assert.match(servidor, /const papel: PapelEstadia = c\.tenant_id === user\.id \? "inquilino" : "proprietario";/);
  assert.match(servidor, /checklist: checklistDoContrato\(c, papel, \{[\s\S]{0,600}\}\),\s*papel,\s*\}\);/);
});
