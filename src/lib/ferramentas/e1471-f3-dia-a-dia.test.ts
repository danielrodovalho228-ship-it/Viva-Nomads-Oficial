/*
  E1471, fatia 3 (ordem do Gerente de 12/12/2026, mockups aprovados pelo Daniel): as ferramentas do dia a dia.
   - Ganhos com o gráfico de 6 meses, dos pagamentos registrados nos contratos da própria conta;
   - a agenda com o aviso do link novo do calendário (E2411) à vista, também com um imóvel só;
   - recibos: um por pagamento confirmado, dito na tela;
   - o resumo do mês com o gráfico do ano (dos recibos da conta), o mês escolhido marcado.
  Regra que não muda: os gráficos desenham-se dos números reais da conta, nunca de médias de outros.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { seisMesesDeGanhos, anoDosRecibos, AVISO_LINK_NA_AGENDA, UM_RECIBO_POR_PAGAMENTO, aSeguir, chamadosDoMes, type ContratoDoMes } from "./dia-a-dia.ts";
import { prazoManutencao } from "../../config/atendimento.ts";
import { informeAnual, type Recibo } from "../recibos/regras.ts";
import { AVISO_ANTES_DE_GERAR } from "../calendario/outro-link.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");
const pg = (tipo: string, valor: number, dataPagamento: string) => ({ tipo, valor, dataPagamento });

test("G1 Ganhos: os 6 meses até o corrente, dos aluguéis registrados (sem caução, sem contrato cancelado), meses vazios à vista", () => {
  const contratos = [
    { status: "ativo", pagamentos: [pg("aluguel", 3000, "2026-12-05"), pg("aluguel", 1500, "2026-10-02"), pg("aluguel", 1500, "2026-10-20"), pg("caucao", 6000, "2026-11-01"), pg("aluguel", 999, "2026-06-30")] },
    { status: "cancelado", pagamentos: [pg("aluguel", 2000, "2026-09-10")] },
    { status: "encerrado", pagamentos: [pg("aluguel", 800, "2026-08-15")] },
  ];
  const m = seisMesesDeGanhos(contratos, "2026-12-12");
  assert.deepEqual(m.map((x) => x.mes), ["2026-07", "2026-08", "2026-09", "2026-10", "2026-11", "2026-12"]);
  assert.deepEqual(m.map((x) => x.rotulo), ["jul", "ago", "set", "out", "nov", "dez"]);
  assert.deepEqual(m.map((x) => x.valor), [0, 800, 0, 3000, 0, 3000]);
  assert.deepEqual(m.map((x) => x.vazio), [true, false, true, false, true, false]);
  // Na virada do ano, os meses atravessam dezembro.
  assert.deepEqual(seisMesesDeGanhos([], "2027-02-03").map((x) => x.mes), ["2026-09", "2026-10", "2026-11", "2026-12", "2027-01", "2027-02"]);
  assert.ok(seisMesesDeGanhos([], "2027-02-03").every((x) => x.vazio && x.valor === 0));
});

test("G2 a tela de Ganhos desenha os 6 meses da conta; sem os contratos lidos, diz que não leu (nunca R$ 0)", () => {
  const t = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/ganhos/page.tsx"));
  assert.match(t, /seisMesesDeGanhos\(/);
  assert.match(t, /<GraficoMeses[^>]*testid="ganhos-seis-meses"/);
  assert.match(t, /data-testid="ganhos-seis-meses-indisponivel"/);
  assert.match(t, /getMeusContratos\(\{ exigir: true \}\)/);
  const g = ler("src/components/ferramentas/graficos.tsx");
  assert.match(g, /export function GraficoMeses\(/);
  assert.match(g, /data-vazio=\{m\.vazio \? "sim" : "nao"\}/);
});

const rec = (over: Partial<Recibo>): Recibo => ({
  id: Math.random().toString(36).slice(2),
  tipo: "recibo_aluguel",
  numero: "R-1",
  valor: 1000,
  data: "2026-03-10",
  pagador: { nome: "Ana", doc: null },
  recebedor: { nome: "Dono", doc: null },
  contratoId: null,
  imovelId: null,
  imovelTitulo: "Casa",
  periodoInicio: null,
  periodoFim: null,
  anulado: false,
  ...over,
});

test("R1 o gráfico do ano do resumo: 12 meses dos recibos que contam (sem caução, sem anulado), soma = informe anual", () => {
  const recibos = [
    rec({ valor: 1000, data: "2026-03-10" }),
    rec({ valor: 500.5, data: "2026-03-25", pagador: { nome: "Bia", doc: null } }),
    rec({ valor: 2000, data: "2026-07-01" }),
    rec({ valor: 9999, data: "2026-07-02", anulado: true }),
    rec({ valor: 4000, data: "2026-07-03", tipo: "comprovante_caucao" }),
    rec({ valor: 777, data: "2025-12-31" }),
  ];
  const a = anoDosRecibos(recibos, 2026);
  assert.equal(a.length, 12);
  assert.deepEqual(a.map((x) => x.mes), ["01", "02", "03", "04", "05", "06", "07", "08", "09", "10", "11", "12"].map((m) => `2026-${m}`));
  assert.equal(a[2].valor, 1500.5);
  assert.equal(a[6].valor, 2000);
  assert.equal(a.filter((x) => !x.vazio).length, 2);
  assert.equal(Math.round(a.reduce((s, x) => s + x.valor, 0) * 100), Math.round(informeAnual(recibos, 2026).total * 100));
});

test("R2 Recibos: o resumo do mês ganha o gráfico do ano (o mês escolhido marcado, cada mês abre o seu) e diz um recibo por pagamento", () => {
  const t = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/recibos/page.tsx"));
  assert.match(t, /anoDosRecibos\(doImovel, ano\)/);
  assert.match(t, /<GraficoMeses[^>]*testid="recibos-ano"[^>]*destaque=\{mes\}/);
  // ASSERÇÃO ALTERADA (Pista 4, ronda 7: o gráfico mora agora no bloco #resumo da tela 8; cada mês abre o seu resumo nessa âncora).
  assert.match(t, /hrefDoMes=\{\(m\) => `\?mes=\$\{m\}\$\{qsImovel\}#resumo`\}/);
  assert.match(t, /data-testid="recibos-um-por-pagamento"[^>]*>\s*\{UM_RECIBO_POR_PAGAMENTO\}/);
  assert.match(UM_RECIBO_POR_PAGAMENTO, /cada pagamento confirmado/i);
});

test("A1 Agenda: com um imóvel só, o cartão do calendário (com o aviso do link novo) aparece sem escolher; sem escolha, o aviso também", () => {
  const c = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/agenda/agenda-client.tsx"));
  assert.match(c, /imoveis\.length === 1 \? imoveis\[0\]\.id : ""/);
  assert.match(c, /\{AVISO_LINK_NA_AGENDA\}/);
  assert.match(AVISO_LINK_NA_AGENDA, /o antigo deixa de funcionar/);
  // O cartão de exportação continua com o aviso antes de gerar e a mensagem depois (E2411).
  const e = ler("src/components/property/exportar-calendario.tsx");
  assert.match(e, /\{AVISO_ANTES_DE_GERAR\}/);
  assert.match(e, /mensagemDoOutroLink\(r\)/);
  assert.match(AVISO_ANTES_DE_GERAR, /deixa de funcionar/);
});

// Cura da Pista 3 (#4674, mordida em 3eb51a8b): os dois mutantes vivos de dia-a-dia.ts.
test("G3 F7: um mês com R$ 1 registrado não é mês vazio — vazio é só o mês sem nada", () => {
  const m = seisMesesDeGanhos([{ status: "ativo", pagamentos: [pg("aluguel", 1, "2026-11-10")] }], "2026-12-12");
  assert.equal(m[4].mes, "2026-11");
  assert.equal(m[4].valor, 1);
  assert.equal(m[4].vazio, false);
  assert.equal(m[5].vazio, true);
});

test("G4 F8: um pagamento negativo (estorno lançado com sinal) não soma nem desconta nos Ganhos", () => {
  const m = seisMesesDeGanhos([{ status: "ativo", pagamentos: [pg("aluguel", 3000, "2026-12-05"), pg("aluguel", -3000, "2026-12-06"), pg("aluguel", -500, "2026-11-02")] }], "2026-12-12");
  assert.equal(m[5].valor, 3000);
  assert.equal(m[4].valor, 0);
  assert.equal(m[4].vazio, true);
});

// Cura do veredito da Pista 3 (#4674 @49c5c549): as guardas dos quatro comportamentos novos que os mutantes G11, G5,
// G10 e G12 deixavam passar.
test("G11 o Resumo conta o chamado no mês de Brasília (−3 h), não no de UTC", () => {
  // 30/11 às 22h em Brasília = 2026-12-01T01:00Z.
  const ordens = [{ priority: "media" as const, status: "aberto", openedAt: "2026-12-01T01:00:00Z" }];
  assert.equal(chamadosDoMes(ordens, "2026-11").total, 1);
  assert.equal(chamadosDoMes(ordens, "2026-12").total, 0);
});

test("G5 'A seguir' inclui o bloco que começa hoje e ainda não tem aluguel registrado", () => {
  const k: ContratoDoMes = {
    id: "k1",
    propertyId: "p1",
    propertyTitle: "Casa A",
    status: "ativo",
    blocos: [{ id: "b1", inicio: "2026-12-13", fim: "2027-01-12", valor: 3200 }],
    pagamentos: [],
  };
  assert.deepEqual(aSeguir([k], "2026-12-13T15:00:00Z"), [{ contratoId: "k1", titulo: "Casa A", data: "2026-12-13", valor: 3200 }]);
});

test("G10 a resposta exatamente no fim do prazo conta como no prazo", () => {
  const openedAt = "2026-12-10T12:00:00Z";
  const noLimite = prazoManutencao("media", new Date(openedAt)).toISOString();
  const r = chamadosDoMes([{ priority: "media", status: "respondido", openedAt, firstResponseAt: noLimite }], "2026-12");
  assert.equal(r.respondidos, 1);
  assert.equal(r.noPrazo, 1);
});

test("G12 o tempo médio de resposta é arredondado a uma casa (1 h e 2,3 h → 1,7 h; truncado daria 1,6)", () => {
  const openedAt = "2026-12-10T12:00:00Z";
  const r = chamadosDoMes(
    [
      { priority: "media", status: "respondido", openedAt, firstResponseAt: "2026-12-10T13:00:00Z" },
      { priority: "media", status: "respondido", openedAt, firstResponseAt: "2026-12-10T14:18:00Z" },
    ],
    "2026-12",
  );
  assert.equal(r.tempoMedioH, 1.7);
});
