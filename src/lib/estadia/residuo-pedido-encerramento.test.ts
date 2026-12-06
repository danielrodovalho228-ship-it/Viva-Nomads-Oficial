/*
  Resíduo da varredura de funções — atualizarPedidoEncerramento (médio-baixo): a equipe conduz ou conclui o pedido de
  encerramento de um contrato. (1) A leitura do pedido não conferia o erro: na falha, "Pedido não encontrado". (2) A
  troca de status do pedido não conferia o resultado: se falhasse, ou se outra conclusão ganhasse a corrida (duplo
  clique), o fluxo seguia — contrato encerrado, evento, documento de encerramento (registrarEncerramento), serviços e
  mensagens cancelados — em dobro. Agora a leitura que falha diz "tente de novo", e a troca de status vale UMA vez:
  sem a linha trocada, nada mais acontece.
  Roda: node --test src/lib/estadia/residuo-pedido-encerramento.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const src = readFileSync(new URL("../data/estadia-actions.ts", import.meta.url), "utf8");
const fn = src.slice(src.indexOf("export async function atualizarPedidoEncerramento"), src.indexOf("\n}\n", src.indexOf("export async function atualizarPedidoEncerramento")));

test("leitura do pedido que falha → 'tente de novo', nunca 'não encontrado'", () => {
  assert.match(fn, /const \{ data: p, error: erroPedido \} = await admin\.from\("contrato_encerramento_pedidos"\)/);
  // E1260 (declarado): a frase do "não encontrado ou já concluído" vive na constante MSG_PEDIDO_RESOLVIDO.
  assert.match(src, /const MSG_PEDIDO_RESOLVIDO = "Pedido não encontrado ou já concluído\.";/);
  assert.ok(fn.indexOf("if (erroPedido) return { ok: false, erro: MSG_ENCERRAMENTO_SEM_LEITURA };") < fn.indexOf("MSG_PEDIDO_RESOLVIDO"));
});

test("a troca de status vale uma vez: sem a linha trocada, não encerra, não registra, não cancela", () => {
  // E1260 (declarado): concluir passou a ser a função do banco encerrar_contrato (0380, numa transação só com o pedido);
  // o "conduzir" troca só um pedido ainda aberto ou em condução, e as guardas vêm antes de qualquer efeito.
  assert.match(fn, /const \{ data: trocou, error: erroTroca \} = await admin\.from\("contrato_encerramento_pedidos"\)\.update\(\{ status: "em_conducao", atualizado_em: new Date\(\)\.toISOString\(\) \}\)\.eq\("id", pedido\.id\)\.in\("status", \["aberto", "em_conducao"\]\)\.select\("id"\);/);
  const guarda = fn.indexOf('if (!pedido || !["aberto", "em_conducao"].includes(pedido.status)) return { ok: false, erro: MSG_PEDIDO_RESOLVIDO };');
  const efeitos = fn.indexOf("encerrarContrato(");
  assert.ok(guarda > 0 && efeitos > 0 && guarda < efeitos, "a guarda do pedido vem antes de encerrar");
  assert.ok(fn.indexOf('if (r === "erro") return { ok: false, erro: MSG_ENCERRAMENTO_SEM_LEITURA };') > efeitos, "a falha da função não muda nada e diz 'tente de novo'");
});
