/*
  E1261 PR 2 — a resposta do morador na regra PURA (ESPEC-E1261 v18, secções 4.2 e 4.3; PRONTIDAO-E1261-PR2-v6, 3.1, 3.5 e
  3.9). O relógio único: 5 vezes 24 horas da hora do aviso do parecer (as funções do E1248); sem a hora do aviso, o prazo
  não corre (I27). O item retirado sai das quatro contas (I28) e, com todos retirados, a liberação integral nasce com o
  terceiro motivo, devida desde o dia (Brasília) da última retirada (I25); retirar não muda {contestarAte} (I31) nem
  {devolverAte} (I30).
  Roda: node --test src/lib/caucao/e1261-resposta-regra.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { estadoDosPrazos, parteIndiscutivel, type FatosPrazo, type ItemDesconto } from "./prazos.ts";

const AVISO = "2026-11-09T15:00:00.000Z";
const FIM = "2026-11-14T15:00:00.000Z";
const H = 3_600_000;
const em = (iso: string, ms = 0) => new Date(Date.parse(iso) + ms);
const base: FatosPrazo = { saida: "2026-11-06", parecerEm: "2026-11-09", descontos: [], devolvidaEm: null, hoje: "2026-11-10", avisoParecerEm: AVISO, agora: em(AVISO, H), caucao: 1000 };
const item: ItemDesconto = { id: "i1", valor: 300, categoria: "dano", comodo: "Sala", fotoEntrada: "e", fotoSaida: "s", comprovante: "c", status: "proposto" };
const retirado = (i: Partial<ItemDesconto> & { id: string }, quando = "2026-11-11T13:00:00.000Z"): ItemDesconto => ({ ...item, ...i, status: "retirado", retiradoEm: quando });

test("o relógio único: {contestarAte} é a hora do aviso mais 5 × 24 horas; um instante antes ainda responde, no instante do fim já valem", () => {
  const dentro = estadoDosPrazos({ ...base, descontos: [item], agora: em(FIM, -1) });
  assert.equal(dentro.chave, "em_contestacao");
  assert.equal(dentro.contestarAte, FIM);
  assert.equal(estadoDosPrazos({ ...base, descontos: [item], agora: em(FIM) }).chave, "desconto_valendo", "I7: no instante exato do fim, os itens passam a valer");
});

test("I27. sem a hora do aviso do parecer, o prazo não corre: em contestação, sem {contestarAte}", () => {
  const e = estadoDosPrazos({ ...base, descontos: [item], avisoParecerEm: null, agora: em(FIM, 30 * 24 * H) });
  assert.equal(e.chave, "em_contestacao");
  assert.equal(e.contestarAte, null);
  assert.equal(e.liberarParteIndiscutivel, null);
});

test("a parte indiscutível, pela hora: com todos respondidos, desde a hora de agora; passada a janela, desde o fim dela", () => {
  const ag = em(AVISO, 2 * H);
  const misto = estadoDosPrazos({ ...base, agora: ag, descontos: [{ ...item, status: "aceito" }, { ...item, id: "i2", valor: 200, status: "contestado" }] });
  assert.equal(misto.chave, "em_disputa");
  assert.deepEqual(misto.liberarParteIndiscutivel, { valor: 500, desde: ag.toISOString() });
  const fim = estadoDosPrazos({ ...base, agora: em(FIM, H), descontos: [item] });
  assert.deepEqual(fim.liberarParteIndiscutivel, { valor: 700, desde: FIM });
});

test("I28. o item retirado sai das quatro contas: o desconto, o \"todos responderam\", a disputa e a parte indiscutível", () => {
  // a disputa: o único contestado retirado → a disputa acaba (I11), descontos valendo depois da janela
  const semDisputa = estadoDosPrazos({ ...base, agora: em(FIM, H), descontos: [{ ...item, status: "aceito" }, retirado({ id: "i2", valor: 200 })] });
  assert.equal(semDisputa.chave, "desconto_valendo");
  // o "todos responderam": o retirado não conta como por responder
  const todos = estadoDosPrazos({ ...base, descontos: [{ ...item, status: "aceito" }, retirado({ id: "i2", valor: 200 })] });
  assert.deepEqual(todos.liberarParteIndiscutivel, { valor: 700, desde: base.agora!.toISOString() }, "a parte indiscutível sobe com a retirada");
  // a parte indiscutível, sozinha
  assert.equal(parteIndiscutivel(1000, [item, retirado({ id: "i2", valor: 200 })].filter((d) => d.status !== "retirado")), 700);
  // o desconto: todos retirados → já não há desconto (I25)
  assert.equal(estadoDosPrazos({ ...base, descontos: [retirado({ id: "i1" })] }).chave, "liberacao_integral");
});

test("I25. todos os itens retirados: liberação integral com o motivo descontos_retirados, devida desde o dia (Brasília) da última retirada; avisa os dois", () => {
  // a última retirada às 01:30Z de 13/11 é ainda 12/11 em Brasília
  const e = estadoDosPrazos({ ...base, hoje: "2026-11-12", descontos: [retirado({ id: "i1" }, "2026-11-11T13:00:00.000Z"), retirado({ id: "i2", valor: 200 }, "2026-11-13T01:30:00.000Z")] });
  assert.equal(e.chave, "liberacao_integral");
  assert.equal(e.motivo, "descontos_retirados");
  assert.equal(e.devolucaoDevida, true);
  assert.equal(e.devidaDesde, "2026-11-12");
  assert.equal(e.avisarOsDois, true);
  assert.equal(e.devolverAte, estadoDosPrazos({ ...base, descontos: [item] }).devolverAte, "o teto dos 30 dias não muda");
});

test("I30 e I31. retirar não muda {devolverAte} nem {contestarAte}", () => {
  const antes = estadoDosPrazos({ ...base, descontos: [item, { ...item, id: "i2", valor: 200 }] });
  const depois = estadoDosPrazos({ ...base, descontos: [item, retirado({ id: "i2", valor: 200 })] });
  assert.equal(depois.contestarAte, antes.contestarAte);
  assert.equal(depois.devolverAte, antes.devolverAte);
  const valendo = estadoDosPrazos({ ...base, agora: em(FIM, H), descontos: [{ ...item, status: "aceito" }, retirado({ id: "i2", valor: 200 })] });
  assert.equal(valendo.devolverAte, antes.devolverAte);
});

test("o parecer sem nenhum item continua \"parecer sem desconto\", devido desde o dia do parecer", () => {
  const e = estadoDosPrazos({ ...base, descontos: [] });
  assert.equal(e.motivo, "parecer_sem_desconto");
  assert.equal(e.devidaDesde, "2026-11-09");
});

test("PRONTIDAO-E1261-PR2-v7, 3.6: a rotina diária dá à regra o valor da caução recebida (valorDaCaucaoRecebida), para a parte indiscutível", async () => {
  const { readFileSync } = await import("node:fs");
  const s = readFileSync(new URL("./prazos-servidor.ts", import.meta.url), "utf8");
  const chamada = s.slice(s.indexOf("const estado = estadoDosPrazos("), s.indexOf("});", s.indexOf("const estado = estadoDosPrazos(")));
  assert.match(chamada, /caucao: (await )?valorDaCaucaoRecebida\(admin, l\.contrato_id\)|caucao: caucaoDaLinha/, "o valor da caução vai à regra");
});
