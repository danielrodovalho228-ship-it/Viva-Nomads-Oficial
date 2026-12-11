/*
  I4 — fecho da Pista 3 (mordida do PR 4317). Fugas que estas travas fecham:
  A2 o texto muda de sentido e guarda as palavras-chave; A3/A9 o aviso (ou a caixa vazia) aparece com a chave desligada;
  A5/A6/A7 o aviso some do ecrã sem a classe "hidden" (sr-only, style display:none, invisible só no celular).
  A prova no ecrã, nas duas larguras, é a t2251.
  Roda: node --test src/lib/pedidos/i4-pre-lancamento-fecho.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AVISO_PEDIDO_PRE_LANCAMENTO } from "./pre-lancamento.ts";

const pagina = readFileSync(new URL("../../app/(public)/pedidos/novo/page.tsx", import.meta.url), "utf8");

test("I4 fecho (A2): o texto do aviso é exatamente o proposto", () => {
  assert.equal(
    AVISO_PEDIDO_PRE_LANCAMENTO,
    "Estamos em pré-lançamento: ainda há poucos proprietários na plataforma. Seu pedido fica publicado e pode ser respondido por quem anunciar na sua cidade, mas as respostas podem demorar.",
  );
});

test("I4 fecho (A3/A9): a chave entra uma vez e o aviso só abre com o valor dela", () => {
  assert.equal(pagina.split("avisoPedidoPreLancamento(").length - 1, 1, "uma só chamada à função do aviso");
  assert.equal(pagina.split("PRE_LANCAMENTO").length - 1, 2, "PRE_LANCAMENTO só no import e na chamada");
  assert.match(pagina, /\nconst avisoPreLancamento = avisoPedidoPreLancamento\(PRE_LANCAMENTO\);\n/);
  assert.equal(pagina.split("avisoPreLancamento").length - 1, 3, "a constante: declarada, na condição e no texto");
});

// Asserção alterada (E1391 D11, 11/12): a edição do pedido (?editar=) não repete o aviso — a pessoa já publicou e já o
// leu; o bloco continua letra a letra, aberto só pela chave e fechado só na edição.
test("I4 fecho (A3/A5/A6/A7/A9): o bloco do aviso é este, letra a letra — nada que o esconda ou o abra sem a chave", () => {
  const ini = pagina.indexOf("      {avisoPreLancamento && !editarId && (\n");
  assert.ok(ini > 0, "a condição abre com o valor da chave");
  const fim = pagina.indexOf("      )}\n", ini);
  assert.equal(
    pagina.slice(ini, fim + "      )}\n".length),
    [
      "      {avisoPreLancamento && !editarId && (",
      '        <p className="mt-3 flex gap-2 rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm text-ink" data-testid="pedido-aviso-pre-lancamento">',
      '          <Info className="mt-1 h-4 w-4 shrink-0 text-forest" aria-hidden />',
      "          <span>{avisoPreLancamento}</span>",
      "        </p>",
      "      )}",
      "",
    ].join("\n"),
  );
});
