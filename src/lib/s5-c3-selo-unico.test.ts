/*
  Superfície 5, fecho do C3 pelo coordenador (Gerente, 08/12):
  (a) /para-proprietarios: o passo 1 deixa de mencionar o selo e fica "Fotos, valor e regras da casa."; a lista "trabalho
      chato" mantém os três itens aprovados a 04/12 (um deles é a única menção ao selo na página).
  (b) Trava-guarda: a página do anúncio mostra EXACTAMENTE um selo Pronto para Morar, sobre a foto da galeria (um por
      largura: o carrossel md:hidden no celular, o mosaico hidden md:block no computador). Nenhum segundo selo no resto
      da página: nem o badge, nem o nome do selo escrito, nem a definição de SELOS.prontoParaMorar.
  Roda: node --test src/lib/s5-c3-selo-unico.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../${p}`, import.meta.url), "utf8"));
const conta = (s: string, re: RegExp) => (s.match(re) ?? []).length;

test("C3 (a): o passo 1 de /para-proprietarios sem o selo; a lista dos três itens de 04/12 fica", () => {
  const prop = ler("app/(public)/para-proprietarios/page.tsx");
  // Asserção alterada (E1370): o passo leva também o nome do seu desenho; o título e o texto não mudam.
  assert.ok(prop.includes('{ t: "Anuncie de graça", d: "Fotos, valor e regras da casa.", ilustracao: "anunciar" as const },'));
  assert.equal(conta(prop, /selo Pronto para Morar|Selo Pronto para Morar/g), 1, "o selo é dito uma vez na página");
  const lista = prop.slice(prop.indexOf("A plataforma cuida do trabalho chato"), prop.indexOf("].map((item)"));
  assert.deepEqual(
    [...lista.matchAll(/"([^"]+)",/g)].map((m) => m[1]),
    ["Checklist de qualificação que ajuda a declarar a regularidade da locação.", "Selo Pronto para Morar para seu anúncio se destacar na busca.", "Pagamento mensal direto na sua conta."],
  );
});

const SELO = /<ReadyToLiveBadge\b|Pronto para Morar|prontoParaMorar|readyToLive=/g;

test("C3 (b): a página do anúncio passa o selo uma vez só, à galeria", () => {
  const pagina = ler("app/(public)/imoveis/[id]/property-detail.tsx");
  assert.equal(conta(pagina, SELO), 1, "uma única ocorrência de selo na página");
  assert.match(pagina, /<PropertyGallery[^>]*readyToLive=\{property\.readyToLiveBadge\}/);
});

test("C3 (b): a galeria desenha um selo por largura, sobre a foto", () => {
  const g = ler("components/property-gallery.tsx");
  assert.equal(conta(g, /<ReadyToLiveBadge\b/g), 2);
  const cel = g.slice(g.indexOf("function MobileCarousel"));
  assert.match(cel, /data-testid="galeria-celular"/);
  assert.match(g, /className="relative -mx-4 -mt-8 sm:-mx-8 md:hidden" data-testid="galeria-celular"/);
  assert.match(g, /className="relative hidden md:block" data-testid="galeria-mosaico"/);
  // Pista 3: "exactamente um" também é "pelo menos um" — cada largura recebe o selo e desenha-o no seu bloco. Sem isto,
  // o mosaico (ou o carrossel) com readyToLive={false} deixa o computador (ou o celular) sem selo nenhum, com a contagem a 2.
  assert.match(g, /<MobileCarousel\b[^>]*\sreadyToLive=\{readyToLive\}/, "o carrossel do celular recebe o selo");
  assert.match(g, /<DesktopMosaic\b[^>]*\sreadyToLive=\{readyToLive\}/, "o mosaico do computador recebe o selo");
  const blocoCel = g.slice(g.indexOf('data-testid="galeria-celular"'), g.indexOf("function DesktopMosaic"));
  const blocoMos = g.slice(g.indexOf('data-testid="galeria-mosaico"'), g.indexOf("export function Lightbox"));
  assert.match(blocoCel, /\{readyToLive && \([\s\S]*?<ReadyToLiveBadge\b/, "o selo do celular está no bloco do carrossel");
  assert.match(blocoMos, /\{readyToLive && \([\s\S]*?<ReadyToLiveBadge\b/, "o selo do computador está no bloco do mosaico");
});

test("C3 (b): nenhum componente da página do anúncio desenha um segundo selo", () => {
  const pasta = new URL("../components/property/", import.meta.url);
  const comSelo = readdirSync(pasta)
    .filter((f) => f.endsWith(".tsx"))
    .filter((f) => conta(fonteSemComentarios(readFileSync(new URL(f, pasta), "utf8")), SELO) > 0);
  assert.deepEqual(comSelo, []);
});
