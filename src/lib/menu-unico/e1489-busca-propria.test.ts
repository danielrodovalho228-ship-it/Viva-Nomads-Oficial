/*
  E1489 (emenda do Daniel ao E1488; precisões do coordenador, 14/12): nenhuma página fica com dois controlos de busca.
  Onde a página tem a sua busca, a caixa de busca da faixa (e o ícone de 1024–1279) não aparece. Cada página declara a
  busca própria numa só fonte que a faixa lê (<BuscaPropria />, src/lib/busca-propria.ts); a faixa não decide pelo
  endereço. A aba Buscar (navegação) fica em todas as páginas. No celular nada muda.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { COMPONENTES_COM_BUSCA_PROPRIA, FORA_DA_REGRA } from "../busca-propria-lista.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));

function todos(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) todos(p, out);
    else if (/\.tsx$/.test(n) && !/\.test\./.test(n)) out.push(p);
  }
  return out;
}

test("E1489 1. a fonte única existe: declarar, ler e o componente BuscaPropria", () => {
  assert.ok(existsSync("src/lib/busca-propria.ts"), "src/lib/busca-propria.ts");
  const f = ler("src/lib/busca-propria.ts");
  for (const nome of ["useDeclararBuscaPropria", "useHaBuscaPropria", "BuscaPropria"]) {
    assert.match(f, new RegExp(`export function ${nome}\\b`), nome);
  }
  assert.doesNotMatch(f, /pathname|usePathname|location/, "a fonte não olha para o endereço");
});

test("E1489 2. cada componente com busca própria declara-a", () => {
  assert.ok(COMPONENTES_COM_BUSCA_PROPRIA.length >= 8);
  // E1489-1 (decisão do Gerente, 14/12): a Central de ajuda (o hub /ajuda e os temas) declara busca própria.
  const rotas = COMPONENTES_COM_BUSCA_PROPRIA.flatMap((c) => c.rotas);
  for (const r of ["/", "/buscar", "/ajuda", "/ajuda/[tema]"]) assert.ok(rotas.includes(r), `${r} no inventário`);
  for (const c of COMPONENTES_COM_BUSCA_PROPRIA) {
    const f = ler(c.arquivo);
    assert.match(f, /<BuscaPropria\s*\/>|useDeclararBuscaPropria\(\)/, `${c.arquivo} declara a busca própria`);
  }
});

test("E1489 3. todo o ficheiro de src com um campo de busca está no inventário ou fora da regra com motivo", () => {
  const listados = new Set([...COMPONENTES_COM_BUSCA_PROPRIA.map((c) => c.arquivo), ...FORA_DA_REGRA.map((c) => c.arquivo)]);
  for (const x of FORA_DA_REGRA) assert.ok(x.motivo.length > 10, `motivo de ${x.arquivo}`);
  const comBusca = todos("src").filter((p) => /type="search"|role="search"/.test(ler(p)));
  assert.ok(comBusca.length > 0);
  for (const p of comBusca) assert.ok(listados.has(p), `${p} tem um campo de busca e não está no inventário E1489`);
});

test("E1489 4. a faixa lê a declaração (sem lista de endereços) e esconde a caixa e o ícone", () => {
  const CASCA = ler("src/components/menu-unico/menu-unico-da-casca.tsx");
  assert.match(CASCA, /useHaBuscaPropria\(\)/, "a casca lê a fonte única");
  assert.match(CASCA, /<FaixaMenuUnico[\s\S]*?\bsemBusca=\{/, "a casca diz à faixa");
  assert.doesNotMatch(CASCA, /"\/buscar"|"\/ajuda|"\/avaliadores|pathname === "\/"/, "nada de endereços soltos na casca");
  const PECAS = ler("src/components/menu-unico/pecas.tsx");
  const FAIXA = PECAS.slice(PECAS.indexOf("export function FaixaMenuUnico"), PECAS.indexOf("export const CLASSE_SINO_FAIXA"));
  assert.match(FAIXA, /semBusca\?: boolean/);
  assert.match(FAIXA, /!semBusca\s*&&[\s\S]*?data-testid="mu-busca"/, "a caixa só sem busca própria");
  assert.match(FAIXA, /comAbas && !semBusca\s*&&[\s\S]*?data-testid="mu-busca-icone"/, "o ícone também");
  assert.match(FAIXA, /data-testid="mu-faixa-abas"/, "as abas (a aba Buscar incluída) ficam sempre");
});
