/*
  E1488 (definição do coordenador, 14/12): no computador, com sessão, a faixa do topo passa a ter o logótipo, as 5 abas
  de trabalho do papel ativo, a busca, o sino, a foto e o ≡. As abas saem de abas-painel.ts (a fonte única da barra de
  baixo do celular), na mesma lista e na mesma ordem, sem nenhum nome escrito na faixa. Entre 1024 e 1279 a caixa de
  busca passa a ícone; abaixo de 1024 fica a v3.1; sem sessão, como hoje (sem links públicos na faixa com sessão).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { abasDoPapel, rotuloDaAba } from "../nav-mobile.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const PECAS = ler("src/components/menu-unico/pecas.tsx");
const FAIXA = PECAS.slice(PECAS.indexOf("export function FaixaMenuUnico"), PECAS.indexOf("export const CLASSE_SINO_FAIXA"));
const CASCA = ler("src/components/menu-unico/menu-unico-da-casca.tsx");
const BARRA = ler("src/components/layout/mobile-tab-bar.tsx");

const NOMES = (p: "morador" | "proprietario" | "parceiro") => {
  const l = abasDoPapel(p, { comContrato: false });
  return l.map((t) => rotuloDaAba(t, l.length));
};

test("E1488 1. as 5 abas de cada papel na fonte única (abas-painel.ts), na ordem da barra de baixo", () => {
  assert.deepEqual(NOMES("morador"), ["Início", "Buscar", "Pedidos", "Mensagens", "Estadia"]);
  // A 2.ª aba do proprietário chama-se "Meus imóveis" na fonte única desde o E1425 (a definição escreve "Anúncios").
  assert.deepEqual(NOMES("proprietario"), ["Início", "Meus imóveis", "Interessados", "Contratos", "Mensagens"]);
  assert.deepEqual(NOMES("parceiro"), ["Início", "Pedidos", "Agenda", "Ganhos", "Mensagens"]);
  assert.equal(abasDoPapel("morador", { comContrato: false })[2].href, "/dashboard/pedidos", "a aba Pedidos leva a Meus pedidos");
});

test("E1488 2. a faixa e a barra de baixo leem a MESMA lista (um hook só) e a faixa não escreve nenhum nome de aba", () => {
  assert.match(BARRA, /useBarraDoPapel\(/, "a barra de baixo lê a lista do hook partilhado");
  assert.match(CASCA, /useBarraDoPapel\(/, "a faixa lê a mesma lista");
  assert.doesNotMatch(BARRA, /abasDoPapel\(/, "a barra não calcula a lista por fora");
  assert.match(CASCA, /<FaixaMenuUnico[\s\S]*?\babas=\{/, "a casca dá as abas à faixa");
  const nomes = [...new Set([...NOMES("morador"), ...NOMES("proprietario"), ...NOMES("parceiro")])];
  for (const n of nomes) {
    for (const [fonte, nome] of [[FAIXA, "FaixaMenuUnico"], [CASCA, "menu-unico-da-casca"]] as const) {
      assert.ok(!fonte.includes(`"${n}"`) && !fonte.includes(`>${n}<`), `${nome} não escreve "${n}"`);
    }
  }
});

test("E1488 3. as abas só a partir de 1024 px (abaixo, a v3.1 sem mudanças) e só com sessão", () => {
  const nav = FAIXA.slice(FAIXA.indexOf('data-testid="mu-faixa-abas"') - 400, FAIXA.indexOf('data-testid="mu-faixa-abas"'));
  assert.match(nav, /hidden[^"]*lg:flex/, "a fila das abas: escondida abaixo de lg (1024), à vista a partir daí");
  assert.match(FAIXA, /pessoa && abas/, "sem sessão (pessoa nula), nenhuma aba");
  assert.match(FAIXA, /data-testid="mu-faixa-aba"/);
  assert.match(FAIXA, /aria-current=\{a\.atual \? "page" : undefined\}/, "a aba acesa diz que é a página atual");
});

test("E1488 4. entre 1024 e 1279 a busca é ícone; a partir de 1280, a caixa", () => {
  const icone = FAIXA.slice(FAIXA.indexOf('data-testid="mu-busca-icone"') - 300, FAIXA.indexOf('data-testid="mu-busca-icone"'));
  assert.match(icone, /hidden[^"]*lg:grid[^"]*xl:hidden/, "o ícone só entre lg (1024) e xl (1280)");
  assert.match(PECAS, /CLASSE_BUSCA_COM_ABAS = "[^"]*hidden[^"]*xl:flex/, "com as abas, a caixa só a partir de xl (1280)");
});
