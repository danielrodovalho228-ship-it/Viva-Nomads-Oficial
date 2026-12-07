/*
  E1328 (Cadastro v2, etapa D, Passo 9 — mordida da pilha, fugitivos P6 a P10 e P13): o ECRÃ REAL da disponibilidade
  (EtapaPreco com parte="disponibilidade", o mesmo que o assistente desenha), não só a vista partilhada. Só a t2297
  cobria o ecrã real, e não media três coisas, que este teste mede:
   1. o PRAZO DO ANÚNCIO na linha da estadia (os prazos gravados, e 30 a 180 sem eles), e os cartões do prazo;
   2. a DATA MÍNIMA: o calendário em linha começa hoje (dias antes de hoje desligados) e o "Disponível até" começa na
      data de entrada;
   3. a LIMPEZA DA DATA: trocar "Já está livre" por "Escolher a data" limpa a data do dia (e só essa); o "Limpar" do
      calendário e o "Já está livre" gravam o que dizem.
  Os .tsx reais; só as bordas são dublês (render-harness/loader.mjs); os cliques medem-se pelos handlers que o ecrã
  passa (render-harness/espiao-jsx.mjs guarda as props, sem mudar o que se desenha).
  Roda: node --test src/components/cadastro-v2/e1328-passo9-real.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);
register("./render-harness/espiao-jsx.mjs", import.meta.url);

const { EtapaPreco } = await import("../../app/(dashboard)/dashboard/imoveis/novo/etapa-preco.tsx");
const { hojeBR } = await import("../../lib/utils.ts");
const { NEGOCIACAO_PADRAO, LIMITES_VAZIOS } = await import("../../lib/anuncio/negociacao.ts").then((m) => ({
  NEGOCIACAO_PADRAO: (m as Record<string, unknown>).NEGOCIACAO_PADRAO ?? {},
  LIMITES_VAZIOS: (m as Record<string, unknown>).LIMITES_VAZIOS ?? {},
}));

type Props = Record<string, unknown>;
const nada = () => {};
const somarDias = (iso: string, n: number) => new Date(Date.parse(iso + "T12:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);

/** Desenha o ecrã real e devolve o HTML, as props de cada elemento por testid e as chamadas aos "set" do assistente. */
function ecra(over: Props = {}) {
  const chamadas: [string, unknown][] = [];
  const set = (nome: string) => (v: unknown) => chamadas.push([nome, v]);
  const props: Props = {
    parte: "disponibilidade",
    imovelId: null,
    sugerido: () => false,
    tirarSugestao: nada,
    monthlyPrice: "",
    setMonthlyPrice: set("monthlyPrice"),
    sugestaoPreco: null,
    semParecidos: false,
    sugestaoConsumo: null,
    bedrooms: "",
    condoFee: "",
    setCondoFee: set("condoFee"),
    utilitiesMode: null,
    setUtilitiesMode: set("utilitiesMode"),
    utilitiesEstimate: 0,
    setUtilitiesEstimate: set("utilitiesEstimate"),
    availableFrom: "",
    setAvailableFrom: set("availableFrom"),
    availableUntil: "",
    setAvailableUntil: set("availableUntil"),
    minPeriod: "",
    setMinPeriod: set("minPeriod"),
    maxPeriod: "",
    setMaxPeriod: set("maxPeriod"),
    faixas: {},
    setFaixas: nada,
    garantias: {},
    setGarantias: nada,
    prepFee: 0,
    setPrepFee: nada,
    issuesInvoice: false,
    setIssuesInvoice: nada,
    negociacao: NEGOCIACAO_PADRAO,
    setNegociacao: nada,
    limites: LIMITES_VAZIOS,
    setLimites: nada,
    erros: {},
    ...over,
  };
  const espiao = new Map<string, Props>();
  (globalThis as { __espiaoJsx?: Map<string, Props> }).__espiaoJsx = espiao;
  try {
    const html = renderToStaticMarkup(h(EtapaPreco as never, props as never));
    return { html, espiao, chamadas };
  } finally {
    delete (globalThis as { __espiaoJsx?: unknown }).__espiaoJsx;
  }
}
const estadia = (html: string) => html.match(/data-testid="v2-estadia">([^<]*)</)?.[1];

test("1. o prazo do anúncio: a linha da estadia diz os prazos gravados; sem eles, 30 a 180", () => {
  assert.equal(estadia(ecra({ minPeriod: "60", maxPeriod: "90" }).html), "Estadia de 60 a 90 dias");
  assert.equal(estadia(ecra({ minPeriod: "90", maxPeriod: "180" }).html), "Estadia de 90 a 180 dias");
  assert.equal(estadia(ecra().html), "Estadia de 30 a 180 dias");
});

test("1. o prazo do anúncio: os cartões do prazo gravam o que dizem e marcam o gravado", () => {
  const { espiao, chamadas } = ecra({ minPeriod: "60", maxPeriod: "90" });
  for (const d of ["30", "60", "90", "180"]) {
    (espiao.get(`duracao-minima-${d}`)?.onClick as () => void)();
    assert.deepEqual(chamadas.at(-1), ["minPeriod", d]);
  }
  for (const d of ["90", "180"]) {
    (espiao.get(`duracao-maxima-${d}`)?.onClick as () => void)();
    assert.deepEqual(chamadas.at(-1), ["maxPeriod", d]);
  }
  assert.equal(espiao.get("duracao-minima-60")?.on, true);
  assert.equal(espiao.get("duracao-minima-30")?.on, false);
  assert.equal(espiao.get("duracao-maxima-90")?.on, true);
  assert.equal(espiao.get("duracao-maxima-180")?.on, false);
});

test("2. a data mínima: o calendário em linha começa hoje — antes de hoje, desligado; de hoje em diante, não", () => {
  const hoje = hojeBR();
  const { html, espiao } = ecra({ availableFrom: somarDias(hoje, 1) });
  assert.equal(espiao.get("v2-calendario")?.min, hoje);
  const dias = [...html.matchAll(/<button type="button" data-dia="(\d{4}-\d{2}-\d{2})"[^>]*>/g)].map((m) => [m[1], / disabled=""/.test(m[0])] as const);
  assert.ok(dias.length >= 28, "o mês está desenhado");
  // Com hoje e amanhã no mesmo mês e hoje depois do dia 1, há dias antes de hoje no ecrã: a medida não é vazia.
  if (somarDias(hoje, 1).slice(0, 7) === hoje.slice(0, 7) && hoje.slice(8) !== "01") assert.ok(dias.some(([, d]) => d), "há dias desligados");
  for (const [iso, desligado] of dias) assert.equal(desligado, iso < hoje, `${iso}: ${desligado ? "desligado" : "ligado"}`);
});

test("2. a data mínima: o 'Disponível até' começa na data de entrada; sem ela, hoje", () => {
  const entrada = somarDias(hojeBR(), 40);
  assert.equal(ecra({ availableFrom: entrada }).espiao.get("disponivel-ate")?.min, entrada);
  assert.equal(ecra().espiao.get("disponivel-ate")?.min, hojeBR());
});

test("3. a limpeza da data: de 'Já está livre' para 'Escolher a data' limpa a data do dia; uma data escolhida fica", () => {
  const livre = ecra({ availableFrom: hojeBR() });
  assert.equal(livre.espiao.get("<DisponibilidadeVista>")?.modo, "livre");
  assert.equal(livre.espiao.get("<DisponibilidadeVista>")?.data, "", "com 'Já está livre', o calendário não leva a data");
  (livre.espiao.get("<DisponibilidadeVista>")?.aoEscolherData as () => void)();
  assert.deepEqual(livre.chamadas, [["availableFrom", ""]]);

  const escolhida = somarDias(hojeBR(), 10);
  const data = ecra({ availableFrom: escolhida });
  assert.equal(data.espiao.get("<DisponibilidadeVista>")?.modo, "data");
  assert.equal(data.espiao.get("<DisponibilidadeVista>")?.data, escolhida);
  (data.espiao.get("<DisponibilidadeVista>")?.aoEscolherData as () => void)();
  assert.deepEqual(data.chamadas, [], "a data escolhida não se apaga");
});

test("3. a limpeza da data: o 'Limpar' do calendário apaga a data; 'Já está livre' grava hoje", () => {
  const { html, espiao, chamadas } = ecra({ availableFrom: somarDias(hojeBR(), 10) });
  assert.match(html, /data-testid="v2-calendario-limpar">Limpar</);
  (espiao.get("v2-calendario-limpar")?.onClick as () => void)();
  assert.deepEqual(chamadas.at(-1), ["availableFrom", ""]);
  (espiao.get("<DisponibilidadeVista>")?.aoLivre as () => void)();
  assert.deepEqual(chamadas.at(-1), ["availableFrom", hojeBR()]);
});
