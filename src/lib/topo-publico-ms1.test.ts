/*
  MS-1/PUBLICO-A — topo público simples: Imóveis · Para proprietários (L-072; era "Anunciar") · Empresas + "Fale com a Viva" em texto + Entrar como único
  botão cheio. Publicar pedido, Como funciona, Preços e Parceiros saem do topo e moram no rodapé; Parceiros também
  aparece dentro do Fale com a Viva. Sem menu "Mais" no topo. O globo PT/EN (desenho de 24/10, pedido de 31/10) só
  aparece atrás da chave SELETOR_IDIOMA, desligada por padrão.
  Roda: node --test src/lib/topo-publico-ms1.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("topo: só Imóveis · Para proprietários · Empresas · Parceiros (E458) · Planos (E555); Fale com a Viva em texto; Entrar é o único botão cheio", () => {
  const nav = ler("lib/constants.ts").match(/PUBLIC_NAV = comPortasDePrecos\(\[([\s\S]*?)\]/)![1];
  // Asserção alterada (E1368, decisão do Daniel 09/12): "Parceiros" sai do cromo público; entra a entrada do avaliador.
  assert.deepEqual([...nav.matchAll(/label: "([^"]+)"/g)].map((m) => m[1]), ["Imóveis", "Para proprietários", "Empresas", "Para avaliadores", "Planos"]);
  const topo = ler("components/layout/navbar.tsx");
  assert.equal((topo.match(/variant="primary"/g) ?? []).length, 2, "Entrar no computador e no menu do celular");
  assert.match(topo, /data-testid="nav-fale-com-a-viva"/);
  for (const fora of ["Publicar pedido", "Como funciona", "Preços", "Parceiros", "Mais", "Globe"]) assert.doesNotMatch(topo, new RegExp(fora), fora);
  // O globo de idioma: só pela chave (desligada, o topo fica igual).
  assert.equal((topo.match(/<SeletorIdioma/g) ?? []).length, (topo.match(/SELETOR_IDIOMA && <SeletorIdioma/g) ?? []).length);
});

// Asserção alterada (E1368, decisão do Daniel 09/12): "Parceiros" sai do cromo público; entra a entrada do avaliador.
test("rodapé: Publicar pedido, Como funciona, Preços e Ser avaliador", () => {
  const rodape = ler("components/layout/footer.tsx");
  for (const [href, nome] of [["/pedidos/novo", "Publicar pedido"], ["/como-funciona", "Como funciona"], ["/planos", "Preços"] /* E563: atrás de PRECOS_VISIVEL */, ["/parceiros/avaliadores", "Ser avaliador"]])
    assert.match(rodape, new RegExp(`<FooterLink href="${href}">${nome}</FooterLink>`), nome); // E563: o de Preços fica atrás de PRECOS_VISIVEL
});

test("Fale com a Viva: Parceiros aparece dentro da página", () => {
  // Asserção alterada (E1368, decisão do Daniel 09/12): a ajuda aponta para a entrada do avaliador.
  assert.match(ler("app/(public)/ajuda/fale-com-a-viva/page.tsx"), /href="\/parceiros\/avaliadores"[^>]*data-testid="fale-avaliador"/);
});
