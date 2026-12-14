/*
  Central da equipe — o cabeçalho do mockup aprovado (central-equipe-sequencia-completa, todas as telas). Pista 4 no #4610,
  com a decisão do Gerente de 12/12: a Central segue o cabeçalho do mockup, não a casca antiga do admin.
   - nas telas da Central, a casca do painel sai de cena: sem a barra lateral verde, sem o menu de hambúrguer, sem o
     "Equipe ▾" e sem o "‹ Voltar ao site";
   - no lugar dela, o cabeçalho branco com o logo, a pílula "Central da equipe" e o avatar EQ, e o "← Voltar" na tela;
   - as outras telas do admin ficam como estão (a casca do admin).
  Roda: node --test src/lib/central/casca-central.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { AVATAR_CENTRAL, HREF_INICIO_CENTRAL, ROTAS_DA_CENTRAL, ROTULO_VOLTAR_CENTRAL, TEXTO_PILULA_CENTRAL, ehTelaDaCentral } from "./casca-central.ts";

test("os textos do cabeçalho são os do mockup", () => {
  assert.equal(TEXTO_PILULA_CENTRAL, "Central da equipe");
  assert.equal(AVATAR_CENTRAL, "EQ");
  assert.equal(ROTULO_VOLTAR_CENTRAL, "Voltar");
  assert.equal(HREF_INICIO_CENTRAL, "/admin");
});

test("só as telas da Central trocam de casca; o resto do admin fica com a casca do admin", () => {
  assert.deepEqual([...ROTAS_DA_CENTRAL], ["/admin/registo"]);
  for (const p of ["/admin/registo", "/admin/registo/"]) assert.equal(ehTelaDaCentral(p), true, p);
  for (const p of ["/admin", "/admin/", "/admin/financeiro", "/admin/registo-antigo", "/dashboard", "/dashboard/admin/registo", ""]) assert.equal(ehTelaDaCentral(p), false, p);
});

test("a casca do painel devolve a da Central nas telas da Central, antes da casca do admin", () => {
  const s = fonteSemComentarios(readFileSync(new URL("../../components/layout/dashboard-shell.tsx", import.meta.url), "utf8"));
  const central = s.indexOf("if (ehTelaDaCentral(pathname)) return <CascaCentral>{children}</CascaCentral>;");
  const casca = s.lastIndexOf("return (");
  assert.ok(central > 0, "a casca da Central entra no DashboardShell");
  assert.ok(central < casca, "antes da casca de sempre");
});
