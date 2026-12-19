/*
  E961 — a página 404 não viaja dentro das outras páginas.
  O Next monta o not-found.tsx da raiz em TODO pedido (ele é o conteúdo reserva do limite de "não encontrado" do
  layout) e manda o resultado no HTML de cada página. Enquanto a 404 lia os imóveis no servidor (listProperties) e
  desenhava três cartões, toda página do site pagava essa consulta e carregava os cartões, com preço, no próprio HTML —
  inclusive telas logadas como /dashboard/leads (t348: "R$ <número>" no HTML da tela do dono).
  Agora a vitrine da 404 é um componente de cliente: só busca os imóveis quando a 404 aparece de verdade.
  Roda: npm test. Na tela: t1661.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
const pagina = ler("./not-found.tsx");
// Asserção alterada (item 55, Pista 3 no #4900): o miolo da 404 mudou-se para components/nao-encontrada/conteudo-da-404.tsx,
// a fonte única da 404 da raiz e da do (public); a raiz desenha <ConteudoDa404 /> e a cobrança do miolo segue lá.
const miolo = ler("../components/nao-encontrada/conteudo-da-404.tsx");
const vitrine = ler("../components/nao-encontrada/destaques-da-404.tsx");

test("E961: a 404 não lê imóveis nem desenha cartão no servidor", () => {
  for (const f of [pagina, miolo]) {
    assert.doesNotMatch(f, /listProperties/, "a 404 não consulta os imóveis no servidor");
    assert.doesNotMatch(f, /PropertyCard/, "nenhum cartão de imóvel sai do servidor na 404");
    assert.doesNotMatch(f, /export (default )?async function/, "a 404 não espera dado nenhum");
  }
  assert.match(pagina, /<ConteudoDa404 \/>/);
  assert.match(miolo, /<DestaquesDa404 \/>/);
});

test("E961: a vitrine da 404 é de cliente e busca os imóveis só quando aparece", () => {
  assert.match(vitrine, /^"use client";/);
  assert.match(vitrine, /useProperties\("\/api\/properties"\)/);
  assert.match(vitrine, /\.slice\(0, 3\)/, "três destaques, como antes");
  // A grade par da varredura de 02/11 (2 destaques em 2 colunas; 3 em 1 e em 3 colunas) segue a mesma.
  assert.match(vitrine, /sm:grid-cols-2 sm:max-lg:\[&>:nth-child\(3\)\]:hidden lg:grid-cols-3/);
  assert.match(vitrine, /data-testid="nao-encontrada-destaques"/);
});

test("E961: enquanto busca, três cartões-fantasma na mesma grade (decisão do Gerente, ORDEM-DUET-069)", () => {
  assert.equal((vitrine.match(/<CartaoFantasma \/>/g) ?? []).length, 3, "três cartões-fantasma");
  // Asserção alterada (E1358, 07/12): as medidas do cartão de hoje: foto 4:3 e seis linhas de texto
  // (20 + 20 + 23 + 20 + 28 + 26 px, com 4 px entre elas); fantasma e destaques reservam 179 px no texto
  // (lab de 1384ffd4e, 09/12: com a caixa do cartão, o total quebra em 2 linhas a 390 e soma 18 px).
  const fantasma = vitrine.slice(vitrine.indexOf("function CartaoFantasma"), vitrine.indexOf("const GRADE"));
  assert.match(fantasma, /aspect-\[4\/3\] w-full rounded-xl/);
  assert.deepEqual([...fantasma.matchAll(/<Skeleton className="(h-[^ ]+) /g)].map((m) => m[1]), ["h-5", "h-5", "h-[23px]", "h-5", "h-7", "h-[26px]"]);
  assert.match(fantasma, /flex min-h-\[179px\] flex-1 flex-col gap-1/);
  // Asserção nova (lab de 1384ffd4e, 09/12): o cartão ganhou caixa (borda + p-3) e a 404 saltou 19 px a 390.
  // O fantasma usa a mesma caixa do cartão: borda, recuo e cantos lidos do próprio PropertyCard.
  const cartao = readFileSync("src/components/property-card.tsx", "utf8");
  const classesCartao = (cartao.match(/<div className="([^"]+)" data-testid="cartao-imovel">/) ?? [])[1] ?? "";
  const caixa = classesCartao.split(" ").filter((c) => /^(rounded|border|p-|px-|py-)/.test(c));
  const classesFantasma = (fantasma.match(/<div aria-hidden className="([^"]+)" data-testid="skeleton-cartao">/) ?? [])[1] ?? "";
  assert.ok(caixa.length > 0, "a caixa do cartão foi lida");
  for (const c of caixa) assert.ok(classesFantasma.split(" ").includes(c), `o fantasma tem ${c} como o cartão`);
  // Uma grade só (constante GRADE) para o esqueleto e para os cartões: mesmas colunas, mesmo espaçamento, sem salto.
  assert.match(vitrine, /<div className=\{GRADE\} data-testid="nao-encontrada-esqueleto">/);
  assert.match(vitrine, /<div className=\{`\$\{GRADE\} \$\{ALTURA_TEXTO\}`\} data-testid="nao-encontrada-destaques">/);
  assert.match(vitrine, /const ALTURA_TEXTO = "\[&_\[data-testid=cartao-texto\]\]:min-h-\[179px\]";/);
  // O título da seção já aparece no esqueleto (não entra depois, empurrando a página).
  assert.ok(vitrine.indexOf("Imóveis em destaque</h2>") < vitrine.indexOf("nao-encontrada-esqueleto"));
});
