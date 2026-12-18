/*
  E1418 F2 — a vida do pedido (regras puras).
  Roda: node --test --experimental-strip-types src/lib/pedidos/vida-pedido.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DIAS_SEM_RESPOSTA,
  TEXTO_AVISOS_PUBLICADO,
  TEXTO_LIMITE,
  TEXTO_LIMITE_CHEIO,
  contaParaOLimite,
  faseDoPedido,
  podePublicarOutro,
  resumoDoPedido,
  textoDoTravao,
  textoRespostas,
} from "./vida-pedido.ts";

const DIA = 86_400_000;
const HOJE = new Date("2026-12-12T15:00:00Z");
const ha = (d: number) => new Date(HOJE.getTime() - d * DIA).toISOString();

test("VP-1: a fase — ativo, sem resposta (7 dias e 0 respostas), pausado, expirado, concluído", () => {
  assert.equal(DIAS_SEM_RESPOSTA, 7);
  assert.equal(faseDoPedido({ status: "ativo", criadoEm: ha(6), respostas: 0 }, HOJE), "ativo");
  assert.equal(faseDoPedido({ status: "ativo", criadoEm: ha(7), respostas: 0 }, HOJE), "sem_resposta");
  assert.equal(faseDoPedido({ status: "ativo", criadoEm: ha(20), respostas: 1 }, HOJE), "ativo");
  assert.equal(faseDoPedido({ status: "pausado", criadoEm: ha(20), respostas: 0 }, HOJE), "pausado");
  assert.equal(faseDoPedido({ status: "expirado", criadoEm: ha(20), respostas: 3 }, HOJE), "expirado");
  assert.equal(faseDoPedido({ status: "atendido", criadoEm: ha(20), respostas: 3 }, HOJE), "concluido");
  assert.equal(faseDoPedido({ status: "removido_admin", criadoEm: ha(2), respostas: 0 }, HOJE), "fechado");
});

test("VP-2: o limite de 2 — ativos contam; pausados só nos primeiros 7 dias da pausa", () => {
  assert.ok(contaParaOLimite({ status: "ativo" }, HOJE));
  assert.ok(contaParaOLimite({ status: "pausado", pausadoEm: ha(6) }, HOJE));
  assert.ok(!contaParaOLimite({ status: "pausado", pausadoEm: ha(7) }, HOJE));
  assert.ok(!contaParaOLimite({ status: "pausado", pausadoEm: null }, HOJE), "pausa antiga, sem data: não conta");
  assert.ok(!contaParaOLimite({ status: "expirado" }, HOJE));
  assert.ok(!contaParaOLimite({ status: "atendido" }, HOJE));
  assert.ok(podePublicarOutro([{ status: "ativo" }], HOJE));
  assert.ok(!podePublicarOutro([{ status: "ativo" }, { status: "pausado", pausadoEm: ha(2) }], HOJE));
  assert.ok(podePublicarOutro([{ status: "ativo" }, { status: "pausado", pausadoEm: ha(8) }], HOJE));
  assert.equal(TEXTO_LIMITE, "Pode ter até 2 pedidos ativos ao mesmo tempo.");
  assert.match(TEXTO_LIMITE_CHEIO, /^Já tem 2 pedidos\. Para publicar outro, encerre ou conclua um deles\./);
});

test("VP-3: o resumo — cidade com o estado, período com os meses, até quanto, quem vai", () => {
  const r = resumoDoPedido({ cidade: "Uberlândia", uf: "MG", data_inicio: "2026-12-10", prazo_meses: 4, orcamento_mensal: 4100, qtd_ocupantes: 2, pets: true, porte_pet: "pequeno", criancas: false });
  assert.equal(r.cidade, "Uberlândia · MG");
  assert.equal(r.periodo, "10/12 a 10/04 · 4 meses");
  assert.equal(r.ate, "R$ 4.100 por mês");
  assert.equal(r.quemVai, "2 adultos · pet pequeno");
  assert.equal(resumoDoPedido({ cidade: "Uberlândia", uf: "MG", data_inicio: "2027-01-31", prazo_meses: 1, orcamento_mensal: 3200, qtd_ocupantes: 1 }).periodo, "31/01 a 28/02 · 1 mês");
  assert.equal(resumoDoPedido({ cidade: "Goiânia", uf: "GO", data_inicio: "2027-01-05", prazo_meses: 2, orcamento_mensal: 3200, qtd_ocupantes: 1 }).quemVai, "1 adulto");
  assert.equal(resumoDoPedido({ cidade: "Goiânia", uf: "GO", data_inicio: "2027-01-05", prazo_meses: 2, orcamento_mensal: 3200, qtd_ocupantes: 3, criancas: true }).quemVai, "3 pessoas, com crianças");
  assert.equal(resumoDoPedido({ cidade: "Goiânia", uf: null, data_inicio: "2027-01-05", prazo_meses: 2, orcamento_mensal: 3200, qtd_ocupantes: 1 }).cidade, "Goiânia");
});

test("VP-4: os avisos do publicado são o modelo E1415 (sino na hora, e-mail às 9h, mural sem aviso)", () => {
  assert.match(TEXTO_AVISOS_PUBLICADO, /casas que combinam foram avisados no sino/);
  assert.match(TEXTO_AVISOS_PUBLICADO, /resumo das 9h/);
  assert.match(TEXTO_AVISOS_PUBLICADO, /Quem quase combina vê o pedido no mural, sem aviso\./);
  assert.equal(textoRespostas(0), "Ainda sem respostas.");
  assert.equal(textoRespostas(1), "1 proprietário respondeu. As conversas estão em Mensagens, ligadas a este pedido.");
  assert.equal(textoRespostas(2), "2 proprietários responderam. As conversas estão em Mensagens, ligadas a este pedido.");
});

test("VP-5: o que costuma travar — pelos números da cidade, sem culpar a pessoa", () => {
  assert.match(textoDoTravao({ cidade: "Uberlândia", casas: 0, mediana: null, orcamento: 4100 }), /^Em Uberlândia, ainda há poucas casas na Viva\./);
  assert.match(textoDoTravao({ cidade: "Uberlândia", casas: 9, mediana: 5200, orcamento: 4100 }), /^Em Uberlândia, as casas pedem em média acima do seu orçamento\./);
  assert.match(textoDoTravao({ cidade: "Uberlândia", casas: 9, mediana: 3500, orcamento: 4100 }), /^Em Uberlândia, há casas dentro do seu orçamento/);
  for (const t of [textoDoTravao({ cidade: "X", casas: 0, mediana: null, orcamento: 1 }), textoDoTravao({ cidade: "X", casas: 3, mediana: 9, orcamento: 1 })]) {
    assert.match(t, /Não é um erro seu/);
  }
});

// Pista 3 (#4668, A7/V9): a mediana do aluguel, pura; e a fronteira do travão.
test("VP-mediana: a do meio (a de baixo, com número par), ordenada e só com preços válidos", async () => {
  const { medianaDoAluguel } = await import("./vida-pedido.ts");
  assert.equal(medianaDoAluguel([3000, 1000, 2000]), 2000);
  assert.equal(medianaDoAluguel([4000, 1000, 3000, 2000]), 2000);
  assert.equal(medianaDoAluguel([0, Number.NaN, -5, 2500]), 2500);
  assert.equal(medianaDoAluguel([]), null);
});

test("VP-travao-fronteira: a mediana igual ao orçamento ainda é 'dentro do orçamento'", async () => {
  const { textoDoTravao } = await import("./vida-pedido.ts");
  assert.match(textoDoTravao({ cidade: "Uberlândia", casas: 3, mediana: 3000, orcamento: 3000 }), /há casas dentro do seu orçamento/);
  assert.match(textoDoTravao({ cidade: "Uberlândia", casas: 3, mediana: 3001, orcamento: 3000 }), /acima do seu orçamento/);
});

test("VP-limite-positivo: o pausado conta nos primeiros 7 dias, dito pela positiva", () => {
  assert.equal(TEXTO_LIMITE_CHEIO, "Já tem 2 pedidos. Para publicar outro, encerre ou conclua um deles. Um pedido pausado conta nos primeiros 7 dias da pausa.");
});
