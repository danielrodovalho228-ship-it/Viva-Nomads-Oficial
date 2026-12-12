/*
  Central da equipe, fatia 1a (mockup central-equipe-sequencia-completa, tela 1 "Início da Central"): "O dia, de relance".
    1. A linha do dia, no calendário de Brasília: "Sexta, 11 de dezembro. As filas e os alertas, por urgência."
    2. As quatro contagens do topo, com o singular e o plural certos.
    3. As entradas da Central, na ordem do mockup, cada uma para a tela que já existe; as que ainda não existem (Pessoas da
       equipe e permissões, Investigações e rasto) entram com as suas fatias.
    4. "O mais antigo espera há …" e a nota das contas de teste e da equipe, que nunca entram no número (cerca 3).
    5. O alerta aberto leva a Saúde e alertas.
  Roda: node --test src/lib/central/inicio-central.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ENTRADAS_CENTRAL,
  RESUMO_DO_DIA,
  TEXTO_DIA,
  diaDeHoje,
  esperaDaFila,
  notaForaDoNumero,
  rotuloDoResumo,
  textoDoAlerta,
} from "./inicio-central.ts";

test("a linha do dia, no calendário de Brasília", () => {
  // O mockup diz "Sexta, 12 de dezembro" como exemplo; em 2026 o dia 12 de dezembro é um sábado.
  assert.equal(diaDeHoje(new Date("2026-12-11T12:00:00Z")), "Sexta, 11 de dezembro");
  assert.equal(diaDeHoje(new Date("2026-12-12T02:30:00Z")), "Sexta, 11 de dezembro", "23h30 em Brasília ainda é sexta");
  assert.equal(diaDeHoje(new Date("2026-12-12T03:30:00Z")), "Sábado, 12 de dezembro");
  assert.equal(diaDeHoje(new Date("2027-01-04T15:00:00Z")), "Segunda, 4 de janeiro");
  assert.equal(TEXTO_DIA, "As filas e os alertas, por urgência.");
});

test("as quatro contagens do topo, com singular e plural", () => {
  assert.deepEqual(RESUMO_DO_DIA, ["revisao", "documentos", "fale", "contestacoes"]);
  assert.equal(rotuloDoResumo("revisao", 3), "anúncios por rever");
  assert.equal(rotuloDoResumo("revisao", 1), "anúncio por rever");
  assert.equal(rotuloDoResumo("documentos", 2), "documentos por rever");
  assert.equal(rotuloDoResumo("documentos", 1), "documento por rever");
  assert.equal(rotuloDoResumo("fale", 5), "mensagens do Fale com a Viva");
  assert.equal(rotuloDoResumo("fale", 1), "mensagem do Fale com a Viva");
  assert.equal(rotuloDoResumo("contestacoes", 1), "contestação à espera");
  assert.equal(rotuloDoResumo("contestacoes", 0), "contestações à espera");
});

test("as entradas da Central, na ordem do mockup, para as telas que existem", () => {
  assert.deepEqual(
    ENTRADAS_CENTRAL.map((e) => [e.chave, e.rotulo, e.sub, e.href]),
    [
      ["revisao", "Revisão de anúncios", null, "/admin/revisao-anuncios"],
      ["documentos", "Documentos", "Matrículas e documentos de anúncio", "/admin/documentos"],
      // ASSERÇÃO ALTERADA (Central 4f): a entrada leva ao suporte por assunto. Antes: "Atendimento a moradores e proprietários", /admin/atendimento.
      ["fale", "Fale com a Viva", "Atendimento a moradores e proprietários, por assunto", "/admin/atendimento/assuntos"],
      ["contestacoes", "Contestações", "Divergências por decidir", "/admin/pendencias?filtro=conforto_contestacoes"],
      ["contas", "Contas e pessoas", "Procurar e ver o estado de uma conta", "/admin/usuarios"],
      ["credenciamento", "Credenciamento", "Avaliadores que se candidataram", "/admin/avaliadores#credenciamento"],
      // ASSERÇÃO ALTERADA (Central 4d): a entrada leva à tela da equipe. Antes: "Pagamentos, cauções e notas em falta", /admin/financeiro.
      ["dinheiro", "Dinheiro e documentos", "Cauções, pagamentos e recibos por emitir", "/admin/dinheiro"],
      ["numeros", "Os números da Viva", "Funil, tempos, volume e dinheiro", "/admin/funil"],
      ["equipe", "Pessoas da equipe e permissões", "Quem entra na Central e o que pode fazer", "/admin/equipe"],
      ["registo", "Registo de acções", "Quem fez o quê, e quando", "/admin/registo"],
      // ASSERÇÃO ALTERADA (Central 4e): a entrada das investigações, depois do registo. Antes: sem ela.
      ["rasto", "Investigações e rasto", "O caso inteiro de um contrato, por ordem", "/admin/rasto"],
      ["saude", "Saúde e alertas", "Cópias, sonda de saúde e erros", "/admin/sistema"],
    ]
  );
  const rotulos = ENTRADAS_CENTRAL.map((e) => e.rotulo);
  // ASSERÇÃO ALTERADA (fatia 3b): "Pessoas da equipe e permissões" entrou na lista acima. Antes: não estava ("entra com a fatia 3").
  // ASSERÇÃO ALTERADA (fatia 4e): "Investigações e rasto" entrou. Antes: não estava ("entra com a fatia 4").
  assert.ok(rotulos.includes("Investigações e rasto"));
});

test("a espera da fila e a nota do que fica fora do número", () => {
  const agora = new Date("2026-12-12T13:40:00Z");
  assert.equal(esperaDaFila("2026-12-12T09:40:00Z", agora), "O mais antigo espera há 4 horas");
  assert.equal(esperaDaFila(null, agora), "Nada à espera");
  assert.equal(notaForaDoNumero(0), null);
  assert.equal(notaForaDoNumero(1), "+ 1 de teste ou da equipe, fora do número");
  assert.equal(notaForaDoNumero(3), "+ 3 de teste ou da equipe, fora do número");
});

test("o alerta aberto leva a Saúde e alertas", () => {
  // ASSERÇÃO ALTERADA (fatia 4a): o Início conta os alertas abertos da Central (alertas_central, 0403), que só saem
  // fechados com a resolução escrita. Antes: "há 1 alerta de backup por ver." (o estado vermelho do backup).
  assert.equal(textoDoAlerta(0), null);
  assert.equal(textoDoAlerta(1), "há 1 alerta por fechar.");
  assert.equal(textoDoAlerta(2), "há 2 alertas por fechar.");
});
