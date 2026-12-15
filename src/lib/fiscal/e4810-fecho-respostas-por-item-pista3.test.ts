/*
  Pista 3, mordida do #4810 (@33a516d7e2, 15/12/2026). O fecho da conferência (fecharConferencia) é gravado UMA vez e
  não muda; as respostas por item (0421) só entram no texto do hash se a leitura do banco as trouxer ligadas ao item.
  Cinco mutantes sobreviviam a todos os testes (nenhum lia esta ligação):
    D16 tirar a foto da resposta da lista de hashes (a foto do item contestado fica "indisponível" no CND);
    D17 ignorar o erro da leitura das respostas por item / D18 tolerar QUALQUER erro dela (o fecho grava-se sem elas:
        um retrato a que falta a contestação, que nunca mais muda);
    D19 não passar o id do item / D20 não o ler do banco (as respostas nunca encontram o item e somem do fecho, calado).
  A trava lê a fonte (regra E1164: sem comentários) e exige cada elo.
  Roda: node --test src/lib/fiscal/e4810-fecho-respostas-por-item-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const fonte = fonteSemComentarios(readFileSync(new URL("./conferencia-fechamento.ts", import.meta.url), "utf8"));
const corpo = (() => {
  const i = fonte.indexOf("export async function fecharConferencia(");
  assert.ok(i >= 0, "fecharConferencia existe");
  const j = fonte.indexOf("\nexport ", i + 1);
  return fonte.slice(i, j < 0 ? undefined : j);
})();

test("o fecho lê o id de cada item e passa-o ao estado (sem ele, a resposta não encontra o item)", () => {
  assert.match(corpo, /from\("conferencia_itens"\)\.select\("id, [^"]*"\)/, "o id vem do banco");
  const mapa = corpo.slice(corpo.indexOf("itens: ((itens ?? [])"), corpo.indexOf("respostas: ((respostas ?? [])"));
  assert.ok(mapa.length > 0, "o mapa dos itens existe");
  assert.match(mapa, /\bid: i\.id,/, "e entra no estado");
});

test("as respostas por item vêm com o item, a decisão, o motivo, a foto e a hora", () => {
  assert.match(corpo, /from\("conferencia_item_respostas"\)\.select\("item_id, parte, decisao, motivo, foto_path, decidido_em"\)\.eq\("conferencia_id", conferenciaId\)/);
  assert.match(corpo, /itemId: r\.item_id, parte: r\.parte, decisao: r\.decisao, motivo: r\.motivo, fotoPath: r\.foto_path, decididoEm: r\.decidido_em/);
});

test("a leitura falhada das respostas por item para o fecho; só a tabela ausente (sem a 0421) é tolerada", () => {
  assert.match(corpo, /error: erroItemRespostas/);
  const falha = corpo.slice(corpo.indexOf("const falha ="), corpo.indexOf("if (falha) throw"));
  assert.ok(falha.length > 0, "a guarda da leitura existe");
  assert.match(falha, /\(erroItemRespostas && erroItemRespostas\.code !== TABELA_AUSENTE \? erroItemRespostas : null\)/);
  assert.ok(corpo.indexOf("if (falha) throw") < corpo.indexOf('rpc("fechar_conferencia"'), "antes de gravar o hash");
});

test("a foto de cada resposta entra nos hashes do fecho, antes de o texto ser montado", () => {
  const caminhos = corpo.slice(corpo.indexOf("const caminhos = ["), corpo.indexOf("for (const p of caminhos)"));
  assert.ok(caminhos.length > 0, "a lista de caminhos existe");
  assert.match(caminhos, /\(estado\.itemRespostas \?\? \[\]\)\.map\(\(r\) => r\.fotoPath\)/);
  assert.ok(corpo.indexOf("for (const p of caminhos)") < corpo.indexOf("conteudoFechamento(estado, motivo)"));
});
