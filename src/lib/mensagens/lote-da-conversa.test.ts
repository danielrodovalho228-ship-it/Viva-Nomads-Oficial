/*
  §28/§29 (desempenho do morador, camada de dados das Mensagens) — abrir uma conversa custa UMA ação do servidor.
  Roda: node --test --experimental-strip-types src/lib/mensagens/lote-da-conversa.test.ts

  Medido no laboratório (17/12): abrir a conversa disparava 4 ações (visita, visita de avaliação, ficha do pet, cartões
  da conversa), e o Next despacha as ações uma de cada vez por cliente (docs: server-actions › Sequential dispatch): 4
  idas e voltas em fila, cada uma com a sua confirmação de sessão. Agora uma ação lê as quatro em paralelo no servidor
  (o "lote") e cada cartão recebe a sua parte. O cartão só lê sozinho quando é usado fora da conversa (sem lote) ou
  quando relê depois de uma ação nele (ex.: retirar a contraproposta).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { leSozinho, parteDoLote, valorDoCartao } from "./lote-da-conversa.ts";

const RAIZ = join(import.meta.dirname, "..", "..", "..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

test("leSozinho: sem lote (undefined) ou numa releitura; com lote (mesmo ainda a caminho), espera o lote", () => {
  assert.equal(leSozinho(undefined, 0), true);
  assert.equal(leSozinho(undefined, 2), true);
  assert.equal(leSozinho(null, 0), false); // o lote desta conversa ainda não chegou
  assert.equal(leSozinho({ chave: "a", valor: 1 }, 0), false);
  assert.equal(leSozinho({ chave: "a", valor: 1 }, 1), true); // releitura depois de uma ação
});

test("valorDoCartao: o que foi lido sozinho para ESTA conversa vence; senão o lote DESTA conversa; nunca o de outra", () => {
  assert.equal(valorDoCartao(null, { chave: "a", valor: "lote" }, "a"), "lote");
  assert.equal(valorDoCartao({ chave: "a", valor: "relido" }, { chave: "a", valor: "lote" }, "a"), "relido");
  assert.equal(valorDoCartao({ chave: "b", valor: "outra" }, { chave: "a", valor: "lote" }, "a"), "lote");
  assert.equal(valorDoCartao(null, { chave: "b", valor: "outra" }, "a"), null);
  assert.equal(valorDoCartao({ chave: "b", valor: "outra" }, null, "a"), null);
  assert.equal(valorDoCartao(null, undefined, "a"), null);
  assert.equal(valorDoCartao(null, { chave: "a", valor: null }, "a"), null);
});

test("parteDoLote: sem lote → undefined; lote a caminho ou de OUTRA conversa → null; o desta conversa → a parte certa (LO-1)", () => {
  type L = { visita: string; avaliacao: string };
  const desta = { chave: "conv-A", valor: { visita: "visita-A", avaliacao: "aval-A" } };
  const daOutra = { chave: "conv-B", valor: { visita: "visita-B", avaliacao: "aval-B" } };
  // Sem chave do lote (conversa sem lote): o cartão lê sozinho.
  assert.equal(parteDoLote<L, "visita">(desta, null, "visita"), undefined);
  // Lote ainda a caminho: espera-o, sem valor.
  assert.equal(parteDoLote<L, "visita">(null, "conv-A", "visita"), null);
  // Lote de OUTRA conversa (troca de conversa antes do novo lote chegar): nunca entrega o valor dela.
  assert.equal(parteDoLote<L, "visita">(daOutra, "conv-A", "visita"), null);
  assert.equal(parteDoLote<L, "avaliacao">(daOutra, "conv-A", "avaliacao", "conv-A:aval"), null);
  // Lote desta conversa: a parte do campo pedido, com a chave do lote…
  assert.deepEqual(parteDoLote<L, "visita">(desta, "conv-A", "visita"), { chave: "conv-A", valor: "visita-A" });
  // …ou com a chave do cartão, quando o cartão tem a sua (avaliação).
  assert.deepEqual(parteDoLote<L, "avaliacao">(desta, "conv-A", "avaliacao", "conv-A:aval"), {
    chave: "conv-A:aval",
    valor: "aval-A",
  });
});

test("a ação do lote lê as quatro em paralelo, cada uma com a mesma função de antes; falha de uma → só ela vazia", () => {
  const a = ler("src/lib/data/abrir-conversa-actions.ts");
  assert.match(a, /^"use server";/);
  assert.match(a, /export async function dadosAoAbrirConversa\(/);
  assert.match(a, /await Promise\.all\(\[/);
  assert.match(a, /visitaDaConversa\(p\.propertyId, p\.outroId\)\.catch\(\(\) => null\)/);
  assert.match(a, /p\.comAvaliacao \? avaliacaoNaConversa\(p\.propertyId\)\.catch\(\(\) => null\) : null/);
  assert.match(a, /resumoFichaPets\(\{ propertyId: p\.propertyId, tenantId: p\.outroId \}\)\.catch\(\(\) => null\)/);
  assert.match(a, /p\.comCartoes \? cartoesDaConversa\(p\.propertyId, p\.outroId\)\.catch\(\(\) => null\) : null/);
});

test("a conversa aberta pede o lote uma vez e entrega a parte de cada cartão", () => {
  const c = ler("src/app/(dashboard)/dashboard/mensagens/messages-client.tsx");
  assert.equal((c.match(/dadosAoAbrirConversa\(/g) ?? []).length, 1);
  assert.match(c, /<VisitaNaConversa propertyId=\{active\.propertyId\} outroId=\{active\.otherId\} inicial=\{parteDoLote\(lote, chaveLote, "visita"\)\} \/>/);
  assert.match(c, /<AvaliacaoNaConversaCartao propertyId=\{active\.propertyId\} inicial=\{parteDoLote\(lote, chaveLote, "avaliacao", active\.propertyId\)\}/);
  assert.match(c, /useCartoesDaConversa\(active\?\.propertyId, active\?\.otherId, [^;]*, parteDoLote\(lote, chaveLote, "cartoes"\)\)/);
  // A ficha do pet só monta quando o lote desta conversa chegou (ela lê o resumo uma vez, ao montar).
  assert.match(c, /\{!demo && active\.propertyId && active\.otherId && loteDaConversa && \(\s*<FichaPetCandidatura/);
  assert.match(c, /alvo=\{loteDaConversa\.pets \? \{ leadId: loteDaConversa\.pets\.leadId \} : \{ propertyId: active\.propertyId, tenantId: active\.otherId \}\}/);
  assert.match(c, /resumo=\{loteDaConversa\.pets\?\.resumo \?\? null\}/);
});

test("cada cartão usa a regra do lote: espera-o, e só lê sozinho sem lote ou na releitura", () => {
  for (const [arquivo, acao] of [
    ["src/app/(dashboard)/dashboard/mensagens/messages-client.tsx", "visitaDaConversa(propertyId, outroId)"],
    ["src/components/vistoria/avaliacao-na-conversa.tsx", "avaliacaoNaConversa(propertyId)"],
    ["src/components/mensagens/cartoes-conversa.tsx", "cartoesDaConversa(propertyId, outroId)"],
  ] as const) {
    const s = ler(arquivo);
    assert.match(s, /import \{[^}]*\bleSozinho\b[^}]*\bvalorDoCartao\b[^}]*\} from "@\/lib\/mensagens\/lote-da-conversa";/, arquivo);
    const i = s.indexOf(acao);
    assert.ok(i > 0, `${arquivo}: ${acao}`);
    const antes = s.slice(Math.max(0, i - 400), i);
    assert.match(antes, /if \(!leSozinho\(inicial, (versao|leitura)\)\) return;/, arquivo);
  }
});
