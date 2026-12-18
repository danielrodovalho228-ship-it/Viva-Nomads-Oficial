/* E1418 F1 — os passos do formulário do pedido (regras puras). */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TOTAL_PASSOS,
  saidaDoPedido,
  dataPorExtenso,
  periodoCurto,
  cidadeComEstado,
  quemVaiTexto,
  erroDoPasso,
  avisoSemTravar,
} from "./passos-pedido.ts";

test("PP-1: três passos de preencher (o começo e a revisão não contam)", () => {
  assert.equal(TOTAL_PASSOS, 3);
});

test("PP-2: a saída é a entrada mais os meses (fim de mês não transborda)", () => {
  assert.equal(saidaDoPedido("2026-12-10", 4), "2027-04-10");
  assert.equal(saidaDoPedido("2027-01-31", 1), "2027-02-28");
  assert.equal(saidaDoPedido("", 4), "");
  assert.equal(saidaDoPedido("lixo", 4), "");
  assert.equal(saidaDoPedido("2026-12-10", 0), "");
});

test("PP-3: datas por extenso e período curto", () => {
  assert.equal(dataPorExtenso("2027-04-10"), "10 de abril de 2027");
  assert.equal(periodoCurto("2026-12-10", 4), "10/12 a 10/04 · 4 meses");
  assert.equal(periodoCurto("2026-12-10", 1), "10/12 a 10/01 · 1 mês");
  assert.equal(periodoCurto("", 4), "");
});

test("PP-4: a cidade mostra-se sempre com o estado", () => {
  assert.equal(cidadeComEstado("Uberlândia", "MG"), "Uberlândia · MG");
  assert.equal(cidadeComEstado("Uberlândia", ""), "");
});

test("PP-5: quem vai", () => {
  assert.equal(quemVaiTexto({ ocupantes: 2, criancas: false, pets: true, portePet: "pequeno" }), "2 pessoas · 1 pet pequeno");
  assert.equal(quemVaiTexto({ ocupantes: 1, criancas: true, pets: false, portePet: "" }), "1 pessoa · com crianças");
  assert.equal(quemVaiTexto({ ocupantes: 3, criancas: false, pets: true, portePet: "" }), "3 pessoas · com pet");
});

test("PP-6: cidade, período e orçamento obrigatórios, cada um no seu passo", () => {
  assert.match(erroDoPasso(1, { cidadeEscolhida: false, dataInicio: "2026-12-10", orcamento: 0 }) ?? "", /cidade/i);
  assert.match(erroDoPasso(1, { cidadeEscolhida: true, dataInicio: "", orcamento: 0 }) ?? "", /entrada/i);
  assert.equal(erroDoPasso(1, { cidadeEscolhida: true, dataInicio: "2026-12-10", orcamento: 0 }), null);
  assert.match(erroDoPasso(2, { cidadeEscolhida: true, dataInicio: "2026-12-10", orcamento: 0 }) ?? "", /quanto/i);
  assert.equal(erroDoPasso(2, { cidadeEscolhida: true, dataInicio: "2026-12-10", orcamento: 4100 }), null);
  // Os motivos são opcionais: o passo 3 nunca trava.
  assert.equal(erroDoPasso(3, { cidadeEscolhida: true, dataInicio: "2026-12-10", orcamento: 4100 }), null);
  // A revisão volta a conferir tudo (nada passa por um passo saltado).
  assert.match(erroDoPasso(4, { cidadeEscolhida: false, dataInicio: "2026-12-10", orcamento: 4100 }) ?? "", /cidade/i);
  assert.match(erroDoPasso(4, { cidadeEscolhida: true, dataInicio: "2026-12-10", orcamento: 0 }) ?? "", /quanto/i);
});

test("PP-7: o aviso da revisão avisa sem travar, só quando nenhuma casa combina hoje", () => {
  assert.equal(avisoSemTravar(null, "Uberlândia"), null);
  assert.equal(avisoSemTravar(3, "Uberlândia"), null);
  const a = avisoSemTravar(0, "Uberlândia") ?? "";
  assert.match(a, /^Um aviso, sem travar:/);
  assert.match(a, /Uberlândia/);
  assert.match(a, /O pedido publica na mesma\./);
});

test("PP-8: as cidades activas vêm primeiro nas sugestões, sem perder as outras nem a ordem", async () => {
  const { ativasPrimeiro } = await import("./passos-pedido.ts");
  const sug = [
    { cidade: "Uberaba", uf: "MG" },
    { cidade: "Uberlândia", uf: "MG" },
    { cidade: "Ubá", uf: "MG" },
  ];
  const r = ativasPrimeiro(sug, [{ cidade: "Uberlândia", uf: "MG" }], 8);
  assert.deepEqual(r.map((c) => [c.cidade, c.ativa]), [["Uberlândia", true], ["Uberaba", false], ["Ubá", false]]);
  // A mesma cidade noutro estado não conta como activa (nunca se adivinha entre homónimas).
  const h = ativasPrimeiro([{ cidade: "Bom Jesus", uf: "PI" }, { cidade: "Bom Jesus", uf: "RS" }], [{ cidade: "Bom Jesus", uf: "RS" }], 8);
  assert.deepEqual(h.map((c) => `${c.cidade}-${c.uf}-${c.ativa}`), ["Bom Jesus-RS-true", "Bom Jesus-PI-false"]);
  assert.equal(ativasPrimeiro(sug, [], 2).length, 2);
});
