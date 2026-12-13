/*
  E1427 produção — "Editar anúncio" (tela 6 do mapa). Resposta do Gerente às dúvidas 7–11 (12/12/2026), pelos mockups
  aprovados: com um anúncio só, vai direto à edição desse anúncio; com mais de um, abre a tela de escolha ("Escolhe a casa
  que queres editar": cada casa com o estado e "Editar ›" ou "Continuar ›", e "Anunciar outra casa"). Sem anúncios, a Meus
  imóveis. O rascunho diz QUANTO falta (E1331, a mesma função do cartão de Meus imóveis), nunca o nome do item.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { destinoDoEditar, linhasDaEscolha, TEXTO_ESCOLHER_CASA, HREF_ANUNCIAR_OUTRA, type CasaDoDono } from "./escolher-casa.ts";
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
  faltam: null,
  continuar: `/dashboard/imoveis/novo?draft=${c.id}&etapa=3`,
  ...c,
});

test("um anúncio: direto à edição dele; vários: a tela de escolha; nenhum: Meus imóveis", () => {
  assert.equal(destinoDoEditar([]), "/dashboard/imoveis");
  assert.equal(destinoDoEditar([casa({ id: "a", status: "active" })]), "/dashboard/imoveis/a/editar");
  assert.equal(destinoDoEditar([casa({ id: "p", status: "paused" })]), "/dashboard/imoveis/p/editar");
  // O rascunho único continua onde parou (o mesmo "Continuar editando" de Meus imóveis).
  assert.equal(destinoDoEditar([casa({ id: "r", status: "draft", faltam: 2 })]), "/dashboard/imoveis/novo?draft=r&etapa=3");
  assert.equal(destinoDoEditar([casa({ id: "a", status: "active" }), casa({ id: "b", status: "draft", faltam: 1 })]), null);
  // As cópias de um rascunho repetido (E383) não contam: duas cópias da mesma casa são UM anúncio.
  const copia = { title: "Casa no Tibery", neighborhood: "Tibery" };
  assert.equal(destinoDoEditar([casa({ id: "r1", status: "draft", ...copia }), casa({ id: "r2", status: "draft", ...copia })]), "/dashboard/imoveis/novo?draft=r1&etapa=3");
});

test("a escolha: cada casa com a foto, o estado e a acção do mockup", () => {
  const linhas = linhasDaEscolha([
    casa({ id: "a", status: "active", title: "Casa 3 quartos no Tibery", foto: "https://fotos.exemplo/casa-a.jpg" }),
    casa({ id: "p", status: "paused", title: "Apto no Centro", mensal: 2880, foto: "nome-da-foto.jpg" }),
    casa({ id: "r", status: "draft", title: "Casa em Santa Mônica", faltam: 2, foto: "/fotos/casa-r.jpg" }),
    casa({ id: "s", status: "draft", title: "  ", mensal: null, faltam: null }),
    casa({ id: "z", status: "active", title: "Sem preço", mensal: 0 }),
  ]);
  assert.deepEqual(linhas, [
    // A foto do cartão de Meus imóveis: só endereço de verdade (http(s) ou do site); o "nome" de uma foto não é foto, e
    // sem foto não há moldura (t622).
    { id: "a", rotulo: "Casa 3 quartos no Tibery", apoio: `Anúncio ativo · ${formatBRL(3600)}/mês`, valor: "Editar", href: "/dashboard/imoveis/a/editar", foto: "https://fotos.exemplo/casa-a.jpg" },
    { id: "p", rotulo: "Apto no Centro", apoio: `Anúncio pausado · ${formatBRL(2880)}/mês`, valor: "Editar", href: "/dashboard/imoveis/p/editar", foto: null },
    { id: "r", rotulo: "Casa em Santa Mônica", apoio: "Rascunho · Faltam 2 itens para publicar", valor: "Continuar", href: "/dashboard/imoveis/novo?draft=r&etapa=3", foto: "/fotos/casa-r.jpg" },
    { id: "s", rotulo: "Rascunho sem título", apoio: "Rascunho", valor: "Continuar", href: "/dashboard/imoveis/novo?draft=s&etapa=3", foto: null },
    { id: "z", rotulo: "Sem preço", apoio: "Anúncio ativo", valor: "Editar", href: "/dashboard/imoveis/z/editar", foto: null },
  ]);
  assert.equal(TEXTO_ESCOLHER_CASA, "Escolhe a casa que queres editar.");
  assert.equal(HREF_ANUNCIAR_OUTRA, "/dashboard/imoveis/novo");
});

test("a página: decide pelo módulo, desenha a escolha nas peças do fim, sem lógica própria", () => {
  const f = fonteSemComentarios(ler(PAGINA));
  assert.match(f, /listMyProperties\(/, "lê as casas do dono (a mesma leitura de Meus imóveis)");
  assert.match(f, /pendenciasParaPublicar\(/, "o rascunho conta o que falta com a função única (E1331)");
  assert.match(f, /hrefContinuarRascunho\(/, "o rascunho continua onde parou");
  assert.match(f, /const destino = destinoDoEditar\(casas\);\s*if \(destino\) redirect\(destino\);/);
  assert.match(f, /<TelaDoFim titulo="Editar anúncio" testId="tela-escolher-casa">/);
  assert.match(f, /linhasDaEscolha\(casas\)\.map/);
  // Um cartão por casa (o mockup): a foto por cima, quando há, e a linha com o estado e a acção.
  assert.match(f, /<CartaoDoFim key=\{l\.id\} testId="escolher-casa-cartao">/);
  assert.match(f, /\{l\.foto && <BrandImage src=\{l\.foto\}/);
  assert.match(f, /<LinhaDoFim[^>]*testId="escolher-casa"/);
  // O botão principal (verde cheio) do mockup: o ButtonLink sem variante.
  assert.match(f, /<ButtonLink href=\{HREF_ANUNCIAR_OUTRA\} className="w-full" data-testid="escolher-casa-anunciar">\s*Anunciar outra casa/);
  assert.deepEqual(violacoesEstilo(ler(PAGINA)), []);
});

test("a tela 6 deixa de ser lacuna", () => {
  assert.ok(!LACUNAS_DO_MAPA.some((l) => l.tela === 6), JSON.stringify(LACUNAS_DO_MAPA.map((l) => l.tela)));
});
