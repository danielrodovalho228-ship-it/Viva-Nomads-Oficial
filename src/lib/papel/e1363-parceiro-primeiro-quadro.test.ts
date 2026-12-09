/*
  E1363 (09/12, defeito ao vivo — família E972/E1359): conta proprietário + parceiro aprovado (o Paulo, proprietario2). O 1º quadro de
  /dashboard/parceiro nascia com o topo de PROPRIETÁRIO e trocava para parceiro (3 de 4 entradas na ronda do Gerente; 7 de 7 entradas
  no laboratório para a conta com "parceiro" gravado sem o carimbo da escolha, e para a conta com papel activo proprietário).
  Causa: nesta página o topo só é de parceiro com a parceria APROVADA (papelDaRota). A aprovação é lida no navegador depois de montar
  (lerParceiroAprovado) e, até voltar, valia o papel guardado (E464). Quando o papel guardado/efectivo não é "parceiro escolhido", o 1º
  quadro saía proprietário. O servidor já lia a parceria ao montar o painel (E1026), mas só para o papel e só quando o papel podia
  valer como parceiro.
  Cura: o servidor lê SEMPRE a parceria activa e passa-a (parceriaAtiva) com a conta; enquanto a leitura do navegador não volta, a
  aprovação desta conta é a que o servidor leu. Igual com e sem PAINEL_SESSAO_SERVIDOR (não depende da sessão do servidor).
  Roda: node --test src/lib/papel/e1363-parceiro-primeiro-quadro.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parceiroAprovadoEnquantoLe } from "./aprovado-enquanto-le.ts";
import { papelAtivo } from "./papel-ativo.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const PAULO = { conta: "paulo", parceiro: false, parceriaAtiva: true };

test("A1: leitura do navegador por voltar — vale a parceria que o servidor leu para ESTA conta (não o papel guardado)", () => {
  assert.equal(parceiroAprovadoEnquantoLe({ lido: null, conta: "paulo", servidor: PAULO, preferencia: false }), true);
  assert.equal(parceiroAprovadoEnquantoLe({ lido: null, conta: "paulo", servidor: { ...PAULO, parceriaAtiva: false }, preferencia: true }), false);
});

test("A2: a leitura do navegador, quando volta, vence o servidor", () => {
  assert.equal(parceiroAprovadoEnquantoLe({ lido: false, conta: "paulo", servidor: PAULO, preferencia: true }), false);
  assert.equal(parceiroAprovadoEnquantoLe({ lido: true, conta: "paulo", servidor: { ...PAULO, parceriaAtiva: false }, preferencia: false }), true);
});

test("A3: leitura do servidor de OUTRA conta, sem conta, ou sem leitura — fica o papel guardado (E464, como antes)", () => {
  for (const preferencia of [true, false]) {
    assert.equal(parceiroAprovadoEnquantoLe({ lido: null, conta: "lucas", servidor: { ...PAULO, parceriaAtiva: !preferencia }, preferencia }), preferencia);
    assert.equal(parceiroAprovadoEnquantoLe({ lido: null, conta: null, servidor: { ...PAULO, parceriaAtiva: !preferencia }, preferencia }), preferencia);
    assert.equal(parceiroAprovadoEnquantoLe({ lido: null, conta: "paulo", servidor: null, preferencia }), preferencia);
    // Leitura antiga do servidor, sem o campo novo: não inventa aprovação.
    assert.equal(parceiroAprovadoEnquantoLe({ lido: null, conta: "paulo", servidor: { conta: "paulo", parceiro: false }, preferencia }), preferencia);
  }
});

test("A4: o 1º quadro de /dashboard/parceiro do Paulo (papel efectivo proprietário, nada lido no navegador) é parceiro", () => {
  for (const modo of ["owner", "tenant"] as const) {
    const parceiroAprovado = parceiroAprovadoEnquantoLe({ lido: null, conta: "paulo", servidor: PAULO, preferencia: false });
    assert.equal(papelAtivo({ admin: false, modo, parceiroEscolhido: false, parceiroAprovado, pathname: "/dashboard/parceiro" }), "parceiro");
    // Fora da área do parceiro o papel continua o escolhido (a aprovação não troca o papel sozinha).
    assert.equal(papelAtivo({ admin: false, modo, parceiroEscolhido: false, parceiroAprovado, pathname: "/dashboard" }), modo === "owner" ? "proprietario" : "morador");
  }
});

test("S1: o servidor lê a parceria activa para TODA conta e devolve-a com a conta (sem sair antes pelo papel)", () => {
  const src = ler("src/lib/papel/papel-inicial-servidor.ts");
  assert.doesNotMatch(src, /return \{ conta: user\.id, parceiro: false \}/, "saída antecipada sem a parceria");
  assert.match(src, /from\("parceiros"\)\.select\("id", \{ count: "exact", head: true \}\)\.eq\("user_id", user\.id\)\.neq\("status", "suspenso"\)/);
  // O que se devolve leva a parceria (não só o papel).
  assert.match(src, /return \{ conta: user\.id, parceiro: [^\n]*, parceriaAtiva(: [^}\n]+)? \};/);
  // Pista 3: só uma linha de parceria aprovada conta (count > 0 — conta sem linha não nasce parceira), e a falha ao ler a
  // parceria sobe como erro (não vira "não parceiro" calado no 1º quadro).
  assert.match(src, /const parceriaAtiva = \(count \?\? 0\) > 0;/);
  assert.match(src, /if \(erroPerfil \|\| erroParceria\) throw new Error/);
});

test("S2: a casca usa a parceria do servidor enquanto a leitura do navegador não volta (useParceiroAprovado)", () => {
  const src = ler("src/lib/use-papel-barra.ts");
  const corpo = src.slice(src.indexOf("export function useParceiroAprovado"));
  assert.match(corpo, /const servidor = usePapelInicialServidor\(\);/);
  assert.match(corpo, /parceiroAprovadoEnquantoLe\(\{ lido: [^}]*, conta: userId, servidor, preferencia \}\)/);
  assert.doesNotMatch(corpo, /parceiroAprovadoAgora\(/);
});
