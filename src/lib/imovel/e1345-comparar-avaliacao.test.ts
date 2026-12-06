/*
  E1345 (classe C do coordenador, 05/12): no comparar populado a avaliação ficava oculta — o comparar lia os escalares do
  anúncio (rating/reviewCount), e os anúncios de exemplo, que na página do imóvel mostram as avaliações ilustrativas,
  apareciam com "—"; e o formato era outro ("4,5 (8)"). Agora o comparar mostra a avaliação com a MESMA fonte e o MESMO
  formato da página do imóvel (notaDoImovel + textoDaNota: "4,7 · 11 avaliações do imóvel") e, sem avaliações, a mesma
  frase que essa página usa ("Novo na plataforma").
  Roda: node --test src/lib/imovel/e1345-comparar-avaliacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Property } from "../types.ts";
import { notaDoImovel, textoNotaDoImovel, TEXTO_SEM_AVALIACOES } from "./nota-do-imovel.ts";
import { textoDaNota } from "./rotulo-avaliacoes.ts";
import { resumoAvaliacoesExemplo } from "../../config/exemplo-proprietarios.ts";
import { montarTabela } from "../busca/comparar.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const imovel = (o: Partial<Property>) => ({ id: "aaaaaaaa-0000-4000-8000-000000000001", monthlyPrice: 0, bedrooms: 0, bathrooms: 0, areaM2: 0, prepFee: 0, rating: 0, reviewCount: 0, ...o }) as Property;
const avaliacao = (ps: Property[]) => montarTabela(ps).find((l) => l.chave === "avaliacao")!.valores;

test("anúncio de exemplo: a nota é a das avaliações ilustrativas (a da página do imóvel), não os escalares do anúncio", () => {
  const r = resumoAvaliacoesExemplo("ube-001");
  assert.ok(r, "o ube-001 tem avaliações de exemplo");
  const p = imovel({ id: "ube-001", rating: 0, reviewCount: 0 });
  assert.deepEqual(notaDoImovel(p), r);
  assert.equal(textoNotaDoImovel(p), textoDaNota(r.media, r.n, "imovel"));
  assert.deepEqual(avaliacao([p]), [textoDaNota(r.media, r.n, "imovel")]);
});

test("anúncio real: a média e a contagem das avaliações publicadas, no formato da página (e o singular com 1)", () => {
  assert.deepEqual(avaliacao([imovel({ rating: 4.5, reviewCount: 8 }), imovel({ rating: 5, reviewCount: 1 })]), [
    "4,5 · 8 avaliações do imóvel",
    "5,0 · 1 avaliação do imóvel",
  ]);
  // Na página do imóvel há o array das avaliações: a mesma conta (a contagem é o array; a média, a do anúncio ou a das notas).
  assert.equal(textoNotaDoImovel(imovel({ rating: 0, reviewCount: 0, reviews: [{ rating: 4 }, { rating: 5 }] as Property["reviews"] })), "4,5 · 2 avaliações do imóvel");
});

test("sem avaliações: a mesma frase da página do imóvel, nunca o traço", () => {
  assert.equal(TEXTO_SEM_AVALIACOES, "Novo na plataforma");
  // Mordida (05/12): sem avaliações publicadas, uma média antiga do anúncio não vira "4,5 · 0 avaliações"; e uma contagem
  // com média zero também não vira nota.
  assert.equal(notaDoImovel(imovel({ rating: 4.5, reviewCount: 0 })), null);
  assert.equal(notaDoImovel(imovel({ rating: 4, reviewCount: 9, reviews: [] as Property["reviews"] })), null);
  assert.equal(notaDoImovel(imovel({ rating: 0, reviewCount: 3 })), null);
  assert.equal(textoNotaDoImovel(imovel({ rating: 4.5, reviewCount: 0 })), TEXTO_SEM_AVALIACOES);
  assert.deepEqual(avaliacao([imovel({}), imovel({ id: "ube-999" })]), [TEXTO_SEM_AVALIACOES, TEXTO_SEM_AVALIACOES]);
});

test("a página do imóvel e o comparar usam a mesma função e a mesma frase", () => {
  const detalhe = fonteSemComentarios(readFileSync(new URL("../../app/(public)/imoveis/[id]/property-detail.tsx", import.meta.url), "utf8"));
  assert.match(detalhe, /const nota = notaDoImovel\(property\);/);
  assert.match(detalhe, /<NotaDoImovelTopo nota=\{nota\} exemplo=\{exemplo\} \/>/);
  const comparar = fonteSemComentarios(readFileSync(new URL("../busca/comparar.ts", import.meta.url), "utf8"));
  assert.match(comparar, /por\("avaliacao", "Avaliação", \(p\) => textoNotaDoImovel\(p\)\)/);
  // O mesmo desenho na página e no comparar: o componente único (provado por renderização em
  // src/components/property/e1345-nota.render.test.ts).
  const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(public)/comparar/page.tsx", import.meta.url), "utf8"));
  assert.match(pagina, /<NotaNaCelula texto=\{v\} \/>/);
});

/*
  Julgamento do Gerente sobre a dúvida do #4392 (05/12): a frase do "—" ("significa que o anunciante não informou") só
  aparece quando a tabela mostrada tem algum "—"; e no "Valor pet" de quem não aceita pets a célula diz "Não aceita pets"
  (texto aprovado) — o "—" ali queria dizer "não se aplica", não "não informou".
*/
import { SEM_DADO, TEXTO_NAO_ACEITA_PETS } from "../busca/comparar.ts";

test('"Valor pet": quem não aceita pets diz "Não aceita pets"; quem aceita e não deu o valor, "—"; sem resposta, "—"', () => {
  assert.equal(TEXTO_NAO_ACEITA_PETS, "Não aceita pets");
  const valorPet = (ps: Property[]) => montarTabela(ps).find((l) => l.chave === "valorPet")!.valores;
  assert.deepEqual(valorPet([imovel({ petsAllowed: false }), imovel({ petsAllowed: true }), imovel({})]), [TEXTO_NAO_ACEITA_PETS, SEM_DADO, SEM_DADO]);
});

test('a frase do "—" só aparece quando a tabela mostrada tem algum "—" (a da coluna fixa fica sempre)', () => {
  const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(public)/comparar/page.tsx", import.meta.url), "utf8"));
  assert.match(pagina, /const temSemDado = tabela\.some\(\(l\) => l\.valores\.includes\(SEM_DADO\)\);/);
  assert.match(pagina, /Rolando para o lado, a coluna dos nomes fica fixa\.\{temSemDado \? " “—” significa que o anunciante não informou\." : ""\}/);
});

// Delta da mordida da Pista 3 (05/12), N3: a média das avaliações posta ANTES da nota do anúncio passava (nenhum caso tinha
// as duas com valores diferentes). A ordem: a nota do anúncio (a média sincronizada da mesma tabela, a que a busca e o
// comparar leem) quando existe; só sem ela, a média das notas do array — e a contagem é sempre a do array, quando há.
test("N3: com a nota do anúncio E as avaliações, vale a nota do anúncio (a mesma da busca); sem ela, a média das notas", () => {
  const reviews = [{ rating: 4 }, { rating: 5 }] as Property["reviews"];
  assert.deepEqual(notaDoImovel(imovel({ rating: 4.8, reviewCount: 2, reviews })), { media: 4.8, n: 2 });
  assert.equal(textoNotaDoImovel(imovel({ rating: 4.8, reviewCount: 2, reviews })), "4,8 · 2 avaliações do imóvel");
  assert.deepEqual(notaDoImovel(imovel({ rating: 0, reviewCount: 2, reviews })), { media: 4.5, n: 2 });
  // A página (com o array) e o comparar (com os escalares) dizem o mesmo do mesmo anúncio.
  assert.equal(textoNotaDoImovel(imovel({ rating: 4.8, reviewCount: 2, reviews })), textoNotaDoImovel(imovel({ rating: 4.8, reviewCount: 2 })));
});
