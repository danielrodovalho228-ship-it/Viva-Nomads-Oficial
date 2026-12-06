/*
  E1306, condição técnica do coordenador: a data do "Livre a partir de" é o PRIMEIRO DIA a partir do qual cabe uma
  estadia com o mínimo do próprio anúncio — não só o primeiro dia sem bloqueio. A conta usa a ocupação do E1298 tal como
  ela chega (os bloqueios de attachBloqueios → ocupacaoDaBusca, a mesma janela) e as regras partilhadas da busca
  (passaBloqueios + estadiaConferida), sem conta nova.
  Roda: node --test src/lib/e1306-data-que-cabe-a-estadia.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { modeloDoCartao, primeiroDiaQueCabe, rotuloLivreNoCartao } from "./cartao-modelo.ts";
import { SAMPLE_PROPERTIES } from "./properties.ts";

const HOJE = new Date("2026-12-03T15:00:00Z"); // 03/12/2026 em Brasília

test("E1306 trava: mínimo de 60 dias com uma folga de 10 dias → a data depois do bloqueio seguinte, não a da folga", () => {
  const p = {
    availableFrom: "2026-12-01",
    minPeriodDays: 60,
    ocupacaoConferida: true,
    // ocupado até 09/12; folga de 10 dias (10 a 19/12); ocupado de novo de 20/12 a 31/01
    bloqueios: [
      { inicio: "2026-11-01", fim: "2026-12-09" },
      { inicio: "2026-12-20", fim: "2027-01-31" },
    ],
  };
  assert.equal(primeiroDiaQueCabe(p, HOJE), "2027-02-01");
  assert.equal(rotuloLivreNoCartao(p, HOJE), "Livre a partir de 01/02/2027");
  assert.notEqual(rotuloLivreNoCartao(p, HOJE), "Livre a partir de 10/12/2026");
});

test("E1306: a folga que comporta o mínimo do anúncio é a data", () => {
  const p = { availableFrom: "2026-12-01", minPeriodDays: 30, ocupacaoConferida: true, bloqueios: [{ inicio: "2026-11-01", fim: "2026-12-09" }, { inicio: "2027-03-01", fim: "2027-03-31" }] };
  assert.equal(rotuloLivreNoCartao(p, HOJE), "Livre a partir de 10/12/2026");
});

test("E1306: sem bloqueio, a data é a de sempre (available_from, ou hoje → 'Livre agora')", () => {
  assert.equal(rotuloLivreNoCartao({ availableFrom: "2027-01-15", minPeriodDays: 90 }, HOJE), "Livre a partir de 15/01/2027");
  assert.equal(rotuloLivreNoCartao({ availableFrom: "2026-10-01", minPeriodDays: 90 }, HOJE), "Livre agora");
  assert.equal(rotuloLivreNoCartao({ availableFrom: null }, HOJE), null);
  assert.equal(rotuloLivreNoCartao({ availableFrom: "lixo" }, HOJE), null);
});

test("E1306: livre hoje mas a estadia mínima esbarra num bloqueio → não é 'Livre agora'", () => {
  const p = { availableFrom: "2026-11-01", minPeriodDays: 60, ocupacaoConferida: true, bloqueios: [{ inicio: "2027-01-10", fim: "2027-01-20" }] };
  assert.equal(rotuloLivreNoCartao(p, HOJE), "Livre a partir de 21/01/2027");
});

test("E1306: leitura da ocupação falhou (ocupacaoConferida false) → o cartão não afirma data", () => {
  assert.equal(rotuloLivreNoCartao({ availableFrom: "2026-10-01", ocupacaoConferida: false }, HOJE), null);
});

test("E1306: o mínimo nunca fica abaixo dos 30 dias da Viva (estadiaConferida)", () => {
  const p = { availableFrom: "2026-12-01", minPeriodDays: 7, ocupacaoConferida: true, bloqueios: [{ inicio: "2026-12-20", fim: "2026-12-31" }] };
  assert.equal(primeiroDiaQueCabe(p, HOJE), "2027-01-01");
});

test("E1306: o modelo do cartão usa a mesma conta", () => {
  const p = { ...SAMPLE_PROPERTIES[0], availableFrom: "2026-12-01", minPeriodDays: 60, ocupacaoConferida: true, bloqueios: [{ inicio: "2026-12-20", fim: "2027-01-31" }] };
  assert.equal(modeloDoCartao(p, 1, HOJE).disponivel, "Livre a partir de 01/02/2027");
});

test("E1306: consome as peças partilhadas do E1298 sem conta nova (passaBloqueios + estadiaConferida)", () => {
  const s = readFileSync(new URL("./cartao-modelo.ts", import.meta.url), "utf8");
  assert.match(s, /import \{[^}]*\bpassaBloqueios\b[^}]*\} from "\.\/busca\/datas-flexiveis\.ts"/);
  assert.match(s, /import \{[^}]*\bestadiaConferida\b[^}]*\} from "\.\/busca\/ocupacao-busca\.ts"/);
  assert.match(s, /passaBloqueios\(p\.bloqueios, d, false, estadiaConferida\(p, undefined\)\)/);
});

test("E1306: o pino do mapa e o mini-cartão passam o imóvel inteiro (com a ocupação)", () => {
  const pino = readFileSync(new URL("../components/busca/card-pin-mapa.tsx", import.meta.url), "utf8");
  const mini = readFileSync(new URL("../components/property-mini-card.tsx", import.meta.url), "utf8");
  assert.match(pino, /rotuloLivreNoCartao\(p\)/);
  assert.match(mini, /disponivel: rotuloLivreNoCartao\(property\)/);
});
