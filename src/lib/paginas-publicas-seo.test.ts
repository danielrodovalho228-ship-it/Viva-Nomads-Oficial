/*
  Pacote Otávio 09/10 (#36, #37, #38): SEO e rótulos das páginas públicas.
  Roda: node --test src/lib/paginas-publicas-seo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { paginaInstitucional } from "./seo/estruturados.ts";

const ler = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("#38: /excluir-conta é indexada (A22: página pública da exclusão de dados)", () => {
  const s = ler("app/(public)/excluir-conta/page.tsx");
  // Asserção alterada (A22, 16/12): /excluir-conta deixa de redirecionar e passa a ser a página pública que as lojas pedem
  // para a exclusão de dados; por isso pode ser indexada e tem endereço canónico próprio.
  assert.doesNotMatch(s, /robots:\s*\{\s*index:\s*false/);
  assert.match(s, /canonical: "\/excluir-conta"/);
});

test("#38: /como-funciona e /empresas têm JSON-LD válido e seguro", () => {
  for (const p of ["app/(public)/como-funciona/page.tsx", "app/(public)/empresas/page.tsx"]) {
    assert.match(ler(p), /<JsonLd dados=\{paginaInstitucional\(/, p);
  }
  const d = paginaInstitucional("https://vivanomads.com.br", { caminho: "/empresas", nome: "Para empresas", descricao: "Texto" });
  assert.equal(d["@type"], "WebPage");
  assert.equal(d.url, "https://vivanomads.com.br/empresas");
  assert.equal(d.isPartOf.url, "https://vivanomads.com.br");
});

test("#36: /cidades existe (E874: é o índice das cidades, não mais um redirecionamento); title de /precos é descritivo (<= 60)", () => {
  const c = ler("app/(public)/cidades/page.tsx");
  assert.match(c, /data-testid="indice-cidades"/);
  const p = ler("app/(public)/precos/page.tsx");
  const m = p.match(/title:\s*"([^"]+)"/);
  assert.ok(m);
  assert.match(m![1], /imóveis mobiliados/i);
  assert.ok(m![1].length <= 60, `title com ${m![1].length} caracteres`);
});

test("#37: no topo, a porta do dono tem um nome só (E176); o rodapé leva o 'Anunciar meu imóvel' ao cadastro", () => {
  // E450: o item do topo leva primeiro à página pública do dono. L-072 (07/12): o nome passa de "Anunciar" a "Para proprietários".
  assert.match(ler("lib/constants.ts"), /\{ href: "\/para-proprietarios", label: "Para proprietários" \}/);
  const foot = ler("components/layout/footer.tsx");
  // L-072: o rodapé perde o "(com login)" — sem login, a entrada explica o motivo e segue para o cadastro.
  assert.match(foot, /<FooterLink href="\/dashboard\/imoveis\/novo">Anunciar meu imóvel<\/FooterLink>/);
  assert.doesNotMatch(foot, /com login/);
});

test("botões de Novo anúncio (logado) abrem direto o cadastro pelas Fotos, não /qualificar", () => {
  const novo = "/dashboard/imoveis/novo";
  const lista = ler("app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");
  // Asserção alterada (E1425, telas 6 e 7, decisão do Gerente de 13/12/2026): o botão de Meus imóveis diz "Anunciar uma casa"; o destino é o mesmo.
  assert.match(lista, new RegExp(`href="${novo}"[^>]*>\\s*<Plus[^]*?Anunciar uma casa`));
  const painel = ler("app/(dashboard)/dashboard/visao-geral-client.tsx");
  assert.match(painel, new RegExp(`href="${novo}"[^>]*>\\s*<ClipboardCheck[^]*?Novo anúncio`));
  // Prompt 42: a conta sem imóvel tem um único primário, "Cadastrar meu imóvel" (no lugar do "Começar agora").
  assert.match(painel, new RegExp(`href="${novo}" variant="primary"[^>]*>\\s*Cadastrar meu imóvel`));
  const nav = ler("components/layout/navbar.tsx");
  assert.ok(!/href="\/qualificar" variant="accent"/.test(nav));
  // E176: o "Anunciar" do topo sai do PUBLIC_NAV (um nome só), direto para o cadastro.
  assert.ok(!nav.includes("/qualificar"));
  assert.ok(!ler("lib/constants.ts").includes('"/qualificar"'));
});
