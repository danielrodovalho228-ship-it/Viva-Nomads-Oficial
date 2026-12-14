/*
  Regra: a Viva Nomads só emite nota do que ela vende (assinatura e comissão,
  para o proprietário). O aluguel é do proprietário: recibo, não nota da Viva;
  o inquilino não paga nada à Viva. Nenhuma tela pública promete o contrário.
  Roda: node --test src/lib/nota-fiscal-textos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("/empresas: recibo da estadia em nome do proprietário, sem nota da Viva para a empresa", () => {
  const s = ler("app/(public)/empresas/page.tsx");
  assert.match(s, /Recibo mensal da estadia emitido pelo proprietário \+ contrato assinado, que podem ser usados no reembolso conforme a política da sua empresa\. A Viva Nomads não cobra nada do morador\./);
  assert.doesNotMatch(s, /nota fiscal/i);
});

test("busca: filtro 'Emite nota fiscal' pela declaração do dono PJ/MEI (E574), sem a chave do selo antigo", () => {
  const s = ler("app/(public)/buscar/search-client.tsx");
  // E574 (decisão do Daniel, 04/11): o filtro vale para todos — só entra o dono PJ/MEI que declarou emitir nota da
  // locação (PF gera o Recibo de Locação e nunca entra). O selo antigo do imóvel (issues_invoice) saiu na tarefa 63.
  assert.match(s, /notaOnly: invoiceOnly,/);
  assert.match(s, /if \(on\("nota"\)\) setInvoiceOnly\(true\);/);
  assert.doesNotMatch(s, /SELO_NF_UI/);
  const folha = ler("components/busca/painel-filtros-celular.tsx");
  // Asserção alterada (E1390, 10/12): na folha à FF o filtro é uma caixa de marcar da seção "Só na Viva" (mesma faceta).
  assert.match(folha, /<Caixa f=\{facetaInterruptor\(contar, rascunho, "notaOnly"\)\} ativo=\{rascunho\.notaOnly\}/);
  assert.match(folha, /\{ROTULO_FILTRO_NOTA_LOCACAO\}/);
  assert.doesNotMatch(folha, /comNotaFiscal/);
});

test("editor: sem o interruptor 'emite Nota Fiscal do valor mensal' (o aluguel tem recibo, não nota)", () => {
  const s = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-preco.tsx");
  // Asserção alterada (tarefa 63, Gerente, 14/12): antes o interruptor existia atrás da chave SELO_NF_UI; pelo modelo
  // decidido o aluguel não tem nota fiscal, tem recibo automático — o interruptor e a chave saem (o dado fica).
  assert.equal(s.indexOf("Este imóvel emite Nota Fiscal do valor mensal"), -1);
  assert.doesNotMatch(s, /SELO_NF_UI/);
});

test("/precos: sem card nem promessa de 'Nota fiscal dos serviços' (#23)", () => {
  const s = ler("app/(public)/precos/page.tsx");
  assert.doesNotMatch(s, /nota fiscal|\bNF\b|NFSE_ATIVA|Receipt/i);
});
