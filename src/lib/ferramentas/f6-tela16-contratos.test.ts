/*
  E1471 F6+, tela 16 do mockup (Contratos e blocos): o subtítulo do mockup, o número público do contrato à cabeça de
  cada cartão ("VN-CT-… · a casa") e a regra do recebimento ("o recibo de aluguel sai a cada confirmação" — é a regra
  dos recibos: recibo de um pagamento confirmado pelo morador, recibos/regras.ts). A caução nunca diz "guardada na
  Viva": vai direto ao proprietário.
  Roda: node --test src/lib/ferramentas/f6-tela16-contratos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CTX_CONTRATOS, REGRA_RECEBIMENTO } from "./contratos-tela.ts";

const TELA = readFileSync(new URL("../../app/(dashboard)/dashboard/contratos/contratos-client.tsx", import.meta.url), "utf8");
const RECIBOS = readFileSync(new URL("../recibos/regras.ts", import.meta.url), "utf8");

test("C1: os textos do mockup, palavra por palavra (o morador no masculino genérico da casa)", () => {
  assert.equal(CTX_CONTRATOS, "Os seus contratos, os blocos de cada um e os recebimentos que você declara.");
  assert.equal(REGRA_RECEBIMENTO, "Você declara o recebimento e o morador confirma. O recibo de aluguel sai a cada confirmação.");
  assert.match(RECIBOS, /recibo de\s+locação de um pagamento confirmado pelo morador/);
});

test("C2: a tela usa o subtítulo, o número público por cartão e a regra", () => {
  assert.match(TELA, /subtitle=\{CTX_CONTRATOS\}/);
  assert.match(TELA, /data-testid="contrato-numero">\s*\{numeroPublicoContrato\(contrato\.id\)\}/);
  assert.match(TELA, /data-testid="contratos-regra-recebimento">\s*\{REGRA_RECEBIMENTO\}/);
  assert.doesNotMatch(TELA, /[Gg]uardada na Viva/);
});
