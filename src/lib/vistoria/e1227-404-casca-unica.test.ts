import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

/*
  E1227: o perfil de um avaliador inexistente (UDI-005) chama notFound() dentro de (public). Sem not-found no segmento,
  o Next desenhava o not-found da RAIZ — que traz a casca própria (faixa, cabeçalho, rodapé) — dentro do layout de
  (public), que já tem a casca: tudo aparecia duas vezes. Agora o segmento tem o seu not-found, só com o conteúdo.
  Roda: node --test src/lib/vistoria/e1227-404-casca-unica.test.ts
*/
const ARQ = "src/app/(public)/avaliadores/[numero]/not-found.tsx";
const ler = () => readFileSync(ARQ, "utf8");

test("E1227: o perfil do avaliador tem not-found próprio", () => {
  assert.ok(existsSync(ARQ), "falta o not-found do segmento");
});

test("E1227: sem casca — a faixa, o cabeçalho, o rodapé e a barra vêm do layout de (public)", () => {
  const s = ler();
  for (const casca of ["AvisoTestes", "Navbar", "Footer", "MobileTabBar", "PularParaConteudo"]) {
    assert.doesNotMatch(s, new RegExp(`\\b${casca}\\b`), `${casca} não pode voltar ao not-found do avaliador`);
  }
  assert.doesNotMatch(s, /<main\b/, "o <main id=conteudo> é do layout de (public)");
});

test("E1227: o conteúdo é o mesmo da 404 do site (sem texto novo)", () => {
  const s = ler();
  // Asserção alterada (item 55, Pista 3 no #4900): os textos da 404 do site moram na fonte única do miolo.
  const raiz = readFileSync("src/components/nao-encontrada/conteudo-da-404.tsx", "utf8");
  for (const t of ["Página não encontrada", "Não encontramos esta página. Já que você está aqui, veja estes imóveis disponíveis.", "É proprietário? Anuncie seu imóvel →", "Precisa de ajuda? Central de Ajuda →"]) {
    assert.ok(raiz.includes(t), `a raiz mudou: ${t}`);
    assert.ok(s.includes(t), `falta: ${t}`);
  }
  assert.match(s, /<BuscaNaoEncontrada \/>/);
  assert.match(s, /<DestaquesDa404 \/>/);
  assert.match(s, /robots:\s*null/);
});
