/*
  E1471, fatia 3 — conformidade com o mockup (Pista 4, ronda 7: telas 5 a 8, celular e computador).
   - Tela 5, Ganhos: o mês por casa ("Este mês: R$ X seus"), a caução como garantia (não ganho), "A seguir",
     "Ver o resumo do mês" e a nota do caminho único.
   - Tela 6, Agenda e calendário: visitas a verde, dias ocupados a azul, ponto vermelho no que pede decisão,
     "Esta semana" e o cartão "O seu calendário, ligado".
   - Tela 7, Recibos e documentos: a lista com "Baixar" e o cartão "Os seus dados fiscais".
   - Tela 8, Resumo do mês: o bloco com a âncora #resumo, só com os números que têm fonte real.
  Regras que não mudam: o pagamento vai direto do morador ao proprietário (a Viva não recebe o aluguel nem guarda a
  caução); os números saem da conta; leitura que falha diz que não leu.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { aSeguir, chamadosDoMes, estaSemana, mesDosGanhos, nomeDoMes, noitesOcupadas, precisaDeDecisao, subtituloDoMes } from "./dia-a-dia.ts";
import type { ItemAgenda } from "../agenda.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const GANHOS = "src/app/(dashboard)/dashboard/ganhos/page.tsx";
const AGENDA = "src/app/(dashboard)/dashboard/agenda/page.tsx";
const AGENDA_CLIENTE = "src/app/(dashboard)/dashboard/agenda/agenda-client.tsx";
const RECIBOS = "src/app/(dashboard)/dashboard/recibos/page.tsx";

const pg = (tipo: string, valor: number, dataPagamento: string, blocoId: string | null = null) => ({ tipo, valor, dataPagamento, blocoId });
const bloco = (id: string, inicio: string, fim: string, valor = 3000) => ({ id, inicio, fim, valor });

/* ── Tela 5: Ganhos ── */

test("C1 o mês dos Ganhos: o aluguel registrado no mês, casa a casa; caução e contrato cancelado fora", () => {
  const contratos = [
    { id: "c1", propertyId: "p1", propertyTitle: "Casa Tibery", status: "ativo", blocos: [], pagamentos: [pg("aluguel", 3690, "2026-12-05"), pg("caucao", 7380, "2026-12-05"), pg("aluguel", 3690, "2026-11-05")], caucao: { chave: "recebida", valor: 7380 } },
    { id: "c2", propertyId: "p2", propertyTitle: "Casa Centro", status: "ativo", blocos: [], pagamentos: [pg("aluguel", 2000, "2026-12-01"), pg("aluguel", 1150, "2026-12-11")], caucao: { chave: "a_receber", valor: 4000 } },
    { id: "c3", propertyId: "p1", propertyTitle: "Casa Tibery", status: "encerrado", blocos: [], pagamentos: [pg("aluguel", 500, "2026-12-02")], caucao: { chave: "devolvida", valor: 1000 } },
    { id: "c4", propertyId: "p3", propertyTitle: "Casa Sul", status: "cancelado", blocos: [], pagamentos: [pg("aluguel", 9999, "2026-12-03")], caucao: { chave: "recebida", valor: 9999 } },
  ];
  const m = mesDosGanhos(contratos, "2026-12-13");
  assert.equal(m.mes, "2026-12");
  assert.equal(m.total, 7340);
  assert.deepEqual(m.casas, [
    { propertyId: "p1", titulo: "Casa Tibery", valor: 4190 },
    { propertyId: "p2", titulo: "Casa Centro", valor: 3150 },
  ]);
  // A caução é garantia, em custódia do proprietário: só a recebida (não a por receber, nem a devolvida, nem a de contrato cancelado).
  assert.equal(m.caucoesEmCustodia, 7380);
  assert.equal(m.contratosComCaucao, 1);
});

test("C2 o subtítulo do mês diz o mês e quantas casas — e nunca que o pagamento entra na Viva", () => {
  assert.equal(nomeDoMes("2026-12"), "Dezembro");
  assert.equal(nomeDoMes("2027-01"), "Janeiro");
  assert.match(subtituloDoMes("2026-12", 3), /^Dezembro, nas 3 casas\./);
  assert.match(subtituloDoMes("2026-12", 1), /^Dezembro, na 1 casa\./);
  assert.match(subtituloDoMes("2026-12", 0), /^Dezembro:/);
  for (const n of [0, 1, 3]) {
    assert.match(subtituloDoMes("2026-12", n), /direto do morador para você/);
    assert.doesNotMatch(subtituloDoMes("2026-12", n), /entra na Viva/);
  }
});

test("C3 'A seguir': os próximos blocos ainda sem aluguel registrado, do mais perto ao mais longe", () => {
  const contratos = [
    { id: "c1", propertyId: "p1", propertyTitle: "Casa Tibery", status: "ativo", blocos: [bloco("b1", "2026-11-10", "2026-12-09"), bloco("b2", "2027-01-10", "2027-02-09", 3690)], pagamentos: [pg("aluguel", 3000, "2026-11-10", "b1")], caucao: null },
    { id: "c2", propertyId: "p2", propertyTitle: "Casa Centro", status: "ativo", blocos: [bloco("b3", "2026-12-20", "2027-01-19", 3150), bloco("b4", "2026-12-15", "2027-01-14", 1)], pagamentos: [pg("aluguel", 1, "2026-12-01", "b4")], caucao: null },
    { id: "c3", propertyId: "p3", propertyTitle: "Casa Sul", status: "cancelado", blocos: [bloco("b5", "2026-12-16", "2027-01-15")], pagamentos: [], caucao: null },
  ];
  assert.deepEqual(aSeguir(contratos, "2026-12-13"), [
    { contratoId: "c2", titulo: "Casa Centro", data: "2026-12-20", valor: 3150 },
    { contratoId: "c1", titulo: "Casa Tibery", data: "2027-01-10", valor: 3690 },
  ]);
  assert.equal(aSeguir(contratos, "2026-12-13", 1).length, 1);
});

test("C4 a tela de Ganhos segue o mockup: subtítulo do mês, o pill, a lista por casa, a caução como garantia, A seguir, o resumo, o caminho único", () => {
  const t = ler(GANHOS);
  assert.match(t, /subtituloDoMes\(/);
  assert.match(t, /data-testid="ganhos-este-mes"[\s\S]*Este mês: \{formatBRL\([^)]*\)\} seus/);
  assert.match(t, /data-testid="ganhos-casas"/);
  assert.match(t, /data-testid="ganhos-caucoes"/);
  assert.match(t, /garantia/);
  assert.match(t, /title="A seguir"[^>]*data-testid="ganhos-a-seguir"/);
  assert.match(t, /href="\/dashboard\/recibos#resumo"[\s\S]{0,200}Ver o resumo do mês/);
  assert.match(t, /data-testid="ganhos-caminho-unico"/);
  // A ordem do mockup: o mês e as casas, depois os 6 meses, depois "A seguir".
  assert.ok(t.indexOf('data-testid="ganhos-casas"') < t.indexOf('testid="ganhos-seis-meses"'));
  assert.ok(t.indexOf('testid="ganhos-seis-meses"') < t.indexOf('data-testid="ganhos-a-seguir"'));
  // Leitura que falha: diz que não leu, nunca R$ 0.
  assert.match(t, /data-testid="ganhos-mes-indisponivel"/);
  assert.doesNotMatch(t, /entra na Viva|guardadas na Viva/);
});

/* ── Tela 6: Agenda e calendário ── */

const item = (p: Partial<ItemAgenda> & Pick<ItemAgenda, "tipo" | "quando">): ItemAgenda => ({ id: p.quando + p.tipo, propertyId: "p1", imovel: "Casa", href: null, ...p });

test("C5 'Esta semana': de hoje a 6 dias, em ordem; e o ponto vermelho só na visita que espera a sua decisão", () => {
  const itens = [item({ tipo: "visita", quando: "2026-12-14T15:00:00-03:00", status: "pedido" }), item({ tipo: "entrada", quando: "2026-12-13" }), item({ tipo: "saida", quando: "2026-12-20" }), item({ tipo: "visita", quando: "2026-12-12T10:00:00-03:00" }), item({ tipo: "bloqueio", quando: "2026-12-19", ate: "2026-12-22" })];
  assert.deepEqual(estaSemana(itens, "2026-12-13").map((i) => i.quando.slice(0, 10)), ["2026-12-13", "2026-12-14", "2026-12-19"]);
  assert.equal(precisaDeDecisao(itens[0]), true);
  assert.equal(precisaDeDecisao(item({ tipo: "visita", quando: "2026-12-14", status: "confirmado" })), false);
  assert.equal(precisaDeDecisao(item({ tipo: "entrada", quando: "2026-12-14", status: "pedido" })), false);
});

test("C6 a Agenda segue o mockup: 'Agenda e calendário', visitas a verde, ocupados a azul, ponto vermelho, Esta semana, o calendário ligado", () => {
  const p = ler(AGENDA);
  // O proprietário vê "Agenda e calendário"; a moradora segue com "Agenda" (E410: a Agenda é página comum).
  assert.match(p, /title=\{morador \? "Agenda" : "Agenda e calendário"\}/);
  const c = ler(AGENDA_CLIENTE);
  assert.match(c, /visita: "[^"]*emerald/);
  assert.match(c, /ocupado[\s\S]{0,80}bg-blue-50/);
  assert.match(c, /precisaDeDecisao\(/);
  assert.match(c, /bg-red-500/);
  assert.match(c, /data-testid="agenda-legenda"/);
  assert.match(c, /title="Esta semana"[^>]*data-testid="agenda-esta-semana"/);
  assert.match(c, /data-testid="agenda-calendario-ligado"[\s\S]*O seu calendário, ligado/);
  assert.match(c, /Gerir a ligação/);
  assert.match(c, /AVISO_LINK_NA_AGENDA/);
});

/* ── Telas 7 e 8: Recibos e documentos, Resumo do mês ── */

test("C7 noites ocupadas no mês: as noites dos blocos dentro do mês, sem contar duas vezes a mesma casa, fora o cancelado", () => {
  const contratos = [
    { propertyId: "p1", status: "ativo", blocos: [bloco("b1", "2026-11-20", "2026-12-09"), bloco("b2", "2026-12-10", "2027-01-09")] },
    { propertyId: "p1", status: "encerrado", blocos: [bloco("b3", "2026-11-25", "2026-11-30")] },
    { propertyId: "p2", status: "ativo", blocos: [bloco("b4", "2026-11-05", "2026-11-14")] },
    { propertyId: "p3", status: "cancelado", blocos: [bloco("b5", "2026-11-01", "2026-11-30")] },
  ];
  assert.equal(noitesOcupadas(contratos, "2026-11"), 11 + 10);
  assert.equal(noitesOcupadas(contratos, "2026-12"), 31);
});

test("C8 chamados do mês: os abertos no mês, quantos respondidos dentro do prazo e o tempo médio da 1ª resposta", () => {
  const ordens = [
    { priority: "urgente" as const, status: "resolvido" as const, openedAt: "2026-11-03T12:00:00Z", firstResponseAt: "2026-11-03T14:00:00Z" },
    { priority: "media" as const, status: "em_andamento" as const, openedAt: "2026-11-10T12:00:00Z", firstResponseAt: "2026-11-11T16:00:00Z" },
    { priority: "baixa" as const, status: "aberto" as const, openedAt: "2026-11-20T12:00:00Z" },
    { priority: "baixa" as const, status: "aberto" as const, openedAt: "2026-10-20T12:00:00Z", firstResponseAt: "2026-10-20T13:00:00Z" },
  ];
  const c = chamadosDoMes(ordens, "2026-11");
  assert.equal(c.total, 3);
  assert.equal(c.respondidos, 2);
  assert.equal(c.noPrazo, 1);
  assert.equal(c.tempoMedioH, 15);
  assert.deepEqual(chamadosDoMes([], "2026-11"), { total: 0, respondidos: 0, noPrazo: 0, tempoMedioH: null });
});

test("C9 Recibos e documentos segue o mockup: o título, 'Baixar', os dados fiscais e o resumo do mês com a âncora #resumo", () => {
  const t = ler(RECIBOS);
  assert.match(t, /<PageTitle title="Recibos e documentos"/);
  assert.match(t, /title: "Recibos e documentos"/);
  assert.match(t, /data-testid="recibo-baixar"[\s\S]{0,120}Baixar/);
  assert.match(t, /data-testid="recibos-dados-fiscais"[\s\S]*Os seus dados fiscais[\s\S]*Gerir os dados fiscais/);
  assert.match(t, /LINK_DOCUMENTO/);
  // A ordem do mockup: os recibos, depois os dados fiscais, depois o resumo do mês.
  assert.ok(t.indexOf('data-testid="recibos-lista"') < t.indexOf('data-testid="recibos-dados-fiscais"'));
  assert.ok(t.indexOf('data-testid="recibos-dados-fiscais"') < t.indexOf('id="resumo"'));
  // Tela 8: o resumo do mês, só com números de fonte real.
  assert.match(t, /id="resumo"/);
  assert.match(t, /Entrou no mês/);
  assert.match(t, /Noites ocupadas/);
  assert.match(t, /noitesOcupadas\(/);
  assert.match(t, /chamadosDoMes\(/);
  assert.match(t, /Tempo médio de resposta/);
  assert.match(t, /O ano até aqui/);
  assert.match(t, /Descarregar o mês \(PDF\)/);
  assert.match(t, /data-testid="resumo-indisponivel"/);
  assert.doesNotMatch(t, /guardadas na Viva|entra na Viva/);
});

test("C10 a subaba e o cabeçalho do app dizem o mesmo nome da tela (E1421)", () => {
  assert.match(readFileSync("src/config/abas-painel.ts", "utf8"), /rotulo: "Recibos e documentos", href: "\/dashboard\/recibos"/);
  assert.match(readFileSync("src/lib/nav-mobile.ts", "utf8"), /\[\/\^\\\/dashboard\\\/recibos\/, "Recibos e documentos"\]/);
});

// Pista 4, ronda 7 do #4674 (Dúvida 5 da F3): o nome da tela é o mesmo na fonte única das ferramentas (hub, Início e menu).
test("C11 Agenda e calendário e Recibos e documentos também na fonte única, com o texto da tela 1 do mockup", async () => {
  const { FERRAMENTAS_DONO } = await import("../../config/ferramentas-dono.ts");
  const de = (id: string) => FERRAMENTAS_DONO.find((f) => f.id === id)!;
  assert.equal(de("agenda").rotulo, "Agenda e calendário");
  assert.equal(de("recibos").rotulo, "Recibos e documentos");
  // ASSERÇÃO ALTERADA (decisão do Gerente, 14/12: a descrição do cartão alinha-se pela frase da tela 7 do mockup, sem o
  // que a casa não garante — "na hora" e "enviado aos dois lados").
  assert.equal(de("recibos").descricao, "Cada pagamento confirmado gera o recibo de aluguel, com os dados fiscais da sua conta. Um por pagamento, guardado aqui.");
});
