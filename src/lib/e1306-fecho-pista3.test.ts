/*
  E1306 — fecho da Pista 3 (mordida do PR 4324). Fugas que estas travas fecham:
  D9  o mini-cartão junta o rótulo livre a outro (por "&&") e mostra o "Disponível a partir de" da página;
  D11 o "hoje" contado em UTC (à noite em Brasília, o cartão já diria o dia seguinte);
  D12 o laço começa no dia seguinte: com bloqueios mais à frente, um imóvel livre HOJE deixava de dizer "Livre agora".
  Roda: node --test src/lib/e1306-fecho-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { primeiroDiaQueCabe, rotuloLivreNoCartao } from "./cartao-modelo.ts";

const HOJE = new Date("2026-12-03T15:00:00Z"); // 03/12/2026 em Brasília

test("E1306 fecho (D12): livre hoje com bloqueio só mais à frente → hoje, 'Livre agora'", () => {
  const p = { availableFrom: "2026-12-01", minPeriodDays: 30, ocupacaoConferida: true, bloqueios: [{ inicio: "2027-03-01", fim: "2027-03-31" }] };
  assert.equal(primeiroDiaQueCabe(p, HOJE), "2026-12-03");
  assert.equal(rotuloLivreNoCartao(p, HOJE), "Livre agora");
});

test("E1306 fecho (D12): available_from futuro e o primeiro dia já cabe antes do bloqueio → esse dia", () => {
  const p = { availableFrom: "2026-12-20", minPeriodDays: 30, ocupacaoConferida: true, bloqueios: [{ inicio: "2027-03-01", fim: "2027-03-31" }] };
  assert.equal(primeiroDiaQueCabe(p, HOJE), "2026-12-20");
  assert.equal(rotuloLivreNoCartao(p, HOJE), "Livre a partir de 20/12/2026");
});

test("E1306 fecho (D11): o dia de hoje é o de Brasília — 22h30 de 03/12 em Brasília ainda é 03/12", () => {
  const noite = new Date("2026-12-04T01:30:00Z");
  const p = { availableFrom: "2026-11-01", minPeriodDays: 30, ocupacaoConferida: true, bloqueios: [] };
  assert.equal(primeiroDiaQueCabe(p, noite), "2026-12-03");
  assert.equal(rotuloLivreNoCartao(p, noite), "Livre agora");
  const comBloqueio = { ...p, bloqueios: [{ inicio: "2027-05-01", fim: "2027-05-31" }] };
  assert.equal(primeiroDiaQueCabe(comBloqueio, noite), "2026-12-03");
});

test("E1306 fecho (D9): o mini-cartão passa o rótulo livre sozinho — nada colado a ele", () => {
  const mini = readFileSync(new URL("../components/property-mini-card.tsx", import.meta.url), "utf8");
  assert.match(mini, /\n {16}disponivel: rotuloLivreNoCartao\(property\),\n {14}\}\}\n/);
  assert.equal(mini.split("disponivel:").length - 1, 1, "uma só chave 'disponivel' no mini-cartão");
});
