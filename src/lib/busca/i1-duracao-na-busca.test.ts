/*
  I1 — a busca pedia só a ENTRADA. O painel "Datas" passa a pedir também por quanto tempo (a estadia). Opção (a) do
  coordenador (03/12): a duração MUDA de sítio — sai da folha "Mais filtros" e mora só na pílula Datas —, com as mesmas
  opções e o mesmo estado (`f.periodo`, OPCOES_ESTADIA), o mesmo ?periodo= no endereço e a mesma conta de ocupação do
  E1298. O filtro, o cálculo de disponibilidade e o leitor de ocupação não mudam.
  Roda: node --test src/lib/busca/i1-duracao-na-busca.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { valorDaPilula } from "./pilulas.ts";
import { FILTROS_PAINEL_VAZIOS, OPCOES_ESTADIA, passaNoPainel } from "./painel-filtros.ts";
import { estadiaConferida } from "./ocupacao-busca.ts";
import { resumoDaBusca } from "./buscas-salvas.ts";
import { SAMPLE_PROPERTIES } from "../properties.ts";

const barra = readFileSync(new URL("../../components/busca/barra-pilulas.tsx", import.meta.url), "utf8");
const f = { ...FILTROS_PAINEL_VAZIOS };

test("o painel Datas pede a duração, com as opções e o estado do filtro Estadia (f.periodo)", () => {
  // Asserção alterada (E1390, 10/12): na barra à FF o painel das datas abre pela linha de resumo (painel-pilula-datas);
  // a duração é a mesma — as opções de OPCOES_ESTADIA, a faceta e o estado f.periodo (tocar de novo desliga).
  // Asserção alterada (E1397, 11/12): a duração mora em "Quando?" da folha "Buscar" (folha-busca.tsx), aberta pela barra.
  const folhaBusca = readFileSync(new URL("../../components/busca/folha-busca.tsx", import.meta.url), "utf8");
  const datas = folhaBusca.slice(folhaBusca.indexOf('data-testid="painel-pilula-datas"'));
  // ASSERÇÃO ALTERADA (E1415 / M10, ORDEM-DUET-2376): o grupo chama-se "Quanto tempo você quer ficar?".
  assert.match(datas, /Quanto tempo você quer ficar\?/);
  assert.match(folhaBusca, /OPCOES_ESTADIA\.map\(\(o\) => \(\{ o, fc: facetaUnica\(contar, f, "periodo", o\.valor\) \}\)\)/);
  assert.match(datas, /`pilula-datas-estadia-\$\{o\.valor\}`/);
  assert.match(datas, /periodo: f\.periodo === o\.valor \? 0 : o\.valor/);
});

test("a pílula Datas diz o período inteiro: entrada e duração, ou só uma das duas", () => {
  assert.equal(valorDaPilula("datas", f, {}), null);
  assert.equal(valorDaPilula("datas", { ...f, entrada: "2027-01-10" }, {}), "Entrada 10/01");
  assert.equal(valorDaPilula("datas", { ...f, periodo: 120 }, {}), "3–4 meses");
  assert.equal(valorDaPilula("datas", { ...f, entrada: "2027-01-10", periodo: 60 }, {}), "Entrada 10/01 · 1–2 meses");
  assert.deepEqual(OPCOES_ESTADIA.map((o) => o.valor), [60, 120, 180]); // as opções de sempre (o filtro não muda)
});

/* ── Condições do coordenador (opção (a), 03/12) ─────────────────────────────────────────────────────────────────── */

test("(1) um sítio só: a duração saiu da folha 'Mais filtros' e não conta no 'Mais filtros (N)'", () => {
  const folha = readFileSync(new URL("../../components/busca/painel-filtros-celular.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(folha, /titulo="Estadia"|OPCOES_ESTADIA|faceta-estadia-/);
  const busca = readFileSync(new URL("../../app/(public)/buscar/search-client.tsx", import.meta.url), "utf8");
  // Asserção alterada (E1390, 10/12): o número do ícone de filtros tira a duração (mora na linha de resumo da barra).
  const conta = busca.slice(busca.indexOf("const secundariosAtivos"), busca.indexOf(";", busca.indexOf("const secundariosAtivos")));
  assert.match(conta, /- \(filtrosPainel\.periodo \? 1 : 0\)/);
});

test("(3) os links não quebram: o ?periodo= de um link de hoje é lido e escrito como antes", () => {
  const busca = readFileSync(new URL("../../app/(public)/buscar/search-client.tsx", import.meta.url), "utf8");
  // Leitura e escrita do parâmetro, as mesmas de antes do I1.
  assert.match(busca, /const per = num\("periodo"\);\s*const perMap: Record<number, number> = \{ 30: 60, 60: 60, 90: 120, 120: 120, 180: 180 \};\s*if \(perMap\[per\]\) setMaxPeriod\(perMap\[per\]\);/);
  assert.match(busca, /put\("periodo", maxPeriod > 0, String\(maxPeriod\)\);/);
  // Um link de hoje (busca salva / alerta) com a duração: o resumo e a pílula dizem a mesma duração.
  const link = "local=Uberl%C3%A2ndia&entrada=2026-12-10&periodo=120";
  assert.match(resumoDaBusca(link), /3–4 meses/);
  assert.equal(valorDaPilula("datas", { ...f, entrada: "2026-12-10", periodo: 120 }, {}), "Entrada 10/12 · 3–4 meses");
  // Os valores das opções são os do ?periodo= de sempre.
  for (const o of OPCOES_ESTADIA) assert.match(resumoDaBusca(`periodo=${o.valor}`), new RegExp(o.rotulo));
});

test("(4) a duração escolhida entra na mesma conta de ocupação do E1298 (estadiaConferida → passaBloqueios)", () => {
  const painel = readFileSync(new URL("./painel-filtros.ts", import.meta.url), "utf8");
  assert.match(painel, /passaBloqueios\(p\.bloqueios, f\.entrada, f\.datasFlexiveis, estadiaConferida\(p, f\.periodo\)\)/);
  // Entrada 10/01 com um bloqueio de 01/05 a 31/05: 1–2 meses cabe (30 dias); 5–6 meses (150 dias) esbarra no bloqueio.
  const p = { ...SAMPLE_PROPERTIES[0], minPeriodDays: 30, maxPeriodDays: null, ocupacaoConferida: true, bloqueios: [{ inicio: "2027-05-01", fim: "2027-05-31" }] };
  const busca = { ...f, entrada: "2027-01-10" };
  assert.equal(passaNoPainel(p, { ...busca, periodo: 60 }), true);
  assert.equal(passaNoPainel(p, { ...busca, periodo: 180 }), false);
  assert.equal(estadiaConferida(p, 180), 150);
});
