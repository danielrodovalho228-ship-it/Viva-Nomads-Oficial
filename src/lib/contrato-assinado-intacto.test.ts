/*
  Gerente (16/12, #4824): "um contrato assinado antes da fusão continua a gerar exatamente o mesmo texto e o mesmo hash".
  As linhas e os hashes abaixo foram tirados da main antes da varredura das formas proibidas (4ee4453b7) e ficam
  congelados: qualquer mudança no texto do resumo assinado, com qualquer peça (início, pets, valor pet, limpeza,
  total por mês, contrato anterior ao total), ou nas variantes já assinadas (data em ISO, dia em UTC, sem a linha
  "Início da estadia"), reprova aqui. Mudar o texto de um contrato é um PR à parte, que o coordenador lê.
  Roda: node --test src/lib/contrato-assinado-intacto.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { compararHashComResumo, hashResumo, linhasParaHash, resumoContrato, type DadosResumo } from "./contrato-assinar.ts";

const MINIMO: DadosResumo = { contratoId: "c1", imovel: "Studio Centro", aluguelMensal: 2500, prazoDias: 90, ocupantes: 1, criadoEm: "2026-10-13" };

const COMPLETO: DadosResumo = {
  contratoId: "7f3a9c21",
  imovel: "Apartamento 2 quartos — Pinheiros",
  aluguelMensal: 4850.5,
  prazoDias: 120,
  ocupantes: 2,
  criadoEm: "2026-11-02T01:30:00Z",
  inicioEstadia: "2026-11-10",
  petsRegras: { especies: ["cao", "gato"], porteMax: "M", qtdMax: 2, reforcoCaucao: 0, valorPet: 500, valorPetTipo: "reembolsavel", regrasCondominio: "" },
  qtdPetsCandidatura: 1,
  limpezaEstadia: { porMes: 2, inclui: "faxina geral e troca de roupa de cama", valorMes: 300 },
  outrosCustosMes: 900,
};

const LINHAS_COMPLETO = [
  "MINUTA DE TESTE — sem validade",
  "Contrato 7f3a9c21",
  "Imóvel: Apartamento 2 quartos — Pinheiros",
  "Valor mensal: R$ 4.850,50",
  "Início da estadia: 10/11/2026",
  "Prazo total: 120 dias",
  "Ocupantes: 2",
  "Pets — Aceita: cão e gato; Porte máximo: médio (até 25 kg); Até 2 animais",
  "Valor pet: Caução pet R$ 500,00 — devolvida no fim",
  "Limpeza durante a estadia — 2 limpezas por mês (faxina geral e troca de roupa de cama) — R$ 300,00 por mês",
  "Total por mês: R$ 6.050,50",
  "Registrado em: 01/11/2026",
];

test("resumo mínimo assinado: mesmo texto e mesmo hash", () => {
  const l = resumoContrato(MINIMO);
  assert.deepEqual(l, [
    "MINUTA DE TESTE — sem validade",
    "Contrato c1",
    "Imóvel: Studio Centro",
    "Valor mensal: R$ 2.500,00",
    "Prazo total: 90 dias",
    "Ocupantes: 1",
    "Registrado em: 13/10/2026",
  ]);
  assert.equal(hashResumo(l), "d0caf7145b8a3c8060b228886775e1c72a2524c225a51129d37ed3327862ca51");
});

test("resumo com todas as peças: mesmo texto e mesmo hash", () => {
  const l = resumoContrato(COMPLETO);
  assert.deepEqual(l, LINHAS_COMPLETO);
  assert.equal(hashResumo(l), "6937f4f6ae5eb7a0f6b83e0504f83f8e43e96c15e562129185d60b8fd9f01ab6");
});

test("contrato assinado antes do \"Total por mês\": mesmo texto (sem a linha) e mesmo hash", () => {
  const l = resumoContrato({ ...COMPLETO, semTotalMes: true });
  assert.deepEqual(l, LINHAS_COMPLETO.filter((x) => !x.startsWith("Total por mês")));
  assert.equal(hashResumo(l), "9d55cc8aaf03e0b7e86b2d5d29ec6f34b64acb1ea8a26eb90a5b10dd54c74187");
});

test("os textos antigos já assinados continuam a ser reconhecidos pelo mesmo hash", () => {
  const l = resumoContrato(COMPLETO);
  const antigos: Array<[string, string]> = [
    ["aeeb1b11d950cc8420f4a90eb2c1a783a01a57987a8cd962e5f2a2e86bbbc30f", "confere com o resumo atual — mesmo conteúdo, data registrada no formato anterior"],
    ["dca53c5539bccb6508d3d2b3702c005444d4b19220457baba6e3d78739b95b3a", "confere com o resumo atual — assinado antes de a linha “Início da estadia” entrar no resumo"],
    ["526f02ab1edb9aacfc203d3e0e882263891d9c9c22f09fd0db358f560a7babc6", "confere com o resumo atual — data registrada no formato anterior (UTC) e assinado antes de a linha “Início da estadia” entrar no resumo"],
    ["1f73664017b34cefafa02a77e28170eb508891c18619a2851ff0466951828c5c", "confere com o resumo atual — mesmo conteúdo, data registrada no formato anterior (UTC)"],
  ];
  for (const [h, texto] of antigos) {
    assert.deepEqual(compararHashComResumo(l, h, COMPLETO.criadoEm), { estado: "variante", texto }, h);
    // Quem assina depois da outra parte assina o mesmo texto que ela.
    assert.equal(hashResumo(linhasParaHash(l, h, COMPLETO.criadoEm)), h, h);
  }
});
