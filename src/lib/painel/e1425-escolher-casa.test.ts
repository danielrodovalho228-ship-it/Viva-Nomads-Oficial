/*
  E1425, destinos do menu (mockup menu-destinos-celular, tela 6, aprovado pelo Daniel a 12/12): "Editar anúncio" pede
  primeiro QUAL casa e leva ao cadastro daquela casa.
   • Publicada (no ar ou pausada) → "Editar", o editor do anúncio (/dashboard/imoveis/{id}/editar), como "Ver o anúncio"
     de Meus imóveis.
   • Rascunho → "Continuar", onde parou (a 1.ª etapa com pendência, a MESMA conta de Meus imóveis); sem a prontidão lida,
     o assistente decide pelo que está gravado — nunca um passo inventado.
   • A linha do estado diz o estado verdadeiro e o total por mês que o cartão de Meus imóveis destaca (sem preço, sem
     número: "R$ 0" não é dado). Rascunhos repetidos: só o mais recente (as cópias ficam em Meus imóveis, E383).
   • No fim, "Anunciar outra casa" abre o cadastro novo. Sem casa nenhuma, o convite para anunciar a primeira.
  Roda: node --test src/lib/painel/e1425-escolher-casa.test.ts
*/
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { hrefContinuarRascunho } from "../anuncio/cartao-rascunho.ts";
import { hrefPassoDoRascunho } from "../anuncio/destino-pendencia.ts";
import { tituloDaTelaApp } from "../nav-mobile.ts";
import { linhasDaEscolha, HREF_ANUNCIAR_OUTRA, type CasaDaEscolha } from "./escolher-casa.ts";

register("./e1425-harness/loader.mjs", import.meta.url);
const { EscolherCasa } = await import("../../components/painel/escolher-casa.tsx");

const casa = (c: Partial<CasaDaEscolha> & { id: string }): CasaDaEscolha => ({ title: "Casa", status: "active", totalPorMes: 3600, ...c });

test("publicada no ar: 'Anúncio ativo · R$ X/mês', 'Editar' → o editor daquela casa", () => {
  const [l] = linhasDaEscolha([casa({ id: "a1", title: "Casa 3 quartos no Tibery" })], {});
  assert.equal(l.id, "a1");
  assert.equal(l.nome, "Casa 3 quartos no Tibery");
  assert.match(l.estado, /^Anúncio ativo · R\$\s3\.600\/mês$/);
  assert.equal(l.acao, "Editar");
  assert.equal(l.href, "/dashboard/imoveis/a1/editar");
});

test("pausada: 'Anúncio pausado', também 'Editar' → o editor", () => {
  const [l] = linhasDaEscolha([casa({ id: "p1", status: "paused", totalPorMes: 2880 })], {});
  assert.match(l.estado, /^Anúncio pausado · R\$\s2\.880\/mês$/);
  assert.equal(l.acao, "Editar");
  assert.equal(l.href, "/dashboard/imoveis/p1/editar");
});

test("sem preço (0, null, NaN): nenhum número na linha do estado", () => {
  for (const totalPorMes of [0, null, Number.NaN]) {
    const [l] = linhasDaEscolha([casa({ id: "s1", totalPorMes })], {});
    assert.equal(l.estado, "Anúncio ativo");
  }
});

test("rascunho com a prontidão lida: 'Rascunho · Falta N…', 'Continuar' → a 1.ª etapa com pendência", () => {
  const pend = { total: 1, primeiraEtapa: 3 };
  const [l] = linhasDaEscolha([casa({ id: "r1", status: "draft", title: "Casa em Santa Mônica" })], { r1: pend });
  assert.equal(l.estado, "Rascunho · Falta 1 item para publicar");
  assert.equal(l.acao, "Continuar");
  assert.equal(l.href, hrefContinuarRascunho(pend, "r1"));
  const [pronto] = linhasDaEscolha([casa({ id: "r2", status: "draft" })], { r2: { total: 0, primeiraEtapa: null } });
  assert.equal(pronto.estado, "Rascunho · Pronto para publicar");
});

test("rascunho sem a prontidão lida: só 'Rascunho', e o assistente decide pelo que está gravado", () => {
  const [l] = linhasDaEscolha([casa({ id: "r1", status: "draft" })], {});
  assert.equal(l.estado, "Rascunho");
  assert.equal(l.href, hrefPassoDoRascunho("r1"));
});

test("título vazio ou só espaços: 'Rascunho sem título', nunca linha em branco", () => {
  const ls = linhasDaEscolha([casa({ id: "v1", title: "  " }), casa({ id: "v2", title: null }), casa({ id: "v3", status: "draft", title: " " })], {});
  assert.deepEqual(ls.map((l) => l.nome), ["Rascunho sem título", "Rascunho sem título", "Rascunho sem título"]);
});

test("ordem: as publicadas primeiro, depois os rascunhos, cada grupo na ordem recebida", () => {
  const ls = linhasDaEscolha(
    [casa({ id: "r1", status: "draft" }), casa({ id: "a1" }), casa({ id: "p1", status: "paused" }), casa({ id: "r2", status: "draft", title: "Outro" })],
    {},
  );
  assert.deepEqual(ls.map((l) => l.id), ["a1", "p1", "r1", "r2"]);
});

test("rascunhos repetidos: só o mais recente (o 1.º da lista)", () => {
  const igual = { status: "draft" as const, title: "Casa no Centro", city: "Uberlândia", neighborhood: "Centro", bedrooms: 2 };
  const ls = linhasDaEscolha([casa({ id: "novo", ...igual }), casa({ id: "velho", ...igual })], {});
  assert.deepEqual(ls.map((l) => l.id), ["novo"]);
});

test("a foto da casa (mockup 12/12): só uma foto de verdade (http(s) ou do site); sem foto, nenhuma moldura", () => {
  const ls = linhasDaEscolha(
    [
      casa({ id: "f1", foto: "https://cdn.exemplo/casa.jpg" }),
      casa({ id: "f2", foto: "/fotos/casa.jpg" }),
      casa({ id: "f3", foto: "" }),
      casa({ id: "f4", foto: "data:image/png;base64,xx" }),
      casa({ id: "f5" }),
      casa({ id: "f6", status: "draft", foto: "https://cdn.exemplo/rascunho.jpg" }),
    ],
    {},
  );
  assert.deepEqual(
    ls.map((l) => l.foto),
    ["https://cdn.exemplo/casa.jpg", "/fotos/casa.jpg", null, null, null, "https://cdn.exemplo/rascunho.jpg"],
  );
});

const desenhar = (linhas: ReturnType<typeof linhasDaEscolha>) => renderToStaticMarkup(h(EscolherCasa, { linhas }));

test("a tela: título 'Editar anúncio', uma linha por casa com a ação, e 'Anunciar outra casa' no fim", () => {
  const html = desenhar(linhasDaEscolha([casa({ id: "a1", title: "Casa no Tibery" }), casa({ id: "r1", status: "draft", title: "Casa em Santa Mônica" })], {}));
  assert.match(html, /<h1[^>]*>Editar anúncio<\/h1>/);
  assert.match(html, /Escolha a casa que você quer editar\./);
  const linhas = [...html.matchAll(/data-testid="escolher-casa-linha"[^>]*href="([^"]+)"|href="([^"]+)"[^>]*data-testid="escolher-casa-linha"/g)];
  assert.equal(linhas.length, 2);
  assert.match(html, /Casa no Tibery[\s\S]*Editar[\s\S]*Casa em Santa Mônica[\s\S]*Continuar/);
  assert.match(html, new RegExp(`href="${HREF_ANUNCIAR_OUTRA}"[^>]*>[^<]*Anunciar outra casa|Anunciar outra casa`));
  assert.equal(HREF_ANUNCIAR_OUTRA, "/dashboard/imoveis/novo");
  assert.match(html, /data-testid="escolher-casa-anunciar"/);
});

test("a tela: a casa com foto mostra a foto no cartão (com o nome como texto alternativo); sem foto, nada no lugar", () => {
  const html = desenhar(linhasDaEscolha([casa({ id: "a1", title: "Casa no Tibery", foto: "https://cdn.exemplo/t.jpg" }), casa({ id: "a2", title: "Apto no Centro" })], {}));
  const fotos = [...html.matchAll(/data-testid="escolher-casa-foto"/g)];
  assert.equal(fotos.length, 1);
  assert.match(html, /<img[^>]*src="https:\/\/cdn\.exemplo\/t\.jpg"[^>]*alt="Casa no Tibery"|<img[^>]*alt="Casa no Tibery"[^>]*src="https:\/\/cdn\.exemplo\/t\.jpg"/);
});

test("sem casa nenhuma: o convite para anunciar a primeira, sem lista vazia", () => {
  const html = desenhar([]);
  assert.match(html, /data-testid="escolher-casa-vazio"/);
  assert.match(html, /Você ainda não tem casa anunciada\./);
  assert.match(html, /Anunciar uma casa/);
  assert.doesNotMatch(html, /escolher-casa-linha/);
});

test("a rota: /dashboard/imoveis/editar lê as casas do dono e a prontidão dos rascunhos (as mesmas fontes de Meus imóveis)", () => {
  const rota = "src/app/(dashboard)/dashboard/imoveis/editar/page.tsx";
  assert.ok(existsSync(rota), "a página da escolha existe");
  const fonte = fonteSemComentarios(readFileSync(rota, "utf8"));
  assert.match(fonte, /listMyProperties\(\{\s*exigir:\s*true\s*\}\)/);
  assert.match(fonte, /prontidaoDosImoveis\(/);
  assert.match(fonte, /pendenciasParaPublicar\(/);
  assert.match(fonte, /precoDoImovel\(/);
  assert.match(fonte, /foto:\s*p\.photos\?\.\[0\]/);
  assert.match(fonte, /<EscolherCasa\b/);
});

test("o cabeçalho curto da escolha diz 'Editar anúncio' (não 'Anúncios'); o editor de uma casa segue igual", () => {
  assert.equal(tituloDaTelaApp("/dashboard/imoveis/editar"), "Editar anúncio");
  assert.equal(tituloDaTelaApp("/dashboard/imoveis/abc/editar"), "Editar anúncio");
  assert.equal(tituloDaTelaApp("/dashboard/imoveis"), "Anúncios");
});
