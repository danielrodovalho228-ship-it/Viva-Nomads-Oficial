/*
  §35 (decisões do coordenador, 16/12): o aviso de limpeza vai SÓ ao proprietário, por e-mail e sino, 5 dias antes da
  saída, às 10:00 de Brasília, uma vez por estadia.
  - Com os serviços de parceiros desligados (o lançamento), o dono recebe o aviso novo "saida_limpeza_dono", sem
    oferta de parceiro (a ORDEM 2406 continua: o "Peça um orçamento a um parceiro da cidade" não sai).
  - Com os serviços ligados, nada muda: o pedido automático (vínculo ativo) ou o "saida_sem_parceiro" (sem vínculo).
    Num caso e no outro, um só aviso de limpeza por estadia.
  Roda: node --test src/lib/automacao/s35-aviso-limpeza-dono.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DIAS_ANTES_LIMPEZA, pedidosDoEvento, type ContratoDoEvento, type Vinculo } from "./pedidos-do-evento.ts";
import { chaveAvisoLimpezaDono } from "./remarcacao.ts";
import { MATRIZ_NOTIFICACOES } from "../../config/matriz-notificacoes.ts";
import { TEMPLATES } from "../notifications/eventos-email.ts";
import { EVENTOS_DA_ESTADIA, aberturaEstadia, linhasEstadia } from "../notifications/transacionais-estadia.ts";
import { HREF_ESTADIA } from "../estadia/estadia.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const C: ContratoDoEvento = { id: "ct1", propertyId: "im1", saida: "2026-11-20", checkoutBefore: "11:00" };
const vinculo = (categoria: Vinculo["categoria"], status: Vinculo["status"]): Vinculo => ({ id: `v-${categoria}-${status}`, categoria, parceiroId: "p1", servicoId: "s1", modo: "confirmar", status });
const CASOS_DE_VINCULO: Vinculo[][] = [[], [vinculo("limpeza", "ativo")], [vinculo("limpeza", "pendente")], [vinculo("lavanderia", "ativo"), vinculo("limpeza", "encerrado")]];
const tipos = (v: Vinculo[], servicos: boolean) => pedidosDoEvento({ tipo: "saida_em_5_dias" }, v, C, servicos).map((a) => a.tipo);

test("A1 serviços desligados: a saída em 5 dias dá só o aviso de limpeza ao dono, qualquer que seja o vínculo", () => {
  for (const v of CASOS_DE_VINCULO) assert.deepEqual(tipos(v, false), ["avisar_dono_limpeza"], JSON.stringify(v.map((x) => `${x.categoria}:${x.status}`)));
});

test("A2 serviços ligados: como hoje, e nunca o aviso novo (um aviso de limpeza por estadia)", () => {
  assert.deepEqual(tipos([], true), ["avisar_dono_sem_vinculo"]);
  assert.deepEqual(tipos([vinculo("limpeza", "ativo")], true), ["criar"]);
  for (const v of CASOS_DE_VINCULO) assert.ok(!tipos(v, true).includes("avisar_dono_limpeza"));
  // Os outros eventos não ganham o aviso.
  for (const s of [false, true])
    for (const ev of [{ tipo: "entrada_em_7_dias" }, { tipo: "saida_em_7_dias" }, { tipo: "estadia_remarcada" }, { tipo: "contrato_encerrado" }] as const)
      assert.ok(!pedidosDoEvento(ev, [], C, s).some((a) => a.tipo === "avisar_dono_limpeza"), `${ev.tipo}, serviços ${s}`);
});

test("A3 só ao proprietário, por e-mail e sino (central), sem push; um evento da estadia", () => {
  assert.deepEqual(MATRIZ_NOTIFICACOES.saida_limpeza_dono.papeis, ["proprietario"]);
  // Pista 3 (N12, 7858334435): a categoria decide o interruptor que cala o aviso em /dashboard/notificacoes — a de
  // "lembretes", como o irmão saida_sem_parceiro; nunca "outros".
  assert.equal(MATRIZ_NOTIFICACOES.saida_limpeza_dono.categoria, "lembretes");
  assert.deepEqual([...MATRIZ_NOTIFICACOES.saida_limpeza_dono.canais].sort(), ["central", "email"]);
  assert.ok(EVENTOS_DA_ESTADIA.has("saida_limpeza_dono"));
});

test("A4 uma vez por estadia: a chave é do contrato e do dono, sem data (a remarcação não repete)", () => {
  assert.equal(chaveAvisoLimpezaDono("ct1", "d1"), "saida_limpeza_dono:ct1:d1");
  assert.notEqual(chaveAvisoLimpezaDono("ct1", "d1"), chaveAvisoLimpezaDono("ct2", "d1"));
  const auto = ler("src/lib/automacao/servidor.ts");
  const caso = auto.match(/case "avisar_dono_limpeza": \{[\s\S]*?break;\s*\}/)?.[0] ?? "";
  assert.ok(caso, "o servidor trata a ação");
  // Pista 3 (N6, 7858334435): o 6.º argumento é o destino do botão do e-mail (pushUrl) e do sino — a página da estadia,
  // HREF_ESTADIA(ctx.id), nunca a busca de parceiros (ORDEM 2406). A regex vai até ao fim da chamada.
  assert.match(caso, /avisoUmaVez\(admin, chaveAvisoLimpezaDono\(ctx\.id, ctx\.ownerId\), "saida_limpeza_dono", ctx\.ownerId, "saida_limpeza_dono", HREF_ESTADIA\(ctx\.id\), dados, ctx\.propertyId\)/);
  assert.doesNotMatch(caso, /parceiros/, "o aviso sem parceiro nunca leva à busca de parceiros");
  assert.equal(HREF_ESTADIA("ct1"), "/dashboard/estadia/ct1");
  assert.doesNotMatch(caso, /tenantId/, "nunca ao morador");
  assert.equal((auto.match(/"saida_limpeza_dono"/g) ?? []).length, 2, "o único remetente é este case");
});

test("A5 5 dias antes da saída, às 10:00 de Brasília (13:00 UTC, sem horário de verão)", () => {
  assert.equal(DIAS_ANTES_LIMPEZA, 5);
  const crons = (JSON.parse(ler("vercel.json")) as { crons: { path: string; schedule: string }[] }).crons;
  assert.deepEqual(
    crons.filter((c) => c.path === "/api/cron/automacoes").map((c) => c.schedule),
    ["0 13 * * *"],
  );
});

test("A6 os textos: falam da limpeza e da saída, nunca de parceiro nem de orçamento", () => {
  const e = TEMPLATES.saida_limpeza_dono;
  assert.equal(e.subject, "Saída em 5 dias: combine a limpeza do imóvel");
  const dados = { imovel: { id: "im1", titulo: "Apto Santa Mônica", bairro: "Santa Mônica", cidade: "Uberlândia" }, saida: "2026-11-20" };
  const abertura = aberturaEstadia("saida_limpeza_dono", dados, "Marcos");
  assert.equal(abertura, "Olá Marcos, o morador sai de Apto Santa Mônica em 20/11/2026. Combine a limpeza do imóvel para depois da saída.");
  assert.deepEqual(linhasEstadia("saida_limpeza_dono", dados), [
    { rotulo: "Imóvel", valor: "Apto Santa Mônica · Santa Mônica, Uberlândia · código VN-IM1" },
    { rotulo: "Saída", valor: "20/11/2026" },
  ]);
  for (const t of [e.subject, e.body("Marcos"), e.cta, abertura]) assert.doesNotMatch(t, /parceir|orçamento/i, t);
  assert.doesNotMatch(e.path, /parceiros/);
});
