/**
 * E1484 (Daniel, uso real de 14/12): em produção o cabeçalho do painel perdeu o LOGO OFICIAL e mostra só o nome
 * "Viva Nomads" em texto verde. A faixa do menu único (E1427, `FaixaMenuUnico` em pecas.tsx) escrevia o nome num <Link>
 * com `text-forest`, em vez de usar o componente oficial `Logo`.
 * LG-1 (18/12): o `Logo` oficial passou a ser só o nome «Viva Nomads», com espaço, sem símbolo (lg1-logo-so-nome.test.ts).
 * As asserções daqui não mudam: a faixa continua a usar o `Logo` oficial, e não um nome solto.
 * Trava: na casca real, o logo da faixa é o `Logo` oficial, com o `data-testid="mu-logo"`, e não há nome solto em verde.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const PECAS = "src/components/menu-unico/pecas.tsx";
const LOGO = "src/components/ui/logo.tsx";

function faixaReal(): string {
  const pecas = ler(PECAS);
  const ini = pecas.indexOf('data-testid="mu-faixa"');
  const fim = pecas.indexOf('data-testid="mu-busca"', ini);
  assert.ok(ini > 0 && fim > ini, "a faixa e a busca existem em pecas.tsx");
  return pecas.slice(ini, fim);
}

test("E1484 1. a faixa do menu único usa o Logo oficial (símbolo e nome), com o testid mu-logo", () => {
  const pecas = ler(PECAS);
  assert.match(pecas, /import \{[^}]*\bLogo\b[^}]*\} from "@\/components\/ui\/logo"/, "pecas.tsx importa o Logo oficial");
  const faixa = faixaReal();
  assert.match(faixa, /<Logo\b[^>]*testId="mu-logo"/, "o logo da casca real é o <Logo> oficial");
  assert.match(faixa, /<Logo\b[^>]*href="\/"/, "o logo leva à página inicial, como antes");
  assert.match(faixa, /<Logo\b[^>]*prefetch=\{false\}/, "sem pré-carregar a página inicial (E1025)");
});

test("E1484 2. a casca real já não escreve o nome solto em texto verde", () => {
  const faixa = faixaReal();
  assert.doesNotMatch(faixa, /<Link[^>]*data-testid="mu-logo"[^>]*>\s*Viva Nomads\s*<\/Link>/, "o <Link> com o nome em texto");
  assert.doesNotMatch(faixa, /classeLogo\}[^>]*data-testid="mu-logo"/, "o nome com a classe text-forest");
});

test("E1484 3. o Logo oficial aceita um testid e o põe na âncora (e na marca sem link)", () => {
  const logo = ler(LOGO);
  assert.match(logo, /testId\?: string/, "a prop testId");
  const ocorrencias = logo.match(/data-testid=\{testId\}/g) ?? [];
  assert.equal(ocorrencias.length, 2, "nas duas formas: com link e sem link");
});
