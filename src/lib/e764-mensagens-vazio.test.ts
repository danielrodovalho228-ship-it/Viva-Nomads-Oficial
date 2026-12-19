// E764: o estado vazio de Mensagens não pode dizer que telefone e e-mail "aparecem depois do aceite": pelo E445 o contato nunca é trocado
// no chat e segue mascarado em qualquer fase (emergência = telefone da Viva).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEXTO_MENSAGENS_VAZIO, TITULO_MENSAGENS_VAZIO } from "./mensagens-vazio.ts";

test("E764: o texto diz a regra certa — contato nunca trocado, protegido em qualquer fase, inclusive depois do aceite", () => {
  assert.match(TEXTO_MENSAGENS_VAZIO, /nunca são trocados/);
  assert.match(TEXTO_MENSAGENS_VAZIO, /contato protegido/);
  assert.match(TEXTO_MENSAGENS_VAZIO, /inclusive depois do aceite/);
  assert.match(TEXTO_MENSAGENS_VAZIO, /emergência.*telefone da Viva/);
});

test("E764: nenhuma frase promete contato liberado depois do aceite", () => {
  assert.doesNotMatch(TEXTO_MENSAGENS_VAZIO, /só aparecem depois do aceite/);
  // Asserção alterada (Mensagens fatia 1, tela 2 do mockup de 17/12 em PT-BR, resposta 2 do §82): o título é o do mockup,
  // com "você". Mesma força: igualdade exata ao texto inteiro; a regra do contato no corpo segue travada acima.
  assert.equal(TITULO_MENSAGENS_VAZIO, "Você ainda não tem conversas");
});

test("E764: a tela de Mensagens usa o texto único (e não o antigo)", () => {
  const t = readFileSync("src/app/(dashboard)/dashboard/mensagens/messages-client.tsx", "utf8");
  // Asserção alterada (§62, 18/12): a tela lê o corpo do modo (acoesVazio.corpo); Morador e Proprietário seguem com o texto único.
  assert.match(t, /\{acoesVazio\.corpo\}/);
  const fonte = readFileSync("src/lib/painel/textos-por-modo.ts", "utf8");
  assert.match(fonte, /tenant: \{ corpo: TEXTO_MENSAGENS_VAZIO,/);
  assert.match(fonte, /owner: \{ corpo: TEXTO_MENSAGENS_VAZIO,/);
  assert.doesNotMatch(t, /só aparecem depois do aceite/);
});
