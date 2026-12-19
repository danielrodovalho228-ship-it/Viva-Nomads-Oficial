/*
  Conta leva 2 — E68 (Verificação) e E71 (Ajuda). Roda: node --test src/lib/conta/leva2-e68-e71.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONTATO_AJUDA, CONTATO_LINHA, LINHAS_AJUDA } from "./ajuda.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

test("E68: a tela da Verificação escreve 'em breve' uma vez só (no estado em breve)", () => {
  const v = ler("app/(dashboard)/dashboard/verificacao/page.tsx");
  const vezes = (fonteSemComentarios(v).match(/em breve/gi) ?? []).length;
  assert.equal(vezes, 1);
  assert.match(v, /Disponível em breve, por meio de um parceiro\./);
});

test("E71: contato em destaque com a frase do atendimento; descrições das linhas; Sair dentro do cartão", () => {
  // ASSERÇÃO ALTERADA (E1385, ORDEM-DUET-2258): sem o "24 h" de atendimento.
  assert.equal(CONTATO_LINHA, "O Assistente Viva responde a qualquer hora. Quando o seu caso precisa de uma pessoa da equipe, mostramos o prazo de resposta.");
  assert.equal(CONTATO_AJUDA.rotulo, "Fale com a Viva");
  assert.deepEqual(
    LINHAS_AJUDA.map((l) => l.descricao),
    ["Guias e respostas rápidas", "As regras da plataforma", "Seus dados, suas regras"],
  );
  const tela = ler("components/account/tela-ajuda.tsx");
  // E312 (QA 31/10): o "Sair" mora só no menu da Conta — a tela de Ajuda não tem o botão.
  assert.doesNotMatch(tela, /data-testid="ajuda-sair"|Sair da conta/);
});

test("E71: artigos de custo e taxa levam a /precos; golpe e contato, a /seguranca", () => {
  const faq = ler("lib/atendimento/faq.ts");
  assert.match(faq, /const LINK_PRECOS = \{ rotulo: "[^"]+", href: "\/precos" \};/);
  assert.match(faq, /const LINK_SEGURANCA = \{ rotulo: "[^"]+", href: "\/seguranca" \};/);
  // E563: os 3 links para /precos seguem, atrás da chave PRECOS_VISIVEL.
  // Asserção alterada (E1368, Gerente 09/12): eram 3; o artigo "Taxa de serviço dos parceiros", que tinha um deles, saiu.
  assert.equal((faq.match(/links: comPortasDePrecos\(\[LINK_PRECOS\]\)/g) ?? []).length, 2);
  // Asserção alterada (E1491, 14/12): eram 2; a pergunta nova da regra anti-golpe ("nunca-pede-acesso") também leva a /seguranca.
  assert.equal((faq.match(/links: \[LINK_SEGURANCA\]/g) ?? []).length, 3);
  // Cura do lab-critico do #4714: o testid faq-link- mora em testIdDoLinkFaq (um por link); a Central usa-o.
  assert.match(ler("components/ajuda/central-ajuda.tsx"), /data-testid=\{testIdDoLinkFaq\(p\.id, i\)\}/);
  assert.match(ler("lib/ajuda/link-faq.ts"), /`faq-link-\$\{idPergunta\}`/);
});
