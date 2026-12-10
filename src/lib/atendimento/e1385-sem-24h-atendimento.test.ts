/*
  E1385 (ORDEM-DUET-2258, decisão do coordenador) — o "24 h" de ATENDIMENTO lia-se como promessa: sai da ajuda e do
  botão "Falar com a Viva" (a mesma lógica do rodapé, PR #4509). O prazo de uma pessoa é o que o esperaResposta já
  mostra no chamado; nenhum outro número. Cerca: "sessão de 24 h" (E1319/E1320) e "aviso das 24 h" (E1283) ficam.
  A trava corre o detector sobre os TEXTOS REAIS: o trecho de cada superfície lido do ficheiro, com as constantes
  resolvidas pelo valor verdadeiro de src/config/atendimento.ts.
  Roda: node --test src/lib/atendimento/e1385-sem-24h-atendimento.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as atendimentoConfig from "../../config/atendimento.ts";
import * as contaAjuda from "../conta/ajuda.ts";

/** As constantes que as superfícies usam, com o valor real. */
const atendimento: Record<string, unknown> = { ...atendimentoConfig, ...contaAjuda };
import { JANELA_24H, vinteQuatroHDeAtendimento } from "./vinte-quatro-h.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const TEXTO_AJUDA = "O Assistente Viva responde a qualquer hora. Quando o seu caso precisa de uma pessoa da equipe, mostramos o prazo de resposta.";

test("detector: '24 h' a menos de 60 caracteres de assistente/atendimento/suporte/Falar com (antes ou depois, sem caixa)", () => {
  assert.equal(JANELA_24H, 60);
  for (const t of [
    "Assistente Viva 24 h · resposta de uma pessoa em até 24 h",
    "Falar com a Viva · 24 h",
    "o suporte responde em até 24 h",
    "24 h de ATENDIMENTO",
    "24h, assistente",
    "resposta em 24 horas do suporte",
  ])
    assert.notDeepEqual(vinteQuatroHDeAtendimento(t), [], t);
});

test("detector: a fronteira dos 60 caracteres (59 de intervalo apanha, 60 não)", () => {
  assert.equal(vinteQuatroHDeAtendimento(`suporte${".".repeat(59)}24 h`).length, 1);
  assert.deepEqual(vinteQuatroHDeAtendimento(`suporte${".".repeat(60)}24 h`), []);
  assert.equal(vinteQuatroHDeAtendimento(`24 h${".".repeat(59)}suporte`).length, 1);
  assert.deepEqual(vinteQuatroHDeAtendimento(`24 h${".".repeat(60)}suporte`), []);
});

test("cerca: a sessão de 24 h (E1319/E1320) e o aviso das 24 h (E1283) não são atendimento — o detector não os apanha", () => {
  for (const t of ["A sua sessão de 24 h terminou. Entre de novo para continuar.", "Enviamos o aviso das 24 h antes da entrada.", "Sem 24 h aqui: 240 horas não contam, 124 h também não."])
    assert.deepEqual(vinteQuatroHDeAtendimento(t), [], t);
  // Só o número 24: 124 h ou 24hs ao lado do suporte não são o "24 h".
  for (const t of ["O suporte guarda 124 h de registo.", "suporte: 24hs de teste"]) assert.deepEqual(vinteQuatroHDeAtendimento(t), [], t);
});

/** O texto visível do elemento com o data-testid, com cada {CONSTANTE} trocada pelo valor real do atendimento. */
function textoReal(arquivo: string, testid: string): string {
  const fonte = fonteSemComentarios(readFileSync(new URL(`../../${arquivo}`, import.meta.url), "utf8")); // o comentário não se vê
  const m = fonte.match(new RegExp(`data-testid="${testid}"[^>]*>([\\s\\S]*?)</p>`));
  assert.ok(m, `${arquivo}: sem o elemento ${testid}`);
  const resolvido = m[1]
    .replace(/\{"\s*"\}/g, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/\{([A-Z_][A-Z0-9_]*)\}/g, (_, nome: string) => {
      const v = atendimento[nome];
      assert.equal(typeof v, "string", `${arquivo}: {${nome}} não é texto do atendimento`);
      return v as string;
    });
  assert.doesNotMatch(resolvido, /[{}]/, `${arquivo}: expressão por resolver em ${testid}`);
  return resolvido.replace(/\s+/g, " ").trim();
}

const SUPERFICIES: [string, string, string][] = [
  ["/ajuda (cartão Fale com a Viva)", "app/(public)/ajuda/page.tsx", "ajuda-promessa"],
  ["/ajuda/fale-com-a-viva (subtítulo)", "app/(public)/ajuda/fale-com-a-viva/page.tsx", "fale-promessa"],
  ["botão Falar com a Viva", "components/ajuda/falar-com-a-viva.tsx", "falar-com-a-viva"],
  ["/dashboard/conta/ajuda (cartão de contato)", "components/account/tela-ajuda.tsx", "ajuda-contato-linha"],
];

test("os textos reais da ajuda e do botão não têm '24 h' de atendimento", () => {
  for (const [nome, arquivo, testid] of SUPERFICIES) assert.deepEqual(vinteQuatroHDeAtendimento(textoReal(arquivo, testid)), [], nome);
});

test("a ajuda explica o assistente com a frase decidida (sem número), e o botão fica só 'Falar com a Viva'", () => {
  assert.equal(atendimento.TEXTO_ASSISTENTE_AJUDA, TEXTO_AJUDA);
  assert.equal(textoReal("components/account/tela-ajuda.tsx", "ajuda-contato-linha"), TEXTO_AJUDA);
  assert.equal(textoReal("app/(public)/ajuda/page.tsx", "ajuda-promessa"), TEXTO_AJUDA);
  assert.equal(textoReal("app/(public)/ajuda/fale-com-a-viva/page.tsx", "fale-promessa"), TEXTO_AJUDA);
  assert.equal(textoReal("components/ajuda/falar-com-a-viva.tsx", "falar-com-a-viva"), "Falar com a Viva");
  assert.doesNotMatch(TEXTO_AJUDA, /\d/, "o prazo é o do esperaResposta: nenhum número escrito");
});
