/*
  Decisão do Gerente de 13/12/2026: a regra do Daniel ("vistoria" nas telas de check-in e check-out, CK-22, ver
  src/lib/estadia/ck22-ck23-vistoria.test.ts) estende-se a todo o texto que nomeie a vistoria de entrada e de saída.
  Os três pontos que ainda diziam "conferência" passam a "vistoria". Os identificadores (id "conferencia", o bucket
  e as tabelas conferencia_*) não mudam: são dados, não texto.
  Roda: node --test src/lib/vistoria-textos-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { PARCEIROS } from "../config/premissas-financeiras.ts";
import { FAQ } from "./atendimento/faq.ts";
import { CONFERENCIA_DEVOLVE } from "./fiscal/conferir.ts";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("premissas financeiras: o serviço de entrada e saída chama-se 'Vistoria de entrada e saída'", () => {
  const s = PARCEIROS.find((x) => x.id === "conferencia");
  assert.ok(s, "o serviço de id 'conferencia' existe (o id não muda)");
  assert.equal(s!.nome, "Vistoria de entrada e saída");
  assert.doesNotMatch(s!.nome, /onferênc/i);
});

test("retenção de dados: o bucket da vistoria descreve 'fotos e laudo da vistoria de entrada e saída'", () => {
  assert.match(
    ler("src/config/retencao.ts"),
    /i\("conferencia", "bucket:conferencia", "fotos e laudo da vistoria de entrada e saída", "prova da vistoria", DISPUTA\),/,
  );
});

test("FAQ 'Como confiro se um documento da Viva é verdadeiro?': 'laudo, vistoria do imóvel'", () => {
  const r = FAQ.find((p) => p.id === "conferir-documento")!.resposta;
  assert.match(r, /\(recibo, contrato, laudo, vistoria do imóvel\)/);
  // A lista do que a conferência do documento mostra (CONFERENCIA_DEVOLVE, fonte única de /conferir e da FAQ).
  assert.equal(CONFERENCIA_DEVOLVE[0], "o tipo de documento (recibo, contrato, laudo, vistoria do imóvel…)");
  assert.match(r, /\(recibo, contrato, laudo, vistoria do imóvel…\)/);
  assert.doesNotMatch(r, /conferência do imóvel/);
  // O "código de conferência" do documento é outra coisa (conferir a autenticidade) e fica.
  assert.match(r, /código de conferência/);
});
