/*
  ORDEM-DUET-2038 §2 (t622, regra do Daniel de 16/10) — cartão com a área da foto vazia é defeito. A varredura da t622
  acusou o cartão do rascunho novo em Meus imóveis: a caixa 4:3 "Sem fotos ainda" é uma área de foto sem foto.
  Decisão do Gerente: a regra da varredura fica; quem muda é o cartão. Forma escolhida: SEM fotos, o cartão não desenha
  área de foto nenhuma (nem a caixa 4:3, nem os selos sobre a foto); no corpo do cartão, uma linha "Sem fotos ainda ·
  Adicionar fotos" leva ao passo Fotos (rascunho) ou à seção Fotos do editor (anúncio fora do cadastro).
  ALTERADO (E1467, cura da ronda de produção de 12/12, ordem do Gerente): sem foto guardada, o lugar da foto mostra o
  substituto desenhado (a casa da Viva, IlustracaoViva "anunciar") — uma área com desenho, não vazia (a varredura conta o
  svg como mídia). A linha "Sem fotos ainda · Adicionar fotos" segue no corpo. Nunca o bloco cinzento cru.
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
  // Asserção alterada (E1436 fatia 1, 11/12): as fotos são a posição 2.
  assert.equal(hrefFotosDoCartao({ id: "abc", status: "draft" }), "/dashboard/imoveis/novo?draft=abc&etapa=2");
  for (const status of ["active", "paused", "pending_review"]) assert.equal(hrefFotosDoCartao({ id: "abc", status }), "/dashboard/imoveis/abc/editar#secao-fotos");
  // Asserção alterada (E1436 fatia 1, 11/12): as fotos são a posição 2.
  assert.equal(hrefFotosDoCartao({ id: "a b", status: "draft" }), "/dashboard/imoveis/novo?draft=a%20b&etapa=2");
});

test("F3 a moldura da foto (e os selos sobre ela) só existe com foto; sem foto, o substituto desenhado (ALTERADO E1467)", () => {
  assert.ok(CARTAO.length > 0, "achei o cartão");
  // A moldura `meu-anuncio-foto` abre logo depois de testar que há foto.
  assert.match(CARTAO, /\{temFoto && \(\s*<div className="relative w-full shrink-0 sm:w-48 sm:self-start" data-testid="meu-anuncio-foto">/);
  assert.match(MEUS, /const temFoto = hasPhoto\(p\.photos\[0\]\);/);
  // Dentro da moldura, só a imagem: nenhum ramo sem foto, nenhuma caixa 4:3 sem imagem.
  const moldura = CARTAO.slice(CARTAO.indexOf('data-testid="meu-anuncio-foto"'), CARTAO.indexOf("<SelosFoto"));
  assert.doesNotMatch(moldura, /cartao-sem-fotos|SEM_FOTOS_AINDA|\? \(|: \(/);
  // ASSERÇÃO ALTERADA (E1467, cura): dois aspect-[4/3] — o da imagem e o do substituto desenhado (nunca vazio).
  assert.equal((CARTAO.match(/aspect-\[4\/3\]/g) ?? []).length, 2, "o da imagem e o do substituto desenhado");
  const sub = CARTAO.slice(CARTAO.indexOf('data-testid="meu-anuncio-sem-foto"'), CARTAO.indexOf("</div>", CARTAO.indexOf('data-testid="meu-anuncio-sem-foto"')));
  assert.match(sub, /<IlustracaoViva nome="anunciar"/, "a área sem foto tem o desenho");
  assert.match(moldura, /<BrandImage[\s\S]*className="aspect-\[4\/3\] w-full shrink-0 sm:w-48 sm:self-start"/);
});

test("F4 sem foto, a linha do convite no corpo do cartão (sem caixa, sem proporção, sem fundo)", () => {
  const i = CARTAO.indexOf('data-testid="cartao-sem-fotos"');
  assert.ok(i > CARTAO.indexOf('<div className="flex flex-1 flex-col">'), "a linha mora no corpo do cartão, não no lugar da foto");
  assert.match(CARTAO, /\{!temFoto && \(\s*<p className="mt-2 text-sm text-muted" data-testid="cartao-sem-fotos">\s*\{SEM_FOTOS_AINDA\}/);
  const linha = CARTAO.slice(CARTAO.lastIndexOf("<p", i), CARTAO.indexOf("</p>", i));
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2079 §2): a altura fixa proibida é a da LINHA; a área de toque do link (after:h-11, invisível) não conta.
  assert.doesNotMatch(linha, /aspect-|bg-|rounded|(?<![\w:-])h-\d|min-h/);
  // O convite: link para as fotos (na demonstração, só o texto — não há edição de verdade).
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2079 §2): a classe do link ganha a área de toque de 44 px (relative + after:…); o texto é o mesmo.
  assert.match(linha, /\{!demoItem && \(\s*<>\s*\{" · "\}\s*<Link href=\{hrefFotosDoCartao\(p\)\} className="relative font-medium text-forest underline underline-offset-4 after:absolute after:inset-x-0 after:top-1\/2 after:h-11 after:-translate-y-1\/2 after:content-\[''\]" data-testid="cartao-adicionar-fotos">\s*\{CONVITE_ADICIONAR_FOTOS\}\s*<\/Link>/);
});

/* ── Cura dos fugitivos da mordida da Pista 3 (ORDEM-DUET-2079 §2): K5, K6, K7b, K11. ── */
/** A moldura da foto: do `{temFoto && (` até ao substituto desenhado (E1467) — e este, até ao corpo do cartão. */
const ABRE_MOLDURA = CARTAO.indexOf("{temFoto && (");
const CORPO = CARTAO.indexOf('<div className="flex flex-1 flex-col">');
const ABRE_SUBSTITUTO = CARTAO.indexOf("{!temFoto && (");
const MOLDURA = CARTAO.slice(ABRE_MOLDURA, ABRE_SUBSTITUTO);
const SUBSTITUTO = CARTAO.slice(ABRE_SUBSTITUTO, CORPO);
const FORA_DA_MOLDURA = CARTAO.slice(0, ABRE_MOLDURA) + CARTAO.slice(CORPO);
/** A linha "Sem fotos ainda" no corpo (o segundo `{!temFoto && (`). */
const LINHA_SEM_FOTOS = CARTAO.indexOf("{!temFoto && (", CORPO);

test("K5 sem foto, a caixa no lugar dela é a do substituto desenhado (ALTERADO E1467): nunca uma caixa vazia", () => {
  assert.ok(ABRE_MOLDURA > 0 && ABRE_SUBSTITUTO > ABRE_MOLDURA && CORPO > ABRE_SUBSTITUTO, "achei a moldura, o substituto e o corpo");
  // ASSERÇÃO ALTERADA (E1467, cura): dois aspect-* — o da imagem (na moldura) e o do substituto desenhado.
  assert.equal((CARTAO.match(/\baspect-/g) ?? []).length, 2, "o da imagem e o do substituto");
  assert.match(MOLDURA, /\baspect-\[4\/3\]/, "o da imagem, dentro da moldura");
  assert.match(SUBSTITUTO, /\baspect-\[4\/3\][\s\S]*<IlustracaoViva nome="anunciar"/, "o do substituto, sempre com o desenho");
  assert.doesNotMatch(SUBSTITUTO, /bg-surface-2/, "o substituto não é o bloco cinzento");
  // Fora da moldura e do substituto, nada que desenhe o lugar da foto.
  assert.doesNotMatch(FORA_DA_MOLDURA, /\baspect-/);
  assert.equal((CARTAO.match(/!temFoto\b/g) ?? []).length, 2, "dois ramos sem foto: o substituto desenhado e a linha 'Sem fotos ainda'");
  assert.doesNotMatch(CARTAO, /temFoto\s*\?/, "sem ternário de foto (o lado sem foto seria uma caixa)");
  // Antes do corpo só há a moldura condicional: nenhum elemento entre a abertura do cartão e o `{temFoto && (`.
  assert.doesNotMatch(CARTAO.slice(CARTAO.indexOf(">") + 1, ABRE_MOLDURA), /<[A-Za-z]/);
});

test("K6 os selos só existem sobre a foto: um único <SelosFoto, dentro da moldura condicional", () => {
  assert.equal((CARTAO.match(/<SelosFoto\b/g) ?? []).length, 1);
  assert.ok(MOLDURA.includes("<SelosFoto"), "os selos estão dentro do {temFoto && (…)}");
  assert.equal((MEUS.match(/<SelosFoto\b/g) ?? []).length, 1, "nenhum outro <SelosFoto na tela");
  // E a moldura fecha depois dos selos (os selos não ficam fora do bloco condicional).
  // (os props dos selos acabam em "})}" — por isso o fecho conta-se a partir do fim do <SelosFoto … />.)
  const i = MOLDURA.indexOf("<SelosFoto");
  const fimSelos = MOLDURA.indexOf("/>", i) + 2;
  assert.ok(i > 0 && fimSelos > i, "achei o <SelosFoto … />");
  assert.match(MOLDURA.slice(fimSelos), /^\s*<\/div>\s*\)\}\s*$/, "depois dos selos só fecham a moldura e o bloco condicional");
});

test("K7b a linha 'Sem fotos ainda' aparece em todos os tamanhos: nada que a esconda (nela, no convite, nem no corpo)", () => {
  const i = LINHA_SEM_FOTOS;
  const linha = CARTAO.slice(i, CARTAO.indexOf("</p>", i) + 4);
  const ESCONDE = /\b(?:hidden|invisible|sr-only|opacity-0|collapse)\b|(?:max-)?(?:sm|md|lg|xl):(?:hidden|block|inline|flex)|\bdisplay\s*:\s*["']?none|useIsMobile|useMediaQuery|matchMedia|isMobile|telemovel|celular/;
  assert.doesNotMatch(linha, ESCONDE, `a linha esconde-se: ${linha}`);
  // O corpo do cartão (onde a linha mora) também não se esconde em tamanho nenhum.
  assert.match(CARTAO.slice(CORPO, CORPO + 60), /^<div className="flex flex-1 flex-col">/);
  // A condição da linha é só a falta de foto (nada de largura/ecrã).
  assert.match(linha, /^\{!temFoto && \(\s*<p /);
});

test("K7c (ORDEM-DUET-2093) entre a abertura do corpo e a linha 'Sem fotos ainda', nada que esconda: a linha não vive embrulhada num bloco escondido", () => {
  const i = LINHA_SEM_FOTOS;
  assert.ok(CORPO > 0 && i > CORPO, "a linha mora depois da abertura do corpo");
  const intervalo = CARTAO.slice(CORPO, i);
  const ESCONDE = /\b(?:hidden|invisible|sr-only|opacity-0|collapse)\b|(?:max-)?(?:sm|md|lg|xl|2xl):(?:hidden|block|inline|inline-block|flex|grid|contents)\b|\bdisplay\s*:\s*["']?none|\bvisibility\s*:\s*["']?(?:hidden|collapse)|\bopacity\s*:\s*["']?0(?:\.0+)?\b|useIsMobile|useMediaQuery|matchMedia|isMobile|telemovel|celular/;
  assert.doesNotMatch(intervalo, ESCONDE, `há algo que esconde entre o corpo e a linha: ${intervalo}`);
});

test("K11 com foto, o link da foto leva ao destino do cartão (o mesmo do título)", () => {
  assert.match(MOLDURA, /<Link href=\{destino\} tabIndex=\{-1\} aria-hidden className="contents" data-testid="cartao-foto-link">\s*<BrandImage/);
  assert.match(CARTAO, /<Link href=\{destino\} className="[^"]*" data-testid="cartao-titulo-link">/);
  assert.equal((MOLDURA.match(/href=/g) ?? []).length, 1, "um só link na moldura");
  assert.doesNotMatch(MOLDURA, /href=\{(?!destino\})/);
});

/* ── ORDEM-DUET-2079 §2: a área de toque do "Adicionar fotos" (medida no lab: o texto dá 18 px de toque útil). ── */
test("K12 o 'Adicionar fotos' tem área de toque de 44 px (invisível, centrada no texto), sem mudar o texto visível", () => {
  const i = CARTAO.indexOf('data-testid="cartao-adicionar-fotos"');
  assert.ok(i > 0, "achei o link");
  const abre = CARTAO.lastIndexOf("<Link", i);
  const tag = CARTAO.slice(abre, CARTAO.indexOf(">", i) + 1);
  const classe = tag.match(/className="([^"]*)"/)?.[1] ?? "";
  const tem = new Set(classe.split(/\s+/));
  // A área: um ::after absoluto, da largura do texto, 44 px de altura (h-11) centrado na linha.
  for (const c of ["relative", "after:absolute", "after:inset-x-0", "after:top-1/2", "after:h-11", "after:-translate-y-1/2", "after:content-['']"])
    assert.ok(tem.has(c), `falta ${c} no link: ${classe}`);
  // O texto visível não muda: mesma cor, peso e sublinhado, e o conteúdo é só o convite.
  for (const c of ["font-medium", "text-forest", "underline", "underline-offset-4"]) assert.ok(tem.has(c), `o texto mudou: falta ${c}`);
  assert.doesNotMatch(classe.split(/\s+/).filter((c) => !c.startsWith("after:")).join(" "), /\b(?:p[ytblr]?-|m[ytblr]?-|-m[ytblr]?-|text-(?:xs|sm|base|lg)|leading-|block\b|inline-block|h-\d|min-h-)/, "nada que mexa no tamanho ou no lugar do texto");
  assert.match(CARTAO.slice(CARTAO.indexOf(">", i) + 1, CARTAO.indexOf("</Link>", i)), /^\s*\{CONVITE_ADICIONAR_FOTOS\}\s*$/);
});
