/*
  E1493 — Conta › Pagamentos igual ao mockup perfil-07 (docs/capturas/conta-a7/mockup-perfil-07-pagamentos.png).
  O desenho tem dois cartões, por esta ordem: "Como você recebe (proprietário)" com a chave Pix, e "Para suas estadias
  (morador)". Sai o cartão "Como você recebe (parceiro)" (oferta de serviços, 90/10, "Cadastrar meu serviço"). O do
  proprietário aparece para toda a conta: os dois papéis estão ativos em simultâneo (conta única, E1494), não só para
  quem já tem anúncio.
  Roda: node --test --experimental-strip-types src/lib/conta/e1493-pagamentos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const TELA = "src/components/account/pagamentos-conta.tsx";
const TEXTOS = "src/lib/conta/tela-pagamentos.ts";

test("P-1: sem o cartão do parceiro — nem o cartão, nem os textos, nem a ponte para /dashboard/parceiro", () => {
  const tela = ler(TELA);
  for (const x of [
    /conta-pag-parceiro/,
    /conta-parceiro-/,
    /PHOTOS\.pagamentos\.parceiro/,
    /useParceiroAprovado/,
    /\/dashboard\/parceiro/,
    /TITULO_PARCEIRO|NOTA_PARCEIRO|CONVITE_PARCEIRO|BOTAO_PARCEIRO/,
    /Cadastrar meu servi/,
  ])
    assert.doesNotMatch(tela, x, String(x));
  const textos = ler(TEXTOS);
  assert.doesNotMatch(textos, /parceiro\)|Cadastrar meu servi|PCT_PARCEIRO_RECEBE|PCT_TAXA_SERVICO_PARCEIROS|BOTAO_PARCEIRO|CONVITE_PARCEIRO/);
});

test("P-2: 'Como você recebe (proprietário)' com a chave Pix para toda a conta — não depende de já ter anúncio", () => {
  const tela = ler(TELA);
  const cartao = tela.indexOf("<CartaoComFoto foto={PHOTOS.pagamentos.proprietario}");
  assert.ok(cartao > 0, "o cartão do proprietário existe");
  assert.doesNotMatch(tela.slice(Math.max(0, cartao - 40), cartao), /dono\s*&&\s*\(?\s*$/, "o cartão não fica atrás do 'dono &&'");
  // A leitura da chave não espera o papel de dono.
  const efeito = tela.slice(tela.indexOf("useEffect("), tela.indexOf("minhaChavePix()"));
  assert.doesNotMatch(efeito, /if \(!dono\) return/);
  assert.match(tela, /data-testid="conta-pix-chave"/, "o campo da chave");
  assert.match(tela, /data-testid="conta-pix-copiar"/, "o botão de copiar da chave salva");
});

test("P-3: a ordem do desenho — proprietário, depois morador; o Plano do dono vem depois dos dois", () => {
  const tela = ler(TELA);
  const prop = tela.indexOf('testId="conta-pix"');
  const mor = tela.indexOf('testId="conta-pag-morador"');
  const plano = tela.indexOf("<PlanoGestorConta");
  assert.ok(prop > 0 && mor > 0 && plano > 0);
  assert.ok(prop < mor, "proprietário antes do morador");
  assert.ok(mor < plano, "o Plano depois dos dois cartões do desenho");
  assert.match(tela, /\{dono && <PlanoGestorConta \/>\}/, "o Plano segue só para quem tem anúncio");
});
