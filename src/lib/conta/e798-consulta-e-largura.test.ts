/*
  Dois defeitos do E798 achados pelo t1660 (E744, passo 9), corrigidos no mesmo PR:
   1. No computador, o proxy mandava /dashboard/conta para /dashboard/conta/perfil SEM a consulta. O link antigo
      /dashboard/conta?linkedin=conectado#confianca chegava a Segurança sem o ?linkedin=…, e o retorno do selo do
      LinkedIn não aparecia. A regra das âncoras antigas é levar a busca junto (secoes.test.ts).
   2. O proxy confia no cookie da largura. Com o cookie dizendo "larga" num aparelho de tela estreita (janela
      estreitada ou tablet girado com o painel fechado), a primeira abertura de /dashboard/conta caía no Perfil; pelo
      E492, no celular /dashboard/conta é o menu da Conta. O proxy agora marca esse redirecionamento, e o Perfil,
      se a tela for estreita, corrige o cookie e volta ao menu.
  Roda: node --test src/lib/conta/e798-consulta-e-largura.test.ts. Na tela: t1660.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { redirecionamentoDaConta } from "./redirecionar-no-servidor.ts";

test("computador: /dashboard/conta vai ao Perfil levando a consulta", () => {
  const larga = (q: string) => redirecionamentoDaConta("/dashboard/conta", new URLSearchParams(q), "larga");
  assert.equal(larga(""), "/dashboard/conta/perfil");
  assert.equal(larga("linkedin=conectado"), "/dashboard/conta/perfil?linkedin=conectado");
  assert.equal(larga("a=1&b=x y"), "/dashboard/conta/perfil?a=1&b=x+y");
  // Pista 3 (ORDEM-DUET-2114): a consulta segue CODIFICADA; um valor com "&" ou "=" codificados não vira dois parâmetros.
  assert.equal(larga("v=a%26b%3Dc&r=%2Fdashboard%3Fx%3D1"), "/dashboard/conta/perfil?v=a%26b%3Dc&r=%2Fdashboard%3Fx%3D1");
  // Celular e 1ª visita seguem sem redirecionar (a página, no navegador, já leva a consulta).
  assert.equal(redirecionamentoDaConta("/dashboard/conta", new URLSearchParams("linkedin=conectado"), "estreita"), null);
  assert.equal(redirecionamentoDaConta("/dashboard/conta", new URLSearchParams("linkedin=conectado"), undefined), null);
});

// ASSERÇÃO ALTERADA (ORDEM-DUET-2101, junção da main): os três testes do defeito 2 (cookie da largura desatualizado:
// a marca do proxy e a volta ao menu no Perfil) saíram daqui. O mesmo comportamento entrou na main pelo E979, com outros
// nomes (vn-conta-proxy, voltarAoMenuDaConta, VoltarAoMenuSeTelaEstreita) e travas próprias em
// e979-cookie-da-largura-desatualizado.test.ts. Fica só o defeito 1 (a consulta), que a main ainda não tinha.
