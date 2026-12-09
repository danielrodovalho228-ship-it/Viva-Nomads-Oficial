/*
  ORDEM-DUET-2169 (Pista 3), t886 com PAINEL_SESSAO_SERVIDOR=piloto: o HTML do servidor desenhava o topo do DONO para a
  conta com o papel ativo parceiro (sonda: html=["proprietario"], depois o cliente trocava para "parceiro"). No servidor e
  no 1º quadro o store ainda não tem o usuário, e as duas portas do papel (usePreferenciaParceiro e useParceiroAprovado)
  liam a conta só do store — sem conta, o que o servidor leu (E1026) não valia. A conta do quadro passa a ser a do store
  ou, enquanto ele está vazio, a da sessão lida no servidor (o contexto do E793; fora do piloto ele é null: nada muda).
  Roda: node --test src/lib/papel/t886-conta-do-servidor.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { preferenciaParceiroEfetiva } from "./papel-inicial.ts";
import { parceiroAprovadoAgora } from "./aprovado-enquanto-le.ts";

const fonte = fonteSemComentarios(readFileSync(new URL("../use-papel-barra.ts", import.meta.url), "utf8"));
const corpo = (nome: string) => {
  const i = fonte.indexOf(`export function ${nome}(`);
  assert.ok(i >= 0, nome);
  const j = fonte.indexOf("\nexport function ", i + 1);
  return fonte.slice(i, j < 0 ? undefined : j);
};

test("t886: as duas portas do papel tiram a conta do store OU da sessão lida no servidor", () => {
  for (const nome of ["usePreferenciaParceiro", "useParceiroAprovado"]) {
    assert.match(corpo(nome), /useAuthStore\(\(s\) => s\.user\?\.id\) \?\? sessaoServidor\?\.usuario\?\.id|useContaDoQuadro\(\)/, `${nome}: a conta cai na sessão do servidor`);
  }
  assert.match(fonte, /useSessaoServidor\(\)/, "lê o contexto da sessão do servidor");
  // ORDEM-DUET-2173 (Pista 3, mordida da própria trava): a conta do quadro é a que segue adiante — não basta calcular.
  assert.match(corpo("usePreferenciaParceiro"), /return preferenciaParceiroEfetiva\(\{ guardado, papelConhecido, conta, servidor \}\);/);
  const aprovado = corpo("useParceiroAprovado");
  assert.match(aprovado, /const preferencia = usePreferenciaParceiro\(\);/);
  // ASSERÇÃO ALTERADA (E1359): a mesma promessa (sem conta = false; a leitura guardada só vale para a conta que a fez; até ela voltar,
  // a preferência) passa por parceiroAprovadoEnquantoLe, que antes da preferência usa a parceria lida no servidor para esta conta.
  assert.match(aprovado, /return !!userId && parceiroAprovadoEnquantoLe\(\{ lido: lido && lido\.id === userId \? lido\.ok : null, conta: userId, servidor, preferencia \}\);/);
  assert.doesNotMatch(fonte, /useAuthStore\.getState\(\)/, "as portas não leem o store por fora do hook");
});

test("t886: no 1º quadro (store vazio), com a sessão do servidor, a conta parceiro nasce parceiro", () => {
  const servidor = { conta: "u1", parceiro: true };
  // Antes: conta do store = undefined → o que o navegador guarda (false) → topo do dono.
  assert.equal(preferenciaParceiroEfetiva({ guardado: false, papelConhecido: false, conta: undefined, servidor }), false);
  // Agora: conta = a da sessão do servidor → vale o que o servidor leu.
  const pref = preferenciaParceiroEfetiva({ guardado: false, papelConhecido: false, conta: "u1", servidor });
  assert.equal(pref, true);
  assert.equal(parceiroAprovadoAgora(null, pref), true);
});
