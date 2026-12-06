/*
  ORDEM-DUET-2038 §2 (t622, regra do Daniel de 16/10) — cartão com a área da foto vazia é defeito. A varredura da t622
  acusou o cartão do rascunho novo em Meus imóveis: a caixa 4:3 "Sem fotos ainda" é uma área de foto sem foto.
  Decisão do Gerente: a regra da varredura fica; quem muda é o cartão. Forma escolhida: SEM fotos, o cartão não desenha
  área de foto nenhuma (nem a caixa 4:3, nem os selos sobre a foto); no corpo do cartão, uma linha "Sem fotos ainda ·
  Adicionar fotos" leva ao passo Fotos (rascunho) ou à seção Fotos do editor (anúncio fora do cadastro).
  Roda: node --test src/lib/anuncio/t622-cartao-sem-fotos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { CONVITE_ADICIONAR_FOTOS, SEM_FOTOS_AINDA, hrefFotosDoCartao } from "./cartao-rascunho.ts";

const MEUS = fonteSemComentarios(readFileSync(join(process.cwd(), "src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx"), "utf8"));
/** O JSX do cartão de Meus imóveis (do data-testid="meu-anuncio" até ao rodapé). */
const CARTAO = MEUS.slice(MEUS.indexOf('data-testid="meu-anuncio"'), MEUS.indexOf('data-testid="anuncio-rodape"'));

test("F1 os textos: 'Sem fotos ainda' e o convite 'Adicionar fotos' (PROPOSTA DE TEXTO)", () => {
  assert.equal(SEM_FOTOS_AINDA, "Sem fotos ainda");
  assert.equal(CONVITE_ADICIONAR_FOTOS, "Adicionar fotos");
});

test("F2 o convite leva às fotos: rascunho → passo Fotos do assistente; fora do cadastro → seção Fotos do editor", () => {
  assert.equal(hrefFotosDoCartao({ id: "abc", status: "draft" }), "/dashboard/imoveis/novo?draft=abc&etapa=1");
  for (const status of ["active", "paused", "pending_review"]) assert.equal(hrefFotosDoCartao({ id: "abc", status }), "/dashboard/imoveis/abc/editar#secao-fotos");
  assert.equal(hrefFotosDoCartao({ id: "a b", status: "draft" }), "/dashboard/imoveis/novo?draft=a%20b&etapa=1");
});

test("F3 sem foto, nenhuma área de foto: a moldura da foto (e os selos sobre ela) só existe com foto", () => {
  assert.ok(CARTAO.length > 0, "achei o cartão");
  // A moldura `meu-anuncio-foto` abre logo depois de testar que há foto.
  assert.match(CARTAO, /\{temFoto && \(\s*<div className="relative w-full shrink-0 sm:w-48 sm:self-start" data-testid="meu-anuncio-foto">/);
  assert.match(MEUS, /const temFoto = hasPhoto\(p\.photos\[0\]\);/);
  // Dentro da moldura, só a imagem: nenhum ramo sem foto, nenhuma caixa 4:3 sem imagem.
  const moldura = CARTAO.slice(CARTAO.indexOf('data-testid="meu-anuncio-foto"'), CARTAO.indexOf("<SelosFoto"));
  assert.doesNotMatch(moldura, /cartao-sem-fotos|SEM_FOTOS_AINDA|\? \(|: \(/);
  assert.equal((CARTAO.match(/aspect-\[4\/3\]/g) ?? []).length, 1, "um só aspect-[4/3] no cartão: o da imagem");
  assert.match(moldura, /<BrandImage[\s\S]*className="aspect-\[4\/3\] w-full shrink-0 sm:w-48 sm:self-start"/);
});

test("F4 sem foto, a linha do convite no corpo do cartão (sem caixa, sem proporção, sem fundo)", () => {
  const i = CARTAO.indexOf('data-testid="cartao-sem-fotos"');
  assert.ok(i > CARTAO.indexOf('<div className="flex flex-1 flex-col">'), "a linha mora no corpo do cartão, não no lugar da foto");
  assert.match(CARTAO, /\{!temFoto && \(\s*<p className="mt-2 text-sm text-muted" data-testid="cartao-sem-fotos">\s*\{SEM_FOTOS_AINDA\}/);
  const linha = CARTAO.slice(CARTAO.lastIndexOf("<p", i), CARTAO.indexOf("</p>", i));
  assert.doesNotMatch(linha, /aspect-|bg-|rounded|h-\d|min-h/);
  // O convite: link para as fotos (na demonstração, só o texto — não há edição de verdade).
  assert.match(linha, /\{!demoItem && \(\s*<>\s*\{" · "\}\s*<Link href=\{hrefFotosDoCartao\(p\)\} className="font-medium text-forest underline underline-offset-4" data-testid="cartao-adicionar-fotos">\s*\{CONVITE_ADICIONAR_FOTOS\}\s*<\/Link>/);
});
