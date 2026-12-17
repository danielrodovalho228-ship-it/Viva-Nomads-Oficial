/*
  Anúncios de teste do QA ("[TESTE QA] ...") nunca aparecem nas listagens públicas
  (home, busca, cidades, 404, sitemap — todas passam por listProperties).
  Roda: node --test src/lib/data/anuncio-teste.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { FAIXA_TESTE, FAIXA_TESTE_VISITANTE, ehAnuncioDeTeste, modoAnuncioTeste, semAnunciosDeTeste } from "./anuncio-teste.ts";

test("reconhece a marca de teste no começo do título", () => {
  for (const t of ["[TESTE QA] Studio Pinheiros", "[teste] Loft", "  [Teste QA 2] Casa", "[TEST] Flat", "[QA] Casa"]) {
    assert.equal(ehAnuncioDeTeste(t), true, t);
  }
});

test("título normal ou com a palavra no meio não é teste (caso negativo)", () => {
  for (const t of ["Studio mobiliado em Pinheiros", "Loft perto do teste de pista", "Casa [reformada]", "", null, undefined]) {
    assert.equal(ehAnuncioDeTeste(t), false, String(t));
  }
});

test("semAnunciosDeTeste tira só os de teste e mantém a ordem", () => {
  const lista = [{ title: "A" }, { title: "[TESTE QA] B" }, { title: "C" }];
  assert.deepEqual(semAnunciosDeTeste(lista).map((p) => p.title), ["A", "C"]);
});

test("listProperties usa o filtro", () => {
  const src = readFileSync(new URL("./properties.ts", import.meta.url), "utf8");
  // E131: a marca do título e a conta de teste, nas linhas do banco, antes de mapear.
  assert.match(src, /const semMarca = semAnunciosDeTeste\(linhas\);/);
  assert.match(src, /const mapped = await semAnunciosDeTesteNaVitrine\(data as unknown as PropertyRow\[\]\);/);
});

test("E93: anúncio de teste pelo link — faixa e 'Solicitar' desativado para quem não é dono nem admin", () => {
  assert.equal(FAIXA_TESTE_VISITANTE, "Anúncio de teste da equipe Viva — não é um imóvel disponível");
  // E786 (julgamento de 11/11): a faixa é uma só, com o texto especificado, também para a equipe.
  assert.equal(FAIXA_TESTE, "Anúncio de teste da equipe Viva — não é um imóvel disponível");
  assert.equal(modoAnuncioTeste("[TESTE] Studio", { dono: false, admin: false }), "visitante");
  assert.equal(modoAnuncioTeste("[TESTE] Studio", { dono: true, admin: false }), "equipe");
  assert.equal(modoAnuncioTeste("[QA] Studio", { dono: false, admin: true }), "equipe");
  assert.equal(modoAnuncioTeste("Studio de verdade", { dono: false, admin: false }), null);
  // Asserção alterada (fatia 2 da página nova do anúncio, 17/12): o pedido saiu da property-detail.tsx para a peça partilhada
  // components/property/pedido-no-anuncio.tsx, tal e qual; a trava lê as duas.
  const tela = (readFileSync(new URL("../../app/(public)/imoveis/[id]/property-detail.tsx", import.meta.url), "utf8") + "\n" + readFileSync(new URL("../../components/property/pedido-no-anuncio.tsx", import.meta.url), "utf8"));
  assert.match(tela, /disabled=\{pending !== null \|\| testeVisitante \|\| aguardandoPerfil\}/);
  assert.match(tela, /bloqueio=\{testeVisitante \? FAIXA_TESTE_VISITANTE : undefined\}/);
  assert.match(tela, /if \(testeVisitante\) return;/);
  // Segue fora das listagens e com noindex na página direta.
  // E1297 (ORDEM-1760): o noindex vem de marcadoComoExemplo, que inclui a marca do título e o dono conta de teste.
  const pagina = readFileSync(new URL("../../app/(public)/imoveis/[id]/page.tsx", import.meta.url), "utf8");
  assert.match(pagina, /const marcado = marcadoComoExemplo\(property, /);
  assert.match(pagina, /\.\.\.\(marcado \? \{ robots: \{ index: false, follow: true \} \} : \{\}\)/);
  assert.match(readFileSync(new URL("../anuncio/metadados-imovel.ts", import.meta.url), "utf8"), /ehAnuncioDeTeste\(p\.title\)/);
});

test("Liberação do QA: conta de teste pode 'Solicitar' no anúncio de teste; conta real segue travada (guarda)", () => {
  // Conta de teste (is_teste) que não é dona nem admin → "equipe" (Solicitar liberado).
  assert.equal(modoAnuncioTeste("[TESTE QA] Apto mobiliado 2 quartos", { dono: false, admin: false, teste: true }), "equipe");
  // Guarda: conta real (is_teste falso ou ausente) e visitante sem login seguem "visitante".
  assert.equal(modoAnuncioTeste("[TESTE QA] Apto mobiliado 2 quartos", { dono: false, admin: false, teste: false }), "visitante");
  assert.equal(modoAnuncioTeste("[TESTE QA] Apto mobiliado 2 quartos", { dono: false, admin: false }), "visitante");
  // Guarda: anúncio de verdade não muda para ninguém (a flag de teste não cria modo nenhum).
  assert.equal(modoAnuncioTeste("Apto mobiliado 2 quartos", { dono: false, admin: false, teste: true }), null);
  // A flag vem do perfil (fonte confiável) e só ela libera: a tela passa usuario.isTeste === true.
  // Asserção alterada (fatia 2 da página nova do anúncio, 17/12): o pedido saiu da property-detail.tsx para a peça partilhada
  // components/property/pedido-no-anuncio.tsx, tal e qual; a trava lê as duas.
  const tela = (readFileSync(new URL("../../app/(public)/imoveis/[id]/property-detail.tsx", import.meta.url), "utf8") + "\n" + readFileSync(new URL("../../components/property/pedido-no-anuncio.tsx", import.meta.url), "utf8"));
  assert.match(tela, /teste: usuario\?\.isTeste === true/);
  const provedor = readFileSync(new URL("../../components/auth-provider.tsx", import.meta.url), "utf8");
  assert.match(provedor, /\.select\("full_name, role, preferred_mode, papel_ativo, is_teste"\)/);
  // E793 (asserção alterada): o mapeamento perfil → usuário saiu do AuthProvider para a fonte única lib/auth/usuario-do-perfil
  // (usada também pela sessão do servidor); a regra é a mesma: só is_teste === true libera.
  assert.match(provedor, /usuarioDoPerfil\(base, profile\)/);
  const mapa = readFileSync(new URL("../auth/usuario-do-perfil.ts", import.meta.url), "utf8");
  assert.match(mapa, /isTeste: perfil\.is_teste === true/);
});
