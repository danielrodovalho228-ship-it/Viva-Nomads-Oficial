/*
  Central da equipe, fatia 2c: no código. adminDecidirCredenciamento decide pela função decidir_credenciamento (com o
  registo de acções na mesma transação) em vez de gravar o credenciamento direto; as conferências de antes ficam
  (admin com 2FA, observador recusado, transição, critério público e direito de resposta, avaliação de teste e
  identidade). A tela diz a frase do mockup.
  Roda: node --test src/lib/vistoria/central-credenciamento.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TEXTO_CREDENCIAMENTO_DECISAO } from "../central/credenciamento-central.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));
const ACOES = ler("./actions.ts");
const PAGINA = ler("../../app/(dashboard)/admin/avaliadores/page.tsx");

function corpoDe(fonte: string, cabeca: string): string {
  const i = fonte.indexOf(cabeca);
  assert.ok(i >= 0, `achei ${cabeca}`);
  const fim = fonte.slice(i + cabeca.length).search(/\n(?:export )?(?:async )?function /);
  return fonte.slice(i, fim < 0 ? undefined : i + cabeca.length + fim);
}

test("adminDecidirCredenciamento decide pela função do banco, com o registo", () => {
  const corpo = corpoDe(ACOES, "export async function adminDecidirCredenciamento(");
  assert.match(corpo, /\.rpc\("decidir_credenciamento", \{\s*p_autor: a\.userId,\s*p_id: id,\s*p_de: c\.status,\s*p_para: para,\s*p_motivo: motivo,\s*p_parceiro: parceiroId,\s*p_criterio: criterio,?\s*\}\)/);
  assert.doesNotMatch(corpo, /\.update\(\{ status: para/);
  assert.match(corpo, /if \(eDecisao\) return \{ ok: false, erro: erroDaDecisao\(eDecisao\) \};/);
  // As conferências de antes continuam.
  assert.match(corpo, /recusaObservador\(a\.userId\)/);
  assert.match(corpo, /transicaoCredenciamento\(/);
  assert.match(corpo, /descredenciamentoValido\(/);
  assert.match(corpo, /podeAprovarParaTeste\(/);
  assert.match(corpo, /podeAtivar\(/);
});

test("a tela do credenciamento diz a frase do mockup", () => {
  assert.equal(TEXTO_CREDENCIAMENTO_DECISAO, "Aprovar liga o avaliador às vistorias da cidade dele. Recusar diz o motivo, como nas outras filas.");
  assert.match(PAGINA, /data-testid="credenciamento-central-nota"[^>]*>\s*\{TEXTO_CREDENCIAMENTO_DECISAO\}/);
});
