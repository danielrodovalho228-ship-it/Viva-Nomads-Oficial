/*
  E1427 produção — "Editar anúncio" (tela 6 do mapa). Decisão do Gerente de 21:40 CST (12/12/2026, colisão #4618 × #4687),
  que substitui a resposta às dúvidas 7–11: manda o mockup aprovado da tela 6, e a lista de escolha aparece SEMPRE, mesmo
  com um só anúncio ("Escolhe a casa que queres editar": cada casa com o estado e "Editar ›" ou "Continuar ›", e "Anunciar
  outra casa"); sem anúncios, a mesma tela diz que ainda não há casa. A página final é a da Code 6 (#4687) quando os dois PRs
  se juntarem; os testids são os dela (escolher-casa, escolher-casa-linha com data-imovel, escolher-casa-anunciar), para as
  specs valerem dos dois lados. O rascunho diz o PASSO que falta (E1425, decisão do Gerente de 13/12/2026), nunca o nome do item.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as escolha from "./escolher-casa.ts";
import { linhasDaEscolha, TEXTO_ESCOLHER_CASA, HREF_ANUNCIAR_OUTRA, type CasaDoDono } from "./escolher-casa.ts";
import { LACUNAS_DO_MAPA } from "./menu-unico.ts";
import { formatBRL } from "../utils.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { violacoesEstilo } from "../estilo/regras-estilo.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const PAGINA = "src/app/(dashboard)/dashboard/imoveis/editar/page.tsx";

const casa = (c: Partial<CasaDoDono> & Pick<CasaDoDono, "id" | "status">): CasaDoDono => ({
  title: `Casa ${c.id}`,
  city: "Uberlândia",
  neighborhood: `Bairro ${c.id}`,
  bedrooms: 2,
  mensal: 3600,
  foto: null,
  falta: null,
  continuar: `/dashboard/imoveis/novo?draft=${c.id}&etapa=3`,
  ...c,
});

// Asserção alterada (decisão do Gerente de 21:40 CST, mockup aprovado da tela 6): antes, um anúncio ia direto à edição
// (destinoDoEditar); agora a lista aparece sempre. A mesma força: cada caso prova para onde a linha leva, e o atalho deixa
// de existir no módulo.
test("a lista aparece sempre: um anúncio, vários ou nenhum", () => {
  assert.equal("destinoDoEditar" in escolha, false, "não há atalho direto à edição");
  assert.deepEqual(linhasDaEscolha([]), []);
  assert.deepEqual(linhasDaEscolha([casa({ id: "a", status: "active" })]).map((l) => l.href), ["/dashboard/imoveis/a/editar"]);
  assert.deepEqual(linhasDaEscolha([casa({ id: "p", status: "paused" })]).map((l) => l.href), ["/dashboard/imoveis/p/editar"]);
  // O rascunho único continua onde parou (o mesmo "Continuar editando" de Meus imóveis).
  assert.deepEqual(linhasDaEscolha([casa({ id: "r", status: "draft", falta: "falta o passo das fotos" })]).map((l) => l.href), ["/dashboard/imoveis/novo?draft=r&etapa=3"]);
  assert.deepEqual(
    linhasDaEscolha([casa({ id: "a", status: "active" }), casa({ id: "b", status: "draft", falta: "falta o passo do preço" })]).map((l) => l.href),
    ["/dashboard/imoveis/a/editar", "/dashboard/imoveis/novo?draft=b&etapa=3"],
  );
  // As cópias de um rascunho repetido (E383) não contam: duas cópias da mesma casa são UMA linha.
  const copia = { title: "Casa no Tibery", neighborhood: "Tibery" };
  assert.deepEqual(linhasDaEscolha([casa({ id: "r1", status: "draft", ...copia }), casa({ id: "r2", status: "draft", ...copia })]).map((l) => l.href), ["/dashboard/imoveis/novo?draft=r1&etapa=3"]);
});

test("a escolha: cada casa com a foto, o estado e a acção do mockup", () => {
  const linhas = linhasDaEscolha([
    casa({ id: "a", status: "active", title: "Casa 3 quartos no Tibery", foto: "https://fotos.exemplo/casa-a.jpg" }),
    casa({ id: "p", status: "paused", title: "Apto no Centro", mensal: 2880, foto: "nome-da-foto.jpg" }),
    casa({ id: "r", status: "draft", title: "Casa em Santa Mônica", falta: "falta o passo das fotos", foto: "/fotos/casa-r.jpg" }),
    casa({ id: "s", status: "draft", title: "  ", mensal: null, falta: null }),
    casa({ id: "z", status: "active", title: "Sem preço", mensal: 0 }),
  ]);
  assert.deepEqual(linhas, [
    // A foto do cartão de Meus imóveis: só endereço de verdade (http(s) ou do site); o "nome" de uma foto não é foto, e
    // sem foto não há moldura (t622).
    { id: "a", rotulo: "Casa 3 quartos no Tibery", apoio: `Anúncio ativo · ${formatBRL(3600)}/mês`, valor: "Editar", href: "/dashboard/imoveis/a/editar", foto: "https://fotos.exemplo/casa-a.jpg" },
    { id: "p", rotulo: "Apto no Centro", apoio: `Anúncio pausado · ${formatBRL(2880)}/mês`, valor: "Editar", href: "/dashboard/imoveis/p/editar", foto: null },
    // Asserção alterada (E1425, telas 6 e 7, decisão do Gerente de 13/12/2026): o rascunho diz o passo que falta (o mockup), não a contagem.
    { id: "r", rotulo: "Casa em Santa Mônica", apoio: "Rascunho · falta o passo das fotos", valor: "Continuar", href: "/dashboard/imoveis/novo?draft=r&etapa=3", foto: "/fotos/casa-r.jpg" },
    { id: "s", rotulo: "Rascunho sem título", apoio: "Rascunho", valor: "Continuar", href: "/dashboard/imoveis/novo?draft=s&etapa=3", foto: null },
    { id: "z", rotulo: "Sem preço", apoio: "Anúncio ativo", valor: "Editar", href: "/dashboard/imoveis/z/editar", foto: null },
  ]);
  // Asserção alterada (E1425, telas 6 e 7, decisão do Gerente de 13/12/2026): o texto do mockup em português do Brasil.
  assert.equal(TEXTO_ESCOLHER_CASA, "Escolha a casa que você quer editar.");
  assert.equal(HREF_ANUNCIAR_OUTRA, "/dashboard/imoveis/novo");
});

test("a página: a escolha sempre, nas peças do fim, sem lógica própria", () => {
  const f = fonteSemComentarios(ler(PAGINA));
  assert.match(f, /listMyProperties\(/, "lê as casas do dono (a mesma leitura de Meus imóveis)");
  assert.match(f, /pendenciasParaPublicar\(/, "o rascunho lê o que falta com a função única (E1331)");
  // Asserção alterada (E1425, telas 6 e 7, decisão do Gerente de 13/12/2026): o passo que falta, em texto.
  assert.match(f, /oQueFaltaNoRascunho\(pend\)/);
  assert.match(f, /hrefContinuarRascunho\(/, "o rascunho continua onde parou");
  // Asserção alterada (decisão do Gerente de 21:40 CST, mockup aprovado da tela 6): antes exigia o redirect de um anúncio
  // só; agora proíbe qualquer redirect e exige a lista sempre, com os testids da página da Code 6 (#4687).
  assert.doesNotMatch(f, /redirect\(|destinoDoEditar/);
  assert.match(f, /<TelaDoFim titulo="Editar anúncio" testId="escolher-casa">/);
  assert.match(f, /const linhas = linhasDaEscolha\(casas\);/);
  assert.match(f, /linhas\.length === 0 \? \(\s*<p[^>]*data-testid="escolher-casa-vazio">\s*Você ainda não tem casa anunciada\.\s*<\/p>/);
  assert.match(f, /linhas\.map\(\(l\) =>/);
  // Um cartão por casa (o mockup): a foto por cima, quando há, e a linha com o estado e a acção.
  assert.match(f, /<CartaoDoFim key=\{l\.id\} testId="escolher-casa-cartao">/);
  assert.match(f, /\{l\.foto && <BrandImage src=\{l\.foto\}/);
  assert.match(f, /<LinhaDoFim[^>]*testId="escolher-casa-linha" imovel=\{l\.id\}/);
  // O botão principal (verde cheio) do mockup: o ButtonLink sem variante. Asserção alterada (decisão do Gerente de 21:40
  // CST): com a lista sempre, sem casa nenhuma o botão diz "Anunciar uma casa" (o vazio da página da Code 6); com casas,
  // "Anunciar outra casa", como antes.
  // Asserção alterada (decisão do Gerente, E1427 fatia B, MU-7): o botão é a variante "fim" (o .btn do mockup); o resto igual.
  assert.match(f, /<ButtonLink href=\{HREF_ANUNCIAR_OUTRA\} variant="fim" className="w-full" data-testid="escolher-casa-anunciar">\s*\{linhas\.length === 0 \? "Anunciar uma casa" : "Anunciar outra casa"\}/);
  assert.deepEqual(violacoesEstilo(ler(PAGINA)), []);
});

test("a tela 6 deixa de ser lacuna", () => {
  assert.ok(!LACUNAS_DO_MAPA.some((l) => l.tela === 6), JSON.stringify(LACUNAS_DO_MAPA.map((l) => l.tela)));
});
