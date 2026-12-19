/*
  A prova das 18h ao #4691 (Gerente, 14/12): três pontos das telas 8, 9 e 14 do menu (mockup menu-destinos-celular.html).
   P14  o item "Anuncie o seu imóvel" abre a entrada (tela própria no mockup, regra do Gerente de 14/12), e o
        "Começar o cadastro" dela é o passo 1 direto;
   P8   "Voltar à busca" aparece sempre nos favoritos — também sem nenhum favorito (o vazio);
   P9   cada alerta das buscas salvas diz o que faz: ligado E desligado (o mockup: "Alerta ligado: …" / "Alerta desligado.").
  Roda: node --test src/lib/menu/menu-prova-18h.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (rel: string) => readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8");

test("P14: o item do menu (por papel e menu único) abre a entrada; o 'Começar o cadastro' dela é o passo 1", async () => {
  const E = await import("../anuncio/entrada-anunciar.ts");
  const { ANUNCIAR } = await import("../../config/menu-por-papel.ts");
  const { DESTINOS_DO_MAPA } = await import("../menu-unico/menu-unico.ts");
  assert.equal(ANUNCIAR.href, E.HREF_ENTRADA_ANUNCIAR);
  assert.equal(DESTINOS_DO_MAPA.anunciar, E.HREF_ENTRADA_ANUNCIAR);
  assert.equal(E.HREF_COMECAR_CADASTRO, "/dashboard/imoveis/novo?novo=1");
  const entrada = fonteSemComentarios(ler("src/components/anuncio/entrada-anunciar.tsx"));
  assert.match(entrada, /<ButtonLink href=\{HREF_COMECAR_CADASTRO\} variant="primary"[^>]*data-testid="anunciar-comecar">/);
  assert.equal(ANUNCIAR.rotulo, "Anuncie o seu imóvel");
});

test("P8: o 'Voltar à busca' dos favoritos fica fora da lista — aparece com e sem favoritos", () => {
  const p = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/favoritos/page.tsx"));
  assert.equal(p.match(/data-testid="favoritos-voltar-busca"/g)?.length, 1, "um só Voltar à busca");
  // Vem depois do fim do ternário carregando / vazio / lista, ao nível da página.
  const fimDaLista = p.lastIndexOf(")}\n");
  const voltar = p.indexOf('data-testid="favoritos-voltar-busca"');
  assert.ok(fimDaLista > 0 && voltar > fimDaLista, "o Voltar à busca está depois do ternário, não dentro do ramo da lista");
  assert.match(p, /<ButtonLink href="\/buscar" variant="secondary" data-testid="favoritos-voltar-busca">\s*Voltar à busca\s*<\/ButtonLink>/);
});

test("P9: o alerta explica-se ligado e desligado, e a lista mostra sempre a frase", async () => {
  const { explicaAlertaBusca } = await import("../busca/buscas-salvas.ts");
  assert.equal(explicaAlertaBusca(true), "Alerta ligado: casas novas que combinam com esta busca chegam por e-mail.");
  assert.equal(explicaAlertaBusca(false), "Alerta desligado: casas novas desta busca não chegam por e-mail. Toque em Alerta desligado para ligar.");
  const lista = fonteSemComentarios(ler("src/components/busca/lista-buscas-salvas.tsx"));
  assert.doesNotMatch(lista, /\{explica && \(/, "a frase não depende de o alerta estar ligado");
  assert.match(lista, /<p data-testid="alerta-busca-explica" className="w-full text-sm text-muted">\s*\{explicaAlertaBusca\(b\.alertaAtivo\)\}\s*<\/p>/);
});
