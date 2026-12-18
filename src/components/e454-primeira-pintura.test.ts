/* Roda: node --test src/components/e454-primeira-pintura.test.ts
  E454: as fotos da primeira fileira de cartões carregam já e com prioridade alta (sem retângulo cinza na primeira pintura), e o
  espaço da foto já nasce reservado na proporção final (4:3). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(p, "utf8");

test("E454: o cartão reserva a foto em 4:3 e repassa a prioridade só para a 1ª foto", () => {
  const card = ler("src/components/property-card.tsx");
  assert.match(card, /relative aspect-\[4\/3\] overflow-hidden rounded-xl bg-surface-2" data-testid="cartao-foto"/);
  assert.match(card, /export const PRIMEIRA_FILEIRA = 4;/);
  // Asserção alterada (E1358 reaberto, 09/12): o carrossel saiu do cartão (decisão do Daniel: o cartão novo para todos);
  // a prioridade vai ao Mosaico, que a põe só na 1.ª foto (a prova renderizada é a E1358-T4).
  // Asserção alterada (desempenho parte 3, §28, 17/12): o Mosaico recebe também a largura do cartão no celular
  // (cartaoNoCelular), para o `sizes` de cada foto; a prioridade continua a ir só ao Mosaico. Mesma força: a linha exata.
  assert.match(card, /<Mosaico fotos=\{fotos\} alt=\{property\.title\} prioridade=\{prioridade\} cartaoNoCelular=\{cartaoNoCelular\} \/>/);
  assert.equal(card.split("priority={prioridade}").length - 1, 1, "só a 1.ª foto do mosaico");
});

test("E454: a busca e as listas de cartões acima da dobra marcam a primeira fileira como prioridade", () => {
  // Asserção alterada (E1358, decisão do Daniel de 07/12: cartão da /buscar no padrão Furnished Finder): na /buscar só o PRIMEIRO cartão carrega
  // com prioridade; os outros ficam preguiçosos.
  assert.match(ler("src/app/(public)/buscar/search-client.tsx"), /prioridade=\{i === 0\}/);
  assert.match(ler("src/app/(public)/page.tsx"), /prioridade=\{i < PRIMEIRA_FILEIRA\}/);
  assert.match(ler("src/components/cidades/bairro-pagina.tsx"), /prioridade=\{n < PRIMEIRA_FILEIRA\}/);
  assert.match(ler("src/app/(public)/proprietario/[id]/page.tsx"), /prioridade=\{n < PRIMEIRA_FILEIRA\}/);
  assert.match(ler("src/components/favoritos-lista.tsx"), /prioridade=\{i < PRIMEIRA_FILEIRA\}/);
});

test("E454: a prioridade vira carga imediata com prioridade alta de rede no BrandImage (e as demais seguem preguiçosas)", () => {
  const b = ler("src/components/brand-image.tsx");
  // E1339: entre a prioridade e o resto preguiçoso cabe só o "carregarJa" do carrossel do celular (eager sem prioridade alta).
  assert.match(b, /priority \? \{ loading: "eager" as const, fetchPriority: "high" as const \} : (?:carregarJa \? \{ loading: "eager" as const \} : )?\{\}/);
});
