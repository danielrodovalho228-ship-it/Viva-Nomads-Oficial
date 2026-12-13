/*
  E1425, fatia 1 — o cartão do dinheiro do Painel do proprietário (a nova forma do Início do dono), DO MÊS corrente.
  Três linhas, com estes nomes exactos: "Total contratado", "Taxa da Viva", "Fica para você". Decisões do coordenador
  (12/12):
   1. A cobrança única da taxa (fechamento) é cobrança real e conta: a linha mostra a parte do mês; até o valor cobrado
      estar gravado (Code 2), a taxa desse contrato é desconhecida ("—" com o motivo), nunca "R$ 0" nem recalculada.
   2. Na renovação, o contratado no mês vem do período combinado (bloco firme) que cobre esse mês.
   3. A limpeza de preparo é única: fica FORA do total do mês.
   4. Contratos encerrados entram com rateio: as noites que tiveram no mês. Cancelados ficam fora.
  Cerca: a Viva não toca no dinheiro do aluguel; o cartão nunca diz "recebido".
  Roda: node --test src/lib/painel/e1425-dinheiro-dono.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { criarBanco } from "../testes/banco-falso.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { formatBRL } from "../utils.ts";
import {
  ROTULOS_DINHEIRO,
  cartaoDoDinheiro,
  contratadoNoMes,
  entraNoCartao,
  extrasMesCongelados,
  noitesNoMes,
  taxaNoMes,
  totalContratadoDoContrato,
  type ContratoParaDinheiro,
} from "./dinheiro-dono.ts";

register("./e1425-harness/loader.mjs", import.meta.url);
const { contratosParaDinheiro, lerCartaoDoDinheiro } = await import("../data/dinheiro-dono.ts");
const { CartaoDinheiro, mesPorExtenso } = await import("../../components/painel/cartao-dinheiro.tsx");

const G = globalThis as { __e1425Sessao?: unknown; __e1425Admin?: unknown };
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));

const JAN = "2027-01";
const FEV = "2027-02";
const MAR = "2027-03";

/** Janeiro e fevereiro de 2027, um bloco de 1 mês cada (meses de calendário), aluguel de 3.000 por mês. */
const contrato = (extra: Partial<ContratoParaDinheiro> = {}): ContratoParaDinheiro => ({
  id: "c1",
  status: "ativo",
  assinadoPelasDuas: true,
  prazoTotalDias: 60,
  blocos: [
    { meses: 1, inicio: "2027-01-01", fim: "2027-01-31", valor: 3000, status: "ativo" },
    { meses: 1, inicio: "2027-02-01", fim: "2027-02-28", valor: 3000, status: "agendado" },
  ],
  proposta: null,
  congeladas: null,
  encerradoEm: null,
  parcelasTaxa: [
    { venceEm: "2027-01-01", taxa: 300 },
    { venceEm: "2027-02-01", taxa: 300 },
  ],
  taxaFechamento: null,
  ...extra,
});

// ── Os nomes ────────────────────────────────────────────────────────────────────────────────────────────────────────

test("os três nomes, exactos", () => {
  assert.deepEqual(ROTULOS_DINHEIRO, { total: "Total contratado", taxa: "Taxa da Viva", fica: "Fica para você" });
});

// ── O contratado no mês ─────────────────────────────────────────────────────────────────────────────────────────────

test("mês inteiro coberto: o valor do mês do bloco (aluguel + outros custos + limpeza do pacote, congelados)", () => {
  const congeladas = { outrosCustosMes: 400, limpezaEstadia: { valorMes: 200 } };
  assert.equal(extrasMesCongelados(congeladas), 600);
  assert.equal(contratadoNoMes(contrato({ congeladas }), JAN), 3600);
  assert.equal(contratadoNoMes(contrato({ congeladas }), FEV), 3600);
  assert.equal(contratadoNoMes(contrato({ congeladas }), MAR), 0, "sem noites no mês, nada");
});

test("contrato assinado antes do congelamento (sem outrosCustosMes): só o aluguel, como foi assinado", () => {
  assert.equal(extrasMesCongelados(null), 0);
  assert.equal(extrasMesCongelados({ limpezaEstadia: null }), 0);
  assert.equal(extrasMesCongelados({ outrosCustosMes: -50, limpezaEstadia: { valorMes: "abc" } }), 0, "lixo não soma");
  assert.equal(contratadoNoMes(contrato(), JAN), 3000);
});

test("decisão 3: com proposta, o total aceite SEM a limpeza de preparo; o resto além do aluguel reparte-se pelos meses", () => {
  const c = contrato({ proposta: { totalContrato: 7450, limpezaUnica: 250 }, congeladas: { outrosCustosMes: 9999 } });
  assert.equal(totalContratadoDoContrato(c), 7200, "7.450 − 250 de preparo");
  assert.equal(contratadoNoMes(c, JAN), 3600, "3.000 + (7.200 − 6.000) ÷ 2 meses");
  assert.equal(totalContratadoDoContrato(contrato({ proposta: { totalContrato: 0 } })), 6000, "proposta sem total não vira R$ 0");
  assert.equal(totalContratadoDoContrato(contrato({ proposta: { totalContrato: 5000 } })), 5000, "sem preparo informado, o total aceite");
  assert.equal(contratadoNoMes(contrato({ proposta: { totalContrato: 5000 } }), JAN), 3000, "total aceite abaixo do aluguel não desconta do mês");
});

test("decisão 2: o mês da renovação usa o período combinado que o cobre (o valor da renovação aceite)", () => {
  const renovado = contrato({ blocos: [contrato().blocos[0], { meses: 1, inicio: "2027-02-01", fim: "2027-02-28", valor: 3400, status: "agendado" }] });
  assert.deepEqual([contratadoNoMes(renovado, JAN), contratadoNoMes(renovado, FEV)], [3000, 3400]);
  for (const status of ["pendente_aceite", "nao_aceito"]) {
    const naoFirme = contrato({ blocos: [contrato().blocos[0], { ...contrato().blocos[1], status }] });
    assert.equal(contratadoNoMes(naoFirme, FEV), 0, `renovação ${status} não é período combinado`);
  }
});

test("blocos de vários meses: o valor do mês é o aluguel do bloco ÷ meses dele (mordida da Pista 3)", () => {
  const c = contrato({ blocos: [{ meses: 3, inicio: "2027-01-01", fim: "2027-03-31", valor: 9000, status: "ativo" }], congeladas: { outrosCustosMes: 300 } });
  assert.deepEqual([contratadoNoMes(c, JAN), contratadoNoMes(c, FEV), contratadoNoMes(c, MAR)], [3300, 3300, 3300]);
});

test("rateio: o mês coberto em parte conta as suas noites (valor do mês × noites ÷ dias do mês)", () => {
  const c = contrato({ blocos: [{ meses: 1, inicio: "2027-01-16", fim: "2027-02-15", valor: 3100, status: "ativo" }] });
  assert.equal(noitesNoMes(c, JAN), 16);
  assert.equal(contratadoNoMes(c, JAN), 1600, "3.100 × 16 ÷ 31");
  assert.equal(contratadoNoMes(c, FEV), 1660.71, "3.100 × 15 ÷ 28");
});

test("contrato em dias: o valor do mês é o aluguel por 30 dias do bloco", () => {
  const c = contrato({ prazoTotalDias: 45, blocos: [{ meses: 2, inicio: "2027-01-01", fim: "2027-02-14", valor: 4500, status: "ativo" }] });
  assert.deepEqual([contratadoNoMes(c, JAN), contratadoNoMes(c, FEV)], [3000, 1500]);
});

test("decisão 4: encerrado a meio do mês conta as noites até a véspera do encerramento; o mês seguinte já não", () => {
  const c = contrato({ status: "encerrado_sem_renovacao", blocos: [{ meses: 3, inicio: "2027-01-01", fim: "2027-03-31", valor: 9000, status: "ativo" }], encerradoEm: "2027-02-15T03:00:00Z" });
  assert.equal(noitesNoMes(c, FEV), 14);
  assert.equal(contratadoNoMes(c, FEV), 1500, "3.000 × 14 ÷ 28");
  assert.equal(noitesNoMes(c, MAR), 0);
  const tarde = contrato({ encerradoEm: "2027-06-01T03:00:00Z" });
  assert.equal(contratadoNoMes(tarde, FEV), 3000, "encerrado depois do fim dos blocos não corta nada");
  assert.equal(contratadoNoMes(contrato({ encerradoEm: "lixo" }), FEV), 3000);
  const semDatas = contrato({ blocos: [{ meses: 1, inicio: null, fim: null, valor: 3000, status: "ativo" }, { meses: 1, inicio: "2027-01", fim: "2027-01-31", valor: 3000, status: "ativo" }] });
  assert.equal(noitesNoMes(semDatas, JAN), 0, "bloco sem período válido não inventa noites");
});

test("entram os contratos assinados pelas duas partes que correram (em vigor, a começar ou encerrados); cancelado fica fora", () => {
  for (const status of ["ativo", "encerrado_sem_renovacao", "concluido", "encerrado_em_acerto"]) assert.equal(entraNoCartao(contrato({ status })), true, status);
  assert.equal(entraNoCartao(contrato({ status: "cancelado" })), false);
  assert.equal(entraNoCartao(contrato({ assinadoPelasDuas: false })), false);
});

// ── A taxa no mês ───────────────────────────────────────────────────────────────────────────────────────────────────

test("taxa mensal: as parcelas que vencem no mês; mês sem parcela é R$ 0 conhecido", () => {
  assert.equal(taxaNoMes(contrato(), JAN), 300);
  assert.equal(taxaNoMes(contrato({ parcelasTaxa: [{ venceEm: "2027-01-01", taxa: 300 }, { venceEm: "2027-01-31", taxa: 10 }] }), JAN), 310);
  assert.equal(taxaNoMes(contrato(), MAR), 0);
});

test("decisão 1: cobrança única sem valor gravado → desconhecida (null), nunca R$ 0 nem recalculada", () => {
  assert.equal(taxaNoMes(contrato({ parcelasTaxa: [], taxaFechamento: null }), JAN), null);
});

test("decisão 1: cobrança única com valor gravado → a parte do mês, pelas noites do contrato no mês", () => {
  const c = contrato({ parcelasTaxa: [], taxaFechamento: 590 });
  assert.deepEqual([taxaNoMes(c, JAN), taxaNoMes(c, FEV), taxaNoMes(c, MAR)], [310, 280, 0], "590 × 31/59 e 590 × 28/59");
  const encerrado = contrato({ parcelasTaxa: [], taxaFechamento: 450, encerradoEm: "2027-02-15T03:00:00Z" });
  assert.deepEqual([taxaNoMes(encerrado, JAN), taxaNoMes(encerrado, FEV)], [310, 140], "45 noites: 31 + 14");
  assert.equal(taxaNoMes(contrato({ parcelasTaxa: [], taxaFechamento: 100, blocos: [] }), JAN), null, "sem noites, sem parte");
});

// ── O cartão ────────────────────────────────────────────────────────────────────────────────────────────────────────

test("sem contrato com noites no mês, o cartão fica vazio (não aparece)", () => {
  assert.deepEqual(cartaoDoDinheiro([], JAN), { estado: "vazio" });
  assert.deepEqual(cartaoDoDinheiro([contrato({ status: "cancelado" })], JAN), { estado: "vazio" });
  assert.deepEqual(cartaoDoDinheiro([contrato()], MAR), { estado: "vazio" }, "o contrato acabou em fevereiro");
});

test("Taxa da Viva soma as cobranças do mês; Fica para você é a diferença", () => {
  const cartao = cartaoDoDinheiro([contrato(), contrato({ id: "c2", parcelasTaxa: [{ venceEm: "2027-01-10", taxa: 150.5 }] })], JAN);
  assert.deepEqual(cartao, { estado: "pronto", mes: JAN, total: 6000, taxa: 450.5, fica: 5549.5, contratos: 2, semCobranca: 0 });
});

test("nenhuma taxa conhecida: a taxa é desconhecida (null, nunca R$ 0) e o Fica para você também", () => {
  assert.deepEqual(cartaoDoDinheiro([contrato({ parcelasTaxa: [] })], JAN), { estado: "pronto", mes: JAN, total: 3000, taxa: null, fica: null, contratos: 1, semCobranca: 1 });
});

test("parte sem valor gravado: a taxa soma o conhecido, conta os que faltam e não calcula o Fica para você", () => {
  const cartao = cartaoDoDinheiro([contrato(), contrato({ id: "c2", parcelasTaxa: [] })], JAN);
  assert.deepEqual(cartao, { estado: "pronto", mes: JAN, total: 6000, taxa: 300, fica: null, contratos: 2, semCobranca: 1 });
});

test("somas sem erro de vírgula flutuante", () => {
  const um = (valor: number, taxa: number) => contrato({ blocos: [{ meses: 1, inicio: "2027-01-01", fim: "2027-01-31", valor, status: "ativo" }], parcelasTaxa: [{ venceEm: "2027-01-01", taxa }] });
  const c = cartaoDoDinheiro([um(0.1, 0.1), um(0.2, 0.2)], JAN);
  assert.deepEqual(c.estado === "pronto" && [c.total, c.taxa, c.fica], [0.3, 0.3, 0]);
  const d = cartaoDoDinheiro([um(0.3, 0.1)], JAN);
  assert.equal(d.estado === "pronto" && d.fica, 0.2, "0,3 − 0,1 = 0,2 (não 0,19999…)");
});

// ── O leitor (fontes reais, banco falso) ────────────────────────────────────────────────────────────────────────────

const DONO = "11111111-1111-4111-8111-111111111111";
const OUTRO = "22222222-2222-4222-8222-222222222222";
const assinado = { assinado_proprietario_em: "2026-12-01T10:00:00Z", assinado_inquilino_em: "2026-12-01T11:00:00Z" };

function bancoBase() {
  return criarBanco({
    properties: [
      { id: "p1", owner_id: DONO, prep_fee: 999, rent: 99999, commission_rate: 0.5 },
      { id: "p2", owner_id: OUTRO, prep_fee: 0 },
    ],
    contratos: [
      { id: "c1", property_id: "p1", status: "ativo", prazo_total_dias: 60, proposta_id: null, pets_regras_congeladas: { outrosCustosMes: 400, limpezaEstadia: { valorMes: 200 } }, encerrado_em: null, ...assinado, comissao_percent: 0.5, comissao_valor: 99999 },
      { id: "c2", property_id: "p1", status: "ativo", prazo_total_dias: 90, proposta_id: "pr1", pets_regras_congeladas: null, encerrado_em: null, ...assinado },
      { id: "c3", property_id: "p1", status: "cancelado", prazo_total_dias: 90, proposta_id: null, pets_regras_congeladas: null, encerrado_em: null, ...assinado },
      { id: "c4", property_id: "p1", status: "ativo", prazo_total_dias: 90, proposta_id: null, pets_regras_congeladas: null, encerrado_em: null, assinado_proprietario_em: "2026-12-01T10:00:00Z", assinado_inquilino_em: null },
      { id: "c5", property_id: "p1", status: "encerrado_sem_renovacao", prazo_total_dias: 90, proposta_id: null, pets_regras_congeladas: null, encerrado_em: "2027-01-17T03:00:00Z", ...assinado },
      { id: "c9", property_id: "p2", status: "ativo", prazo_total_dias: 90, proposta_id: null, pets_regras_congeladas: null, encerrado_em: null, ...assinado },
    ],
    contrato_blocos: [
      { id: "b1", contrato_id: "c1", numero_bloco: 1, meses: 1, inicio: "2027-01-01", fim: "2027-01-31", valor: 3000, status: "ativo" },
      { id: "b2", contrato_id: "c1", numero_bloco: 2, meses: 1, inicio: "2027-02-01", fim: "2027-02-28", valor: 3000, status: "agendado" },
      { id: "b2r", contrato_id: "c1", numero_bloco: 3, meses: 1, inicio: "2027-03-01", fim: "2027-03-31", valor: 3000, status: "nao_aceito" },
      { id: "b3", contrato_id: "c2", numero_bloco: 1, meses: 1, inicio: "2027-01-01", fim: "2027-01-31", valor: 2000, status: "ativo" },
      { id: "b4", contrato_id: "c4", numero_bloco: 1, meses: 1, inicio: "2027-01-01", fim: "2027-01-31", valor: 4000, status: "ativo" },
      { id: "b5", contrato_id: "c5", numero_bloco: 1, meses: 1, inicio: "2027-01-01", fim: "2027-01-31", valor: 3100, status: "ativo" },
      { id: "b9", contrato_id: "c9", numero_bloco: 1, meses: 1, inicio: "2027-01-01", fim: "2027-01-31", valor: 5000, status: "ativo" },
    ],
    propostas: [{ id: "pr1", versao_atual: 2 }],
    proposta_versoes: [
      { proposta_id: "pr1", versao: 1, total_contrato: 1, limpeza_unica: 0 },
      { proposta_id: "pr1", versao: 2, total_contrato: 2450, limpeza_unica: 150 },
      { proposta_id: "pr1", versao: 3, total_contrato: 8888, limpeza_unica: 0 },
    ],
    cobranca_mensal_parcelas: [
      { contrato_id: "c1", numero: 1, vence_em: "2027-01-01", taxa_viva: 300 },
      { contrato_id: "c1", numero: 2, vence_em: "2027-02-01", taxa_viva: 300 },
      { contrato_id: "c2", numero: 1, vence_em: "2027-01-01", taxa_viva: 200 },
      { contrato_id: "c5", numero: 1, vence_em: "2027-01-01", taxa_viva: 310 },
      { contrato_id: "c9", numero: 1, vence_em: "2027-01-01", taxa_viva: 777 },
    ],
  });
}

const sessao = (id: string | null) => ({ auth: { getUser: async () => ({ data: { user: id ? { id } : null }, error: null }) } });

test("leitor: só os contratos do dono que correram, das fontes congeladas e das cobranças reais (nunca o imóvel de hoje)", async () => {
  const lidos = await contratosParaDinheiro(bancoBase().admin as never, DONO);
  assert.deepEqual(lidos.map((c) => c.id).sort(), ["c1", "c2", "c4", "c5"], "o cancelado e o contrato de outro dono ficam de fora");
  assert.equal(lidos.find((c) => c.id === "c4")!.assinadoPelasDuas, false, "só o dono assinou");
  assert.deepEqual(lidos.find((c) => c.id === "c2")!.proposta, { totalContrato: 2450, limpezaUnica: 150 }, "a versão ATUAL da proposta");
  assert.equal(lidos.find((c) => c.id === "c5")!.encerradoEm, "2027-01-17T03:00:00Z");
  assert.deepEqual(lidos.find((c) => c.id === "c1")!.parcelasTaxa, [{ venceEm: "2027-01-01", taxa: 300 }, { venceEm: "2027-02-01", taxa: 300 }]);
  assert.ok(lidos.every((c) => c.taxaFechamento === null), "a cobrança única ainda não tem valor gravado");
  // c1: 3.000 + 600; c2: 2.000 + (2.450 − 150 − 2.000); c5: 3.100 × 16 ÷ 31 (encerrado no dia 17).
  assert.deepEqual(cartaoDoDinheiro(lidos, JAN), { estado: "pronto", mes: JAN, total: 3600 + 2300 + 1600, taxa: 810, fica: 7500 - 810, contratos: 3, semCobranca: 0 });
  assert.deepEqual(cartaoDoDinheiro(lidos, MAR), { estado: "vazio" }, "a renovação recusada de março não conta");
});

test("leitor: dono sem imóvel não pede contratos; falha de qualquer leitura LANÇA (nunca vira 'R$ 0')", async () => {
  const b = bancoBase();
  b.falhas.add("contratos:select");
  assert.deepEqual(await contratosParaDinheiro(b.admin as never, "33333333-3333-4333-8333-333333333333"), [], "sem imóvel, nem chega a pedir contratos");
  for (const tabela of ["properties", "contratos", "contrato_blocos", "propostas", "proposta_versoes", "cobranca_mensal_parcelas"]) {
    const f = bancoBase();
    f.falhas.add(`${tabela}:select`);
    await assert.rejects(contratosParaDinheiro(f.admin as never, DONO), /cartão do dinheiro/, tabela);
  }
});

test("lerCartaoDoDinheiro: o mês é o de Brasília; a sessão diz quem é o dono; sem sessão, vazio; falha → lança", async () => {
  const b = bancoBase();
  G.__e1425Admin = b.admin;
  G.__e1425Sessao = sessao(DONO);
  const ultimaNoiteDeJaneiro = new Date("2027-02-01T02:00:00Z");
  const jan = await lerCartaoDoDinheiro(ultimaNoiteDeJaneiro);
  assert.equal(jan.estado === "pronto" && jan.mes, JAN, "23h de 31/01 em Brasília ainda é janeiro");
  const fev = await lerCartaoDoDinheiro(new Date("2027-02-10T15:00:00Z"));
  assert.deepEqual(fev.estado === "pronto" && [fev.mes, fev.total], [FEV, 3600]);
  G.__e1425Sessao = sessao(OUTRO);
  const outro = await lerCartaoDoDinheiro(ultimaNoiteDeJaneiro);
  assert.equal(outro.estado === "pronto" && outro.total, 5000, "o outro dono vê só o dele");
  G.__e1425Sessao = sessao(null);
  assert.deepEqual(await lerCartaoDoDinheiro(ultimaNoiteDeJaneiro), { estado: "vazio" });
  G.__e1425Sessao = sessao(DONO);
  b.falhas.add("cobranca_mensal_parcelas:select");
  await assert.rejects(lerCartaoDoDinheiro(ultimaNoiteDeJaneiro));
  G.__e1425Admin = null;
  await assert.rejects(lerCartaoDoDinheiro(ultimaNoiteDeJaneiro), "sem cliente de serviço não há leitura (nunca 'vazio')");
});

test("cerca: o leitor não lê a escada de percentagens, a taxa do contrato nem o preço/limpeza do imóvel de hoje", () => {
  const fonte = ler("lib/data/dinheiro-dono.ts") + ler("lib/painel/dinheiro-dono.ts");
  for (const proibido of ["taxa-matriz", "comissao_percent", "comissao_valor", "commission", "prep_fee", "rent", "taxaDaFaixa", "escada"]) assert.ok(!new RegExp(`\\b${proibido}\\b`).test(fonte), proibido);
  assert.match(fonte, /cobranca_mensal_parcelas/);
  assert.match(fonte, /taxa_viva/);
  assert.match(fonte, /const TAXA_FECHAMENTO_GRAVADA: number \| null = null;/, "até a Code 2 gravar o valor, nenhum valor inventado");
});

// ── O cartão desenhado ──────────────────────────────────────────────────────────────────────────────────────────────

const desenhar = (cartao: Parameters<typeof CartaoDinheiro>[0]["cartao"]) => renderToStaticMarkup(h(CartaoDinheiro, { cartao }));
const linha = (html: string, id: string) => html.match(new RegExp(`data-testid="${id}"[^>]*>(.*?)</div>`))?.[1] ?? "";

test("desenho: o mês no título e as três linhas, nesta ordem, com os nomes exactos e os valores em reais", () => {
  assert.equal(mesPorExtenso("2027-01"), "janeiro de 2027");
  assert.equal(mesPorExtenso("2026-12"), "dezembro de 2026");
  const html = desenhar({ estado: "pronto", mes: JAN, total: 12000, taxa: 750.5, fica: 11249.5, contratos: 2, semCobranca: 0 });
  assert.match(html, /janeiro de 2027/);
  const i = [ROTULOS_DINHEIRO.total, ROTULOS_DINHEIRO.taxa, ROTULOS_DINHEIRO.fica].map((r) => html.indexOf(`>${r}<`));
  assert.ok(i.every((x) => x > -1) && i[0] < i[1] && i[1] < i[2], html);
  assert.ok(linha(html, "dinheiro-total").includes(formatBRL(12000)));
  assert.ok(linha(html, "dinheiro-taxa").includes(formatBRL(750.5)));
  assert.ok(linha(html, "dinheiro-fica").includes(formatBRL(11249.5)));
  assert.match(html, /data-testid="cartao-dinheiro"/);
  assert.match(html, /href="\/dashboard\/contratos"/);
  assert.match(html, /limpeza de preparo/i, "a nota diz que o preparo fica fora");
});

test("desenho: taxa desconhecida e Fica não calculado aparecem como '—', com o porquê (nunca R$ 0)", () => {
  const html = desenhar({ estado: "pronto", mes: JAN, total: 6000, taxa: null, fica: null, contratos: 1, semCobranca: 1 });
  assert.ok(linha(html, "dinheiro-taxa").includes("—"));
  assert.ok(linha(html, "dinheiro-fica").includes("—"));
  assert.ok(!linha(html, "dinheiro-taxa").includes("R$"));
  assert.match(html, /data-testid="dinheiro-sem-cobranca"/);
  assert.match(html, /valor da cobrança gravado/);
});

test("desenho: parte sem valor gravado mostra o conhecido e quantos faltam", () => {
  const html = desenhar({ estado: "pronto", mes: JAN, total: 12000, taxa: 300, fica: null, contratos: 2, semCobranca: 1 });
  assert.ok(linha(html, "dinheiro-taxa").includes(formatBRL(300)));
  assert.ok(linha(html, "dinheiro-fica").includes("—"));
  assert.match(html, /1 de 2 contratos/);
});

test("desenho: sem leitura, '—' nas três linhas e o aviso; vazio não desenha nada", () => {
  const html = desenhar({ estado: "sem_leitura" });
  for (const id of ["dinheiro-total", "dinheiro-taxa", "dinheiro-fica"]) assert.ok(linha(html, id).includes("—") && !linha(html, id).includes("R$"), id);
  assert.match(html, /role="status"/);
  assert.equal(desenhar({ estado: "vazio" }), "");
});

test("cerca: nada no cartão diz 'recebido' (a Viva não toca no aluguel; só uma confirmação registada diria isso)", () => {
  const fonte = ler("components/painel/cartao-dinheiro.tsx");
  assert.ok(!/receb/i.test(fonte), "o cartão não fala em receber");
  for (const c of [{ estado: "pronto", mes: JAN, total: 1, taxa: 0, fica: 1, contratos: 1, semCobranca: 0 }, { estado: "pronto", mes: JAN, total: 1, taxa: null, fica: null, contratos: 1, semCobranca: 1 }, { estado: "sem_leitura" }] as const)
    assert.ok(!/receb/i.test(desenhar(c)));
});

// ── O Início do dono ────────────────────────────────────────────────────────────────────────────────────────────────

test("o cartão mora no Início do dono (não num ecrã novo nem na Conta), lido no servidor só para quem tem imóvel", () => {
  const dados = ler("app/(dashboard)/dashboard/inicio-dados.tsx");
  assert.match(dados, /imoveisDono\.length\s*\?\s*comLimite\(lerCartaoDoDinheiro\(agora\)/);
  assert.match(dados, /\.catch\(\(\): CartaoDoDinheiro => \(\{ estado: "sem_leitura" \}\)\)/, "a falha vira 'sem leitura', nunca 'vazio'");
  assert.match(dados, /hoje,\s*dinheiro,/, "o cartão lido segue para o Início do dono");
  assert.match(ler("components/painel/inicio-dono.tsx"), /<CartaoDinheiro cartao=\{dinheiro\} \/>/);
  assert.match(ler("app/(dashboard)/dashboard/visao-geral-client.tsx"), /dinheiro=\{inicioDono\.dinheiro\}/);
});
