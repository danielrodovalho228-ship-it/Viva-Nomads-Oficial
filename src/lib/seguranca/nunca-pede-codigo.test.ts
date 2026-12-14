/*
  Segurança F3c — a página "A Viva nunca pede o seu código" (/seguranca/codigo): para que serve o código, o que a Viva
  nunca pede e o que fazer se alguém pediu. Textos numa fonte só (nunca-pede-codigo.ts); a página e os caminhos até
  ela leem daqui.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  HREF_NUNCA_PEDE_CODIGO,
  NUNCA_PEDIMOS,
  PARA_QUE_SERVE,
  RESUMO_NUNCA_PEDE_CODIGO,
  SE_PEDIRAM,
  TITULO_NUNCA_PEDE_CODIGO,
} from "./nunca-pede-codigo.ts";
import { TAMANHO_CODIGO } from "./codigo-acesso.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const PAGINA = "src/app/(public)/seguranca/codigo/page.tsx";

test("NC-1 o título, o endereço e o resumo", () => {
  assert.equal(HREF_NUNCA_PEDE_CODIGO, "/seguranca/codigo");
  assert.equal(TITULO_NUNCA_PEDE_CODIGO, "A Viva nunca pede o seu código");
  assert.match(RESUMO_NUNCA_PEDE_CODIGO, new RegExp(`código de ${TAMANHO_CODIGO} dígitos`));
  assert.match(RESUMO_NUNCA_PEDE_CODIGO, /é só seu/);
  assert.match(RESUMO_NUNCA_PEDE_CODIGO, /nem por chat, chamado, e-mail, WhatsApp ou telefone/);
});

test("NC-2 para que serve: entrar, dinheiro e apagar a conta (os três lugares que pedem o código hoje)", () => {
  assert.equal(PARA_QUE_SERVE.length, 3);
  assert.match(PARA_QUE_SERVE[0], /Entrar/);
  assert.match(PARA_QUE_SERVE[1], /chave Pix e os dados fiscais/);
  assert.match(PARA_QUE_SERVE[2], /apagar a conta/);
});

test("NC-3 o que nunca pedimos: o código, a senha, os códigos de recuperação e Pix fora do contrato", () => {
  assert.equal(NUNCA_PEDIMOS.length, 4);
  assert.match(NUNCA_PEDIMOS[0], /código/);
  assert.match(NUNCA_PEDIMOS[1], /senha/);
  assert.match(NUNCA_PEDIMOS[2], /códigos de recuperação/);
  assert.match(NUNCA_PEDIMOS[3], /Pix ou depósito fora do contrato/);
});

test("NC-4 se alguém pediu: não passar, Não fui eu, a senha e avisar a Viva", () => {
  assert.equal(SE_PEDIRAM.length, 4);
  assert.match(SE_PEDIRAM[0], /Não passe o código/);
  assert.match(SE_PEDIRAM[1], /"Não fui eu"/);
  assert.match(SE_PEDIRAM[1], /"Fechar as outras sessões"/);
  assert.match(SE_PEDIRAM[2], /troque a senha/);
  assert.match(SE_PEDIRAM[3], /"Segurança, golpe ou pagamento por fora"/);
});

test("NC-5 a página pública: título, as três listas, Fale com a Viva, canônica e sitemap", () => {
  const p = ler(PAGINA);
  assert.match(p, /alternates: \{ canonical: HREF_NUNCA_PEDE_CODIGO \}/);
  assert.match(p, /<h1[^>]*>\s*\{TITULO_NUNCA_PEDE_CODIGO\}\s*<\/h1>/);
  for (const [lista, id] of [["PARA_QUE_SERVE", "codigo-serve"], ["NUNCA_PEDIMOS", "codigo-nunca"], ["SE_PEDIRAM", "codigo-se-pediram"]]) {
    assert.match(p, new RegExp(`data-testid="${id}"[\\s\\S]*?\\{${lista}\\.map`), lista);
  }
  assert.match(p, /href=\{`\$\{HREF_FALE_COM_A_VIVA\}\?novo=1`\}/);
  assert.match(ler("src/app/sitemap.ts"), /"\/seguranca",\n(\s*\/\/.*\n)?\s*"\/seguranca\/codigo",/);
});

test("NC-6 os caminhos até a página: Sua segurança, Conta › Segurança e a Central de ajuda", () => {
  assert.match(ler("src/app/(public)/seguranca/page.tsx"), /href=\{HREF_NUNCA_PEDE_CODIGO\}[\s\S]{0,200}data-testid="seguranca-nunca-pede-codigo"/);
  assert.match(ler("src/components/seguranca/portas-dificeis.tsx"), /href=\{HREF_NUNCA_PEDE_CODIGO\}[\s\S]{0,200}data-testid="porta-nunca-pede-codigo"/);
  const faq = ler("src/lib/atendimento/faq.ts");
  assert.match(faq, /const LINK_NUNCA_PEDE_CODIGO = \{ rotulo: TITULO_NUNCA_PEDE_CODIGO, href: HREF_NUNCA_PEDE_CODIGO \};/);
  for (const id of ["email-confirmacao", "senha", "recuperar-acesso"]) {
    const i = faq.indexOf(`id: ${id === "recuperar-acesso" ? "RECUPERAR_ACESSO.id" : `"${id}"`}`);
    assert.ok(i > 0, id);
    const bloco = faq.slice(i, faq.indexOf("\n  },", i));
    assert.match(bloco, /LINK_NUNCA_PEDE_CODIGO/, id);
  }
});
