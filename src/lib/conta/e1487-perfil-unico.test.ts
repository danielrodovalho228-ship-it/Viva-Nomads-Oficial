/*
  E1487, item 4 — um perfil só. A foto da faixa e o cartão "Ver perfil" levam a /dashboard/conta/perfil. Essa página abre
  com o bloco "Como os outros veem você" (o espelho do perfil público, SeuPerfilPublico, que já existe) e a edição por
  baixo. /dashboard/conta/perfil-publico deixa de ser tela: leva ao Perfil com esse bloco aberto (#como-os-outros-veem).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ANCORA_COMO_TE_VEEM, HREF_PERFIL_COMO_TE_VEEM, TITULO_COMO_TE_VEEM } from "./perfil-unico.ts";

const PAGINA = fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/conta/[secao]/page.tsx", "utf8"));

test("E1487 P1. os textos e o endereço do bloco vêm de uma fonte só", () => {
  assert.equal(TITULO_COMO_TE_VEEM, "Como os outros veem você");
  assert.equal(ANCORA_COMO_TE_VEEM, "como-os-outros-veem");
  assert.equal(HREF_PERFIL_COMO_TE_VEEM, "/dashboard/conta/perfil#como-os-outros-veem");
});

test("E1487 P2. /dashboard/conta/perfil-publico leva ao Perfil com o bloco aberto (já não é uma subtela)", () => {
  const bloco = PAGINA.slice(PAGINA.indexOf('bruta === "perfil-publico"'), PAGINA.indexOf("const secao ="));
  assert.match(bloco, /redirect\(HREF_PERFIL_COMO_TE_VEEM\)/);
  assert.doesNotMatch(bloco, /<CascaConta/, "a subtela antiga saiu");
});

test("E1487 P3. o Perfil abre com o bloco 'Como os outros veem você' e a edição por baixo", () => {
  const caso = PAGINA.slice(PAGINA.indexOf('case "perfil":'), PAGINA.indexOf('case "papeis":'));
  const bloco = caso.indexOf("<ComoOsOutrosTeVeem");
  const edicao = caso.indexOf("<PerfilTela");
  assert.ok(bloco > 0, "o bloco está no Perfil");
  assert.ok(edicao > bloco, "a edição vem por baixo do bloco");
  const comp = fonteSemComentarios(readFileSync("src/components/account/como-os-outros-te-veem.tsx", "utf8"));
  assert.match(comp, /id=\{ANCORA_COMO_TE_VEEM\}/);
  assert.match(comp, /\{TITULO_COMO_TE_VEEM\}/);
  assert.match(comp, /<SeuPerfilPublico \/>/, "o espelho que já existe, sem outro desenho");
});

test("E1487 P4. o endereço antigo redireciona no servidor (proxy, E798), antes de desenhar, com ou sem login", async () => {
  const { redirecionamentoDaConta } = await import("./redirecionar-no-servidor.ts");
  const sp = new URLSearchParams();
  for (const tela of ["larga", "estreita", undefined]) {
    assert.equal(redirecionamentoDaConta("/dashboard/conta/perfil-publico", sp, tela), HREF_PERFIL_COMO_TE_VEEM);
    assert.equal(redirecionamentoDaConta("/dashboard/conta/perfil-publico/", sp, tela), HREF_PERFIL_COMO_TE_VEEM);
  }
});
