/*
  E1261 PR 3 — a suspensão dos 30 dias pela disputa do desconto (ESPEC-E1261 v21, secção 6; PRONTIDAO-E1261-PR3-v7, 3.6;
  lote 28; a I11 confirmada para este PR no lote 34). A disputa corre da primeira contestação (o envio com contestação, que o
  PR 2 grava) até ao aceite, ao resultado, ou à retirada do último item contestado (I11). Entra na mesma função da
  suspensão do E1248 (diasDeSuspensao), que soma os intervalos. Aberta, conta até hoje, quando a rotina o pede (para a
  pendência da parte indiscutível); sem "hoje", não conta, como a disputa aberta do E1248.
  Roda: node --test src/lib/caucao/e1261-disputa-suspensao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { addDias, diasDeSuspensao, prazosDaSaida } from "./prazos.ts";

const D = (await import("./disputa.ts").catch(() => ({}))) as Record<string, unknown>;
type Item = { status: string; statusAntes?: string | null; retiradoEm?: string | null };
type Intervalo = { contestadoEm: string | null; decididoEm: string | null };
const intervalo = (p: { contestadoEm: string | null; encerradaEm?: string | null; itens: Item[]; hoje?: string | null }) =>
  (D.intervaloDaDisputaDoDesconto as (p: unknown) => Intervalo | null)(p);
const fimPelaRetirada = (itens: Item[]) => (D.fimDaDisputaPelaRetirada as (i: Item[]) => string | null)(itens);

test("as duas funções existem", () => {
  assert.equal(typeof D.intervaloDaDisputaDoDesconto, "function");
  assert.equal(typeof D.fimDaDisputaPelaRetirada, "function");
});

test("I11: o dono retira o único item contestado, com outros aceitos a ficar — a disputa acaba nesse dia, sem saída registada", () => {
  const itens = [{ status: "aceito" }, { status: "retirado", statusAntes: "contestado", retiradoEm: "2026-12-05T14:00:00.000Z" }];
  assert.equal(fimPelaRetirada(itens), "2026-12-05T14:00:00.000Z");
  assert.deepEqual(intervalo({ contestadoEm: "2026-11-21T13:00:00.000Z", itens }), { contestadoEm: "2026-11-21T13:00:00.000Z", decididoEm: "2026-12-05T14:00:00.000Z" });
  assert.equal(diasDeSuspensao([intervalo({ contestadoEm: "2026-11-21T13:00:00.000Z", itens })!]), 14, "a suspensão fecha nesse dia");
});

test("a retirada de um contestado com outro contestado a ficar não acaba a disputa; a do último sim, pela hora da última", () => {
  const umFica = [{ status: "contestado" }, { status: "retirado", statusAntes: "contestado", retiradoEm: "2026-12-05T14:00:00.000Z" }];
  assert.equal(fimPelaRetirada(umFica), null);
  const dois = [
    { status: "retirado", statusAntes: "contestado", retiradoEm: "2026-12-07T10:00:00.000Z" },
    { status: "retirado", statusAntes: "contestado", retiradoEm: "2026-12-05T14:00:00.000Z" },
    { status: "aceito" },
  ];
  assert.equal(fimPelaRetirada(dois), "2026-12-07T10:00:00.000Z", "a última retirada é a que fecha");
  // A retirada de um item aceito não conta como fim de disputa.
  assert.equal(fimPelaRetirada([{ status: "contestado" }, { status: "retirado", statusAntes: "aceito", retiradoEm: "2026-12-05T14:00:00.000Z" }]), null);
});

test("sem item contestado (nem retirado depois de contestado), não há disputa: nada entra na suspensão", () => {
  assert.equal(fimPelaRetirada([{ status: "aceito" }, { status: "retirado", statusAntes: "aceito", retiradoEm: "2026-12-05T14:00:00.000Z" }]), null);
  assert.equal(intervalo({ contestadoEm: null, itens: [{ status: "aceito" }] }), null, "sem contestação, sem intervalo");
  assert.equal(intervalo({ contestadoEm: "2026-11-21T13:00:00.000Z", itens: [{ status: "aceito" }], hoje: "2026-12-11" }), null, "o envio com tudo aceito não abre disputa");
  assert.equal(intervalo({ contestadoEm: "2026-11-21T13:00:00.000Z", itens: [{ status: "retirado", statusAntes: "aceito", retiradoEm: "2026-11-25T10:00:00.000Z" }], hoje: "2026-12-11" }), null);
});

test("o fim é o aceite ou o resultado, quando chega primeiro; a retirada depois do acordo não muda o fim", () => {
  const itens = [{ status: "contestado" }];
  assert.deepEqual(intervalo({ contestadoEm: "2026-11-21T13:00:00.000Z", encerradaEm: "2026-12-31T15:00:00.000Z", itens }), {
    contestadoEm: "2026-11-21T13:00:00.000Z",
    decididoEm: "2026-12-31T15:00:00.000Z",
  });
  const retiradoDepois = [{ status: "retirado", statusAntes: "contestado", retiradoEm: "2027-01-05T10:00:00.000Z" }];
  assert.equal(intervalo({ contestadoEm: "2026-11-21T13:00:00.000Z", encerradaEm: "2026-12-31T15:00:00.000Z", itens: retiradoDepois })!.decididoEm, "2026-12-31T15:00:00.000Z");
  const retiradoAntes = [{ status: "retirado", statusAntes: "contestado", retiradoEm: "2026-12-20T10:00:00.000Z" }];
  assert.equal(intervalo({ contestadoEm: "2026-11-21T13:00:00.000Z", encerradaEm: "2026-12-31T15:00:00.000Z", itens: retiradoAntes })!.decididoEm, "2026-12-20T10:00:00.000Z");
});

test("aberta: sem hoje não conta (como no E1248); com hoje, conta até hoje (a pendência da parte indiscutível)", () => {
  const itens = [{ status: "contestado" }];
  const semHoje = intervalo({ contestadoEm: "2026-11-21T13:00:00.000Z", itens });
  assert.deepEqual(semHoje, { contestadoEm: "2026-11-21T13:00:00.000Z", decididoEm: null });
  assert.equal(diasDeSuspensao([semHoje!]), 0);
  const comHoje = intervalo({ contestadoEm: "2026-11-21T13:00:00.000Z", itens, hoje: "2026-12-11" });
  assert.equal(diasDeSuspensao([comHoje!]), 20);
  // Fechada, o hoje não muda nada.
  assert.equal(intervalo({ contestadoEm: "2026-11-21T13:00:00.000Z", encerradaEm: "2026-12-01T12:00:00.000Z", itens, hoje: "2027-03-01" })!.decididoEm, "2026-12-01T12:00:00.000Z");
});

test("F17: disputa aberta no dia 20 e fechada por acordo no dia 60 — o prazo da devolução passa do dia 30 para o dia 70", () => {
  const saida = "2026-11-01";
  const dia = (n: number) => addDias(saida, n);
  const i = intervalo({ contestadoEm: `${dia(20)}T13:00:00.000Z`, encerradaEm: `${dia(60)}T13:00:00.000Z`, itens: [{ status: "contestado" }] })!;
  const dias = diasDeSuspensao([i]);
  assert.equal(dias, 40);
  assert.equal(prazosDaSaida(saida).devolucaoAte, dia(30));
  assert.equal(addDias(prazosDaSaida(saida).devolucaoAte, dias), dia(70));
});

test("F18: a disputa do desconto e, depois, uma devolução contestada pelo E1248 — os dias das duas somam-se", () => {
  const disputa = intervalo({ contestadoEm: "2026-11-21T13:00:00.000Z", encerradaEm: "2026-12-01T13:00:00.000Z", itens: [{ status: "contestado" }] })!;
  const acerto = { contestadoEm: "2026-12-10T13:00:00.000Z", decididoEm: "2026-12-15T13:00:00.000Z" };
  assert.equal(diasDeSuspensao([disputa, acerto]), 15);
});

test("os dias contam pelo calendário de Brasília: a contestação às 23h de Brasília (02h de Greenwich) conta desse dia", () => {
  const i = intervalo({ contestadoEm: "2026-12-01T02:00:00.000Z", encerradaEm: "2026-12-02T12:00:00.000Z", itens: [{ status: "contestado" }] })!;
  assert.equal(diasDeSuspensao([i]), 2, "de 30/11 a 02/12 em Brasília");
});
