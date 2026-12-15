/*
  E1471 F6+, tela 16 do mockup (Contratos e blocos): o subtítulo do mockup, o número público do contrato à cabeça de
  cada cartão ("VN-CT-… · a casa") e a regra do recebimento ("o recibo de aluguel sai a cada confirmação" — é a regra
  dos recibos: recibo de um pagamento confirmado pelo morador, recibos/regras.ts). Decisão do Gerente
  (ronda de 14/12): a tela 16 fica letra a letra como o mockup — "a moradora" na regra. A caução do cartão diz a verdade
  de hoje pela CAUCAO_FRASE (decisão do coordenador, ronda de 14/12; o "Guardada na Viva" do mockup é a versão depois
  da transformação do dinheiro).
  Roda: node --test src/lib/ferramentas/f6-tela16-contratos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CTX_CONTRATOS, REGRA_RECEBIMENTO } from "./contratos-tela.ts";

const TELA = readFileSync(new URL("../../app/(dashboard)/dashboard/contratos/contratos-client.tsx", import.meta.url), "utf8");
const RECIBOS = readFileSync(new URL("../recibos/regras.ts", import.meta.url), "utf8");

// ASSERÇÃO ALTERADA (decisão do Gerente 14/12, tela 16 letra a letra): "a moradora", como no mockup.
// ASSERÇÃO ALTERADA (decisão do coordenador, ronda do Gerente de 14/12: a caução diz a verdade de hoje por uma só constante, CAUCAO_FRASE; substitui a frase única "Guardada na Viva"): sai a asserção CAUCAO_ONDE_FICA === "Guardada na Viva".
test("C1: os textos do mockup, letra a letra", () => {
  assert.equal(CTX_CONTRATOS, "Os seus contratos, os blocos de cada um e os recebimentos que você declara.");
  assert.equal(REGRA_RECEBIMENTO, "Você declara o recebimento e a moradora confirma. O recibo de aluguel sai a cada confirmação.");
  assert.match(RECIBOS, /recibo de\s+locação de um pagamento confirmado pelo morador/);
});

// ASSERÇÃO ALTERADA (decisão do coordenador, ronda do Gerente de 14/12: a caução diz a verdade de hoje por uma só constante, CAUCAO_FRASE; substitui a frase única "Guardada na Viva"): a caução do cartão lê a CAUCAO_FRASE (antes "Caução · {CAUCAO_ONDE_FICA}").
test("C2: a tela usa o subtítulo, o número público por cartão, a regra e onde fica a caução", () => {
  assert.match(TELA, /subtitle=\{CTX_CONTRATOS\}/);
  assert.match(TELA, /data-testid="contrato-numero">\s*\{numeroPublicoContrato\(contrato\.id\)\}/);
  assert.match(TELA, /data-testid="contratos-regra-recebimento">\s*\{REGRA_RECEBIMENTO\}/);
  const caixa = TELA.slice(TELA.indexOf('data-testid="caucao-contrato"'));
  assert.match(caixa, /^data-testid="caucao-contrato">\s*<p[^>]*data-testid="caucao-contrato-rotulo">[\s\S]*?<\/p>\s*<p[^>]*data-testid="caucao-contrato-onde">\s*\{CAUCAO_FRASE\}\s*<\/p>/);
});
