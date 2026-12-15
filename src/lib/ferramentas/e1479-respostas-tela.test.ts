/*
  E1479 (Pista 4, ronda 6 sobre a F0, tela 21 "Respostas rápidas"): a lista das respostas salvas primeiro (cada uma com
  "1 toque"), "Nova resposta rápida" contornado em largura total, e o formulário (com os modelos) só quando se pede, se
  edita, ou ainda não há nenhuma salva. O "Salvar" sai do preto fora da paleta para o botão da casa. O limite é o do
  mockup aprovado, 25 (decisão do Gerente de 13/12), lido de LIMITE_RESPOSTAS.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { formularioAberto, CTX_RESPOSTAS, CTA_NOVA_RESPOSTA, UM_TOQUE } from "./respostas-tela.ts";
import { LIMITE_RESPOSTAS } from "../respostas/regras.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");

test("R1 o formulário: aberto ao editar ou ao pedir; fechado com a lista e sem pedido, mesmo sem nenhuma salva", () => {
  // ASSERÇÃO ALTERADA (F0-4, Pista 4, 14/12): sem nenhuma salva, a tela também abre na lista e no botão.
  assert.equal(formularioAberto({ pedido: false, editando: false, salvas: 0 }), false);
  assert.equal(formularioAberto({ pedido: false, editando: false, salvas: 3 }), false);
  assert.equal(formularioAberto({ pedido: true, editando: false, salvas: 3 }), true);
  assert.equal(formularioAberto({ pedido: false, editando: true, salvas: 3 }), true);
});

test("R2 os textos da tela 21, com o limite do código", () => {
  assert.equal(CTX_RESPOSTAS, `Até ${LIMITE_RESPOSTAS} respostas salvas para usar na conversa com 1 toque. A mensagem do seu anúncio vem primeiro.`);
  assert.equal(CTA_NOVA_RESPOSTA, "Nova resposta rápida");
  assert.equal(UM_TOQUE, "1 toque");
});

test("R3 a tela: a lista antes do formulário, '1 toque' em cada uma, o botão contornado em largura total, e o Salvar da paleta", () => {
  const t = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/respostas-rapidas/respostas-tela.tsx"));
  assert.ok(t.indexOf('aria-label="Respostas salvas"') < t.indexOf('data-testid="resposta-form"'), "a lista vem primeiro");
  assert.match(t, /\{UM_TOQUE\}/);
  assert.match(t, /formularioAberto\(\{ pedido: aberto, editando: edicao\.id !== null, salvas: inicial\.length \}\)/);
  assert.match(t, /variant="secondary"[^>]*className="[^"]*w-full[^"]*"[^>]*data-testid="resposta-nova"/);
  assert.match(t, /\{CTA_NOVA_RESPOSTA\}/);
  assert.match(t, /<Button type="submit" variant="primary"[^>]*data-testid="resposta-salvar"/);
  assert.doesNotMatch(t, /bg-ink/);
  // Depois de salvar, o formulário fica aberto: "Resposta salva." e a contagem continuam à vista (t347).
  assert.match(t, /if \(r\.ok\) \{\s*setEdicao\(\{ id: null, titulo: "", texto: "" \}\);\s*setAberto\(true\);/);
  const p = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/respostas-rapidas/page.tsx"));
  assert.match(p, /subtitle=\{CTX_RESPOSTAS\}/);
  // A regra dos contatos continua à vista, no formulário.
  assert.match(t, /Telefone, e-mail, link de WhatsApp, rede social ou documento não podem ir no texto/);
});
