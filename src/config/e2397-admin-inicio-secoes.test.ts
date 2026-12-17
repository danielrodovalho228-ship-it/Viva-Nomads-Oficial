/*
  Ordem 2397, item 3 — a casca do admin sem área sem saída. No celular (e no app, onde o cabeçalho não tem o ☰) a
  página inicial do admin era quase vazia: as seções de gestão só se alcançavam pelo menu lateral. A inicial lista
  TODAS as seções da barra (a mesma fonte, menu-admin.ts), cada uma uma vez, e cada subpágina fora da barra tem a
  porta na página da seção-mãe (Encerramentos em Contratos, Pedidos em Parceiros).
  Roda: node --test src/config/e2397-admin-inicio-secoes.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BARRA_ADMIN, FORA_DA_BARRA_OBSERVADOR, ITEM_PREMISSAS_OBSERVADOR, PAGINAS_BARRA_ADMIN, secoesDaInicialAdmin } from "./menu-admin.ts";

const hrefs = (o: { observadorQa: boolean }) => secoesDaInicialAdmin(o).flatMap((g) => g.itens.map((i) => i.href));

test("a inicial do admin lista toda seção da barra, uma vez, menos ela própria", () => {
  const lista = hrefs({ observadorQa: false });
  const esperado = PAGINAS_BARRA_ADMIN.map((i) => i.href!).filter((h) => h !== "/admin");
  assert.deepEqual([...lista].sort(), [...esperado].sort());
  assert.equal(new Set(lista).size, lista.length, "nenhuma seção repetida");
});

test("os grupos da inicial são os da barra, na mesma ordem e com o mesmo nome", () => {
  const grupos = secoesDaInicialAdmin({ observadorQa: false }).map((g) => g.titulo);
  assert.deepEqual(grupos, ["Pendências", ...BARRA_ADMIN.filter((i) => i.filhos).map((i) => i.rotulo)]);
});

test("a observadora da QA vê o que a barra dela mostra (sem a Caixa dos Sócios; com as Premissas)", () => {
  const lista = hrefs({ observadorQa: true });
  for (const h of FORA_DA_BARRA_OBSERVADOR) assert.ok(!lista.includes(h), h);
  assert.ok(lista.includes(ITEM_PREMISSAS_OBSERVADOR.href!));
});

const INICIAL = readFileSync("src/app/(dashboard)/admin/page.tsx", "utf8");
const BLOCO = readFileSync("src/components/admin/secoes-da-gestao.tsx", "utf8");

test("a página inicial do admin mostra o bloco das seções, abaixo do computador (onde não há barra lateral)", () => {
  assert.match(INICIAL, /<SecoesDaGestao \/>/);
  assert.match(BLOCO, /secoesDaInicialAdmin\(\{ observadorQa \}\)/);
  assert.match(BLOCO, /data-testid="admin-secoes"/);
  // A barra lateral aparece a partir de lg; abaixo dela, o bloco é o caminho para cada seção.
  assert.match(BLOCO, /className="[^"]*\blg:hidden\b/);
  // Cada seção é um link com a área de toque de 44 px.
  assert.match(BLOCO, /<Link href=\{i\.href\}[^>]*className="[^"]*\bmin-h-11\b/);
});

test("as subpáginas fora da barra têm a porta na página da seção-mãe", () => {
  assert.match(readFileSync("src/app/(dashboard)/admin/contratos/page.tsx", "utf8"), /href="\/admin\/contratos\/encerramentos"/);
  assert.match(readFileSync("src/app/(dashboard)/admin/parceiros/page.tsx", "utf8"), /href="\/admin\/parceiros\/pedidos"/);
});
