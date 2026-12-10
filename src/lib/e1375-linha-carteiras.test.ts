/*
  E1375 (parte da Code 1; linha aprovada pelo coordenador sem condições, 10/12) e E1376.
    • /para-proprietarios: a linha das carteiras fica NUA — um parágrafo só com "Carteira a partir de 20 imóveis ou
      administradora de imóveis: fale com a Viva.", e a frase leva ao canal geral de contacto (HREF_FALE_CARTEIRAS, do
      #4486: o chamado da categoria "carteira"), NUNCA ao formulário do plano gestor (/plano-gestor, /precos#carteiras,
      /api/plano-gestor, PlanoGestorForm);
    • E1376: o aviso do simulador deixa "números ilustrativos" e diz "um exemplo", a fórmula da casa (o teaser público
      já diz "O simulador abre com um exemplo").
    • condição do coordenador ao #4489 (10/12): no bloco da taxa, a ordem é a escada de taxas, depois a frase da
      mensalidade ("Sem mensalidade: o cadastro é grátis e a taxa só é cobrada quando você aluga.") e a linha das
      carteiras POR ÚLTIMO; nenhum parágrafo depois dela fala de mensalidade.
  Roda: node --test src/lib/e1375-linha-carteiras.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { TEXTO_CARTEIRAS } from "../config/planos.ts";
import { HREF_FALE_CARTEIRAS, HREF_FALE_COM_A_VIVA_GERAL } from "../config/plano-gestor-publico.ts";
import { AVISO_EXEMPLO } from "./exemplo-simulador.ts";
import { TEASER_SIMULADOR } from "./simulador-na-conta.ts";

const PP = fonteSemComentarios(readFileSync(new URL("../app/(public)/para-proprietarios/page.tsx", import.meta.url), "utf8"));
const linha = () => /<p [^>]*data-testid="anunciar-carteiras"[^>]*>([\s\S]*?)<\/p>/.exec(PP);

test("E1375-1: a linha é a frase aprovada, sem mais nada", () => {
  assert.equal(TEXTO_CARTEIRAS, "Carteira a partir de 20 imóveis ou administradora de imóveis: fale com a Viva.");
  const m = linha();
  assert.ok(m, "a linha das carteiras tem o seu parágrafo (data-testid=anunciar-carteiras)");
  // Nua: dentro do parágrafo só a ligação com a frase — nem "Sem mensalidade", nem preços, nem outra frase.
  assert.match(m[1].trim(), /^<Link\s+href=\{HREF_FALE_CARTEIRAS\}[^>]*>\s*\{TEXTO_CARTEIRAS\}\s*<\/Link>$/);
  assert.equal(PP.split("{TEXTO_CARTEIRAS}").length - 1, 1, "a frase aparece uma vez só na página");
});

test("E1375-2: a ligação é o canal geral de contacto (chamado da categoria carteira), nunca o plano gestor", () => {
  assert.equal(HREF_FALE_CARTEIRAS, "/ajuda/fale-com-a-viva?categoria=carteira");
  assert.ok(HREF_FALE_CARTEIRAS.startsWith(`${HREF_FALE_COM_A_VIVA_GERAL}?`));
  assert.match(PP, /import \{ HREF_FALE_CARTEIRAS \} from "@\/config\/plano-gestor-publico";/);
  const semImports = PP.replace(/^import [^\n]*\n/gm, "");
  assert.doesNotMatch(semImports, /plano-gestor|precos#carteiras|PlanoGestorForm/);
});

test("E1375-3: a ordem da faixa da taxa segue: abertura → faixas → carteiras → o parágrafo seguinte", () => {
  const i = PP.indexOf('data-testid="anunciar-taxa"');
  const bloco = PP.slice(i, PP.indexOf("</BannerTopo>", i));
  const [a, l, c] = ["{INTRO_ESCADA_TAXAS}", "anunciar-taxa-faixas", 'data-testid="anunciar-carteiras"'].map((x) => bloco.indexOf(x));
  assert.ok(a >= 0 && a < l && l < c, "abertura, faixas, carteiras");
});

const FRASE_MENSALIDADE = "Sem mensalidade: o cadastro é grátis e a taxa só é cobrada quando você aluga.";

test("E1375-4: a linha das carteiras é o último parágrafo do bloco da taxa, depois da frase da mensalidade", () => {
  const i = PP.indexOf('data-testid="anunciar-taxa"');
  const bloco = PP.slice(i, PP.indexOf("</BannerTopo>", i));
  const fim = bloco.indexOf("</div>");
  const dentro = bloco.slice(0, fim);
  const c = dentro.indexOf('data-testid="anunciar-carteiras"');
  assert.ok(c > 0, "a linha das carteiras está no bloco");
  const depois = dentro.slice(dentro.indexOf("</p>", c) + 4);
  assert.equal(depois.trim(), "", "nada depois da linha das carteiras no bloco");
  const antes = dentro.slice(0, c);
  const [l, m] = [antes.indexOf("anunciar-taxa-faixas"), antes.indexOf(FRASE_MENSALIDADE)];
  assert.ok(l >= 0 && m > l, "escada, depois a frase da mensalidade, depois as carteiras");
  // A frase, à letra, nos dois ramos da bandeira dos preços; e nenhuma outra menção a mensalidade fora dela.
  assert.equal(dentro.split(FRASE_MENSALIDADE).length - 1, 2);
  assert.equal((dentro.match(/mensalidade/gi) ?? []).length, 2);
});

test("E1376: o aviso do simulador diz 'um exemplo' (sem 'ilustrativo'), como o teaser público", () => {
  assert.equal(AVISO_EXEMPLO, "Este é um exemplo: mude qualquer número. Nada do exemplo vai para o seu anúncio.");
  assert.doesNotMatch(AVISO_EXEMPLO, /ilustrativ/i);
  assert.match(TEASER_SIMULADOR, /um exemplo/);
  assert.match(TEASER_SIMULADOR, /nada do exemplo vai para o seu anúncio/);
});
