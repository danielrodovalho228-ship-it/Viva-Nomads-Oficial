/*
  E907: a Central de Ajuda não tinha artigo sobre excluir a conta. Entra um artigo curto no tema "Segurança e conta": os dois
  caminhos (na Conta e por /excluir-conta sem entrar), o bloqueio com locação ativa e os prazos — os mesmos fatos da página
  /excluir-conta —, com o link para ela. Roda: node --test src/lib/ajuda/e907-excluir-conta.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FAQ, buscarFaq, respostaPara } from "../atendimento/faq.ts";
import { perguntasDoTema } from "./temas.ts";
import { PALAVRA_CONFIRMACAO, PRAZOS } from "../conta/apagar-conta.ts";

const artigo = FAQ.find((p) => p.id === "excluir-conta");

test("E907: o artigo existe, mora em 'Segurança e conta' e aponta para /excluir-conta", () => {
  assert.ok(artigo, "artigo excluir-conta");
  assert.equal(artigo.pergunta, "Como excluo a minha conta?");
  assert.ok(perguntasDoTema("seguranca").includes("excluir-conta"));
  assert.deepEqual(artigo.links, [{ rotulo: "Excluir a conta", href: "/excluir-conta" }]);
});

// Asserções alteradas (E1349 / ORDEM-DUET-1992): o fluxo antigo (link de confirmação por e-mail, sem entrar) saiu com a
// 0385; /excluir-conta leva à página nova. O artigo descreve o fluxo novo e os fatos vêm das mesmas constantes da tela.
test("E907: o texto traz o caminho na conta, a confirmação, o bloqueio com pendência e os prazos", () => {
  const r = respostaPara(artigo!, "visitante");
  assert.match(r, /Conta › Privacidade › "Apagar minha conta"/);
  assert.match(r, new RegExp(`escreva ${PALAVRA_CONFIRMACAO} e o código novo`));
  assert.match(r, /contrato, caução, pagamento, encerramento ou chamado em aberto[^.]*bloqueada até o encerramento/);
  assert.match(r, /na hora da confirmação/);
  // Asserção alterada (A24, linha da Code 2, 16/12): os backups de produção guardam 90 dias; a frase diz o prazo real.
  assert.match(r, /em até 90 dias/);
  // Asserção alterada (A24, decisão do coordenador, 16/12): os anos são o prazo provisório da Viva (V6), não "o prazo
  // exigido por lei". A frase diz "durante o prazo legal" e, à parte, quanto guardamos hoje, com o número da constante.
  assert.match(r, new RegExp(`durante o prazo legal\\. Hoje, guardamos esses dados por ${PRAZOS.anosDepoisDoContrato} anos`));
  // Asserção alterada (A24, 16/12): o que fica guardado é a lista da constante única (GUARDADO_POR_LEI).
  assert.match(r, /o CPF ou CNPJ ligados a eles\) fica guardado/);
  assert.doesNotMatch(r, /link de confirmação|sem entrar: na página/i);
});

test("E907: os fatos batem com a página (a /excluir-conta é pública e lê as mesmas listas e prazos)", () => {
  const antiga = readFileSync(new URL("../../app/(public)/excluir-conta/page.tsx", import.meta.url), "utf8");
  // Asserção alterada (A22, 16/12): /excluir-conta deixa de redirecionar ao painel e mostra a explicação pública (a mesma
  // de /privacidade/apagar-conta), cumprindo o que esta resposta promete.
  assert.doesNotMatch(antiga, /redirect\(/);
  assert.match(antiga, /<ExplicacaoApagarConta\b/);
  const pagina = readFileSync(new URL("../../components/account/explicacao-apagar-conta.tsx", import.meta.url), "utf8");
  for (const fato of ["LISTAS.apaga", "LISTAS.guardado", "PRAZOS.anosDepoisDoContrato", "pelo prazo da lei"]) {
    assert.ok(pagina.includes(fato), `a página usa "${fato}"`);
  }
});

test("E907: a busca da Ajuda acha o artigo", () => {
  for (const q of ["excluir conta", "apagar minha conta", "deletar conta"]) {
    assert.ok(buscarFaq(q).some((p) => p.id === "excluir-conta"), q);
  }
});
