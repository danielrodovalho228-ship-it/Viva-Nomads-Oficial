/*
  E1488-2 (decisão do Gerente, 14/12): uma só porta dentro da aplicação para o pedido novo, /dashboard/pedidos/novo.
  Em Meus pedidos, o botão de cima ("Novo pedido", com pedidos na lista) e o estado vazio ("Fazer um pedido de moradia",
  com a lista vazia) apontam para o MESMO endereço — a regra da porta única (E1391 D9) continua: uma porta à vista.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { VAZIOS_ONBOARDING } from "./vazios.ts";

const PORTA = "/dashboard/pedidos/novo";

test("E1488-2: o estado vazio de Meus pedidos leva à porta da aplicação", () => {
  assert.equal(VAZIOS_ONBOARDING.pedidosMorador.acao.href, PORTA);
  assert.equal(VAZIOS_ONBOARDING.pedidosMorador.acao.rotulo, "Fazer um pedido de moradia");
});

test("E1488-2: o botão de cima de Meus pedidos leva ao mesmo endereço, e só com a lista cheia (D9)", () => {
  const f = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/pedidos/pedidos-client.tsx", "utf8"));
  // Asserção alterada (E1418 F2 na junção com a main, 17/12): com o limite de 2 pedidos ativos cheio, a porta de cima
  // também fecha (tela 10 do mockup); o endereço continua o mesmo.
  assert.match(f, /visiveis\.length > 0 && temVaga \? \(\s*<ButtonLink href="\/dashboard\/pedidos\/novo"/);
  assert.match(f, /<VazioOnboardingBloco vazio=\{VAZIOS_ONBOARDING\.pedidosMorador\}/);
});
