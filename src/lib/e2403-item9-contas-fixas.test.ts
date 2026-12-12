/*
  #4563, item 9 do coordenador (decisão transmitida pelo Gerente, textos palavra por palavra):
  o rótulo "Consumo estimado" passa a "Contas (valor fixo por mês)" e a ajuda é
  "Este valor entra no total mensal e não muda durante o contrato." — nos três sítios: montagem da proposta,
  detalhe da proposta e rótulos dos documentos. Os e-mails do contrato herdam o rótulo da fonte única (precoDaProposta).
  O Fechamento continua a achar as contas da proposta (parcelaDoMes pelo começo do rótulo).
  Roda: node --test src/lib/e2403-item9-contas-fixas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const ROTULO = "Contas (valor fixo por mês)";
const AJUDA = "Este valor entra no total mensal e não muda durante o contrato.";

test("I9-1: os textos são os do coordenador, palavra por palavra, numa fonte única", async () => {
  const { ROTULO_CONTAS_FIXAS, AJUDA_CONTAS_FIXAS } = await import("./precos.ts");
  assert.equal(ROTULO_CONTAS_FIXAS, ROTULO);
  assert.equal(AJUDA_CONTAS_FIXAS, AJUDA);
});

test("I9-2: a proposta (meses e dias) rotula as contas com o rótulo novo — é o que os e-mails do contrato mostram", async () => {
  const { precoDaProposta } = await import("./precos.ts");
  const base = { valorMensal: 2500, meses: 1, condominio: 0, consumo: 300, limpezasMes: 0, valorLimpeza: 0, taxaPet: 0, limpezaUnica: 0 };
  for (const t of [base, { ...base, dias: 43 }]) {
    const r = precoDaProposta(t);
    assert.deepEqual(r.parcelasMes.filter((p) => p.valor === 300).map((p) => p.rotulo), [ROTULO]);
    assert.equal(r.parcelasMes.some((p) => /Consumo estimado/.test(p.rotulo)), false);
  }
});

test("I9-3: o Fechamento continua a achar as contas da proposta pelo rótulo novo", async () => {
  const { precoDoFechamento, parcelaDoMes, ROTULO_CONTAS_FIXAS } = await import("./precos.ts");
  const imovel = { monthlyPrice: 3500, utilitiesMode: "fixed", utilitiesEstimate: 280, prepFee: 600 } as unknown as Parameters<typeof precoDoFechamento>[0];
  const acordo = { valorMensal: 3200, meses: 4, termos: { condominio: 0, consumo: 200, limpezasMes: 0, valorLimpeza: 0, taxaPet: 0, limpezaUnica: 450 } };
  assert.equal(parcelaDoMes(precoDoFechamento(imovel, acordo, 6), ROTULO_CONTAS_FIXAS, "Consumo", "Água"), 200);
  const tela = ler("src/app/(dashboard)/dashboard/fechamento/closing-flow.tsx");
  assert.match(tela, /const CONSUMO_MES = parcelaDoMes\(PRECO_FECHAMENTO, ROTULO_CONTAS_FIXAS, "Consumo", "Água"\);/);
});

test("I9-4: montagem da proposta — o campo tem o rótulo novo e a ajuda", () => {
  const f = ler("src/app/(dashboard)/dashboard/orcamentos/nova/montagem-proposta.tsx");
  assert.match(f, /<Campo rotulo=\{ROTULO_CONTAS_FIXAS\} ajuda=\{AJUDA_CONTAS_FIXAS\}>\s*<CampoReais semPrefixo centavos value=\{t\.consumo \|\| null\}/);
  assert.doesNotMatch(f, /Consumo estimado/);
});

test("I9-5: detalhe da proposta — a linha das contas tem o rótulo novo e a ajuda", () => {
  const f = ler("src/app/(dashboard)/dashboard/propostas/[id]/proposta-detalhe.tsx");
  assert.match(f, /\{t\.consumo > 0 && <Linha rotulo=\{ROTULO_CONTAS_FIXAS\} ajuda=\{AJUDA_CONTAS_FIXAS\} valor=\{`\$\{formatBRL\(t\.consumo\)\}\/mês`\} \/>\}/);
  // A Linha mostra a ajuda quando a recebe.
  assert.match(f, /\{ajuda && <span className="[^"]*text-muted[^"]*">\{ajuda\}<\/span>\}/);
  assert.doesNotMatch(f, /Consumo estimado/);
});

test("I9-6: rótulos dos documentos — o item das contas usa o rótulo novo e a ajuda", async () => {
  const { buildDefaultLineItems } = await import("./documents.ts");
  const itens = buildDefaultLineItems({ monthlyPrice: 3000, bedrooms: 2, areaM2: 60 });
  const contas = itens.find((i) => i.key === "consumo")!;
  assert.equal(contas.label, ROTULO);
  assert.equal(contas.hint, AJUDA);
  assert.equal(contas.amount, 250, "o valor sugerido não muda");
  assert.doesNotMatch(ler("src/lib/documents.ts"), /label: "Consumo estimado/);
});
