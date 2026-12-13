/*
  E694 (resíduo): no anúncio de EXEMPLO os CTAs "Pedir para morar", "Enviar mensagem", "Agendar visita" e "Visita por vídeo"
  não ficam ativos — viram uma explicação clara e uma saída para os imóveis reais (decisão aprovada: vitrine de exemplos
  mantida, com aviso antecipado). Anúncio real não muda.
  Roda: node --test src/components/property/e694-exemplo-sem-acoes.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const ler = (rel: string) => readFileSync(new URL(`../../${rel}`, import.meta.url), "utf8");
const detalhe = ler("app/(public)/imoveis/[id]/property-detail.tsx");
const barra = ler("components/property/barra-fixa-celular.tsx");
const dono = ler("components/property/owner-card.tsx");

test("cartão do computador: no exemplo, uma explicação no lugar dos 4 botões; no real, os botões de sempre", () => {
  const i = detalhe.indexOf("{exemplo ? (");
  assert.ok(i > 0, "ramo do exemplo");
  const bloco = detalhe.slice(i, i + 1400);
  assert.match(bloco, /data-testid="exemplo-sem-acoes"/);
  assert.match(bloco, /pedir para morar, enviar mensagem, agendar visita ou fazer visita por vídeo/);
  // E1294: a saída só existe com imóvel real publicado (o estado do laboratório).
  assert.match(bloco, /\{haReal && \(\s*<ButtonLink href="\/buscar"[^>]*data-testid="exemplo-ver-reais"/);
  // Os botões só existem no ramo do anúncio real.
  const real = detalhe.slice(i + bloco.length - 200);
  for (const t of ['data-testid="cartao-solicitar"', "<VisitaPresencial", "<VisitaVideo", "Enviar mensagem"]) {
    assert.ok(detalhe.indexOf(t) > i, `${t} depois do ramo do exemplo`);
  }
  assert.ok(real.length > 0);
});

test("barra fixa do celular: no exemplo não há 'Pedir para morar' nem 'Agendar visita', só a saída para os imóveis reais", () => {
  assert.match(barra, /barra\.demonstracao \? \(/);
  // E1294 (D2): a linha da saída só existe com imóvel real publicado; sem ele ficam o preço e a nota.
  assert.match(barra, /haReal && <div[^>]*>\s*<ButtonLink href="\/buscar"[^>]*data-testid="barra-ver-reais"/);
  const i = barra.indexOf("barra.demonstracao ? (");
  const exemplo = barra.slice(i, barra.indexOf("        ) : (", i));
  assert.doesNotMatch(exemplo, /barra-solicitar|barra-agendar-visita|Agendar visita/);
});

test("cartão do proprietário: no exemplo, sem botão 'Enviar mensagem'; a explicação fica à vista", () => {
  // Asserção alterada (E1455 fatia 5, 12/12): o botão do cartão passa a ser "Fazer uma pergunta" e segue a regra
  // mostraBotaoPergunta, que nunca o mostra no exemplo (trava P1 de e1455-fatia5).
  assert.match(dono, /const podePerguntar = !!onPergunta && mostraBotaoPergunta\(property, proprietario\);/);
  assert.doesNotMatch(dono, /onClick=\{exemplo \? \(\) => setAvisoDemo\(true\) : onPergunta\}/);
  assert.match(dono, /\{exemplo && \(\s*<p role="status" data-testid="mensagem-demo"/);
});
