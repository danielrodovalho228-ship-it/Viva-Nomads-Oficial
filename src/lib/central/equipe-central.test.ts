/*
  Central da equipe, fatia 3b (mockup central-equipe-sequencia-completa, "Pessoas da equipe e permissões", aprovado pelo
  Daniel em 12/12/2026): "Quem entra na Central, e o que cada pessoa pode fazer nela."
   - a tela só lê: quem é da equipe (role admin), o papel de cada um (Admin ou Observador) e o que esse papel pode;
     dar e tirar acesso não se faz aqui (o modelo de permissões novo é decisão do Gerente, nas Dúvidas do PR);
   - a tela entra no menu (grupo Equipe) e no Início da Central;
   - nunca mostra e-mail, telefone ou conversa: só o nome e o papel.
  Roda: node --test src/lib/central/equipe-central.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TEXTO_EQUIPE_CONTEXTO, TEXTO_EQUIPE_NOTA, papelNaEquipe, linhasDaEquipe } from "./equipe-central.ts";
import { ENTRADAS_CENTRAL } from "./inicio-central.ts";
import { BARRA_ADMIN, barraAdminPara, rotuloDoAdmin, tituloDoAdmin } from "../../config/menu-admin.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));
const PAGINA = "../../app/(dashboard)/admin/equipe/page.tsx";

test("as frases da tela", () => {
  assert.equal(TEXTO_EQUIPE_CONTEXTO, "Quem entra na Central, e o que cada pessoa pode fazer nela.");
  assert.equal(TEXTO_EQUIPE_NOTA, "Esta lista só mostra. Dar ou tirar acesso não se faz aqui.");
});

test("o papel de cada pessoa e o que ele pode", () => {
  assert.deepEqual(papelNaEquipe({ qa_admin: false }), { papel: "Admin", pode: "Tudo, incluindo permissões e dinheiro." });
  assert.deepEqual(papelNaEquipe({ qa_admin: null }), { papel: "Admin", pode: "Tudo, incluindo permissões e dinheiro." });
  assert.deepEqual(papelNaEquipe({ qa_admin: true }), { papel: "Observador", pode: "Vê as filas e a saúde. Não decide nada." });
});

test("as linhas: admins antes dos observadores, por nome; sem nome diz 'Conta sem nome'; a conta de teste vem marcada", () => {
  const linhas = linhasDaEquipe([
    { id: "3", full_name: "Zé Observa", qa_admin: true, is_teste: true },
    { id: "2", full_name: "  ", qa_admin: false, is_teste: false },
    { id: "1", full_name: "Ana Lima", qa_admin: false, is_teste: null },
  ]);
  assert.deepEqual(linhas, [
    { id: "1", nome: "Ana Lima", papel: "Admin", pode: "Tudo, incluindo permissões e dinheiro.", teste: false },
    { id: "2", nome: "Conta sem nome", papel: "Admin", pode: "Tudo, incluindo permissões e dinheiro.", teste: false },
    { id: "3", nome: "Zé Observa", papel: "Observador", pode: "Vê as filas e a saúde. Não decide nada.", teste: true },
  ]);
});

test("a tela só lê: o papel admin, sem e-mail nem telefone, sem botão nem ação", () => {
  const f = ler(PAGINA);
  assert.match(f, /\.from\("profiles"\)\s*\.select\("id, full_name, qa_admin, is_teste"\)/);
  assert.match(f, /\.eq\("role", "admin"\)/);
  assert.match(f, /\.is\("anonymized_at", null\)/);
  assert.match(f, /ehAdmin\(/);
  assert.doesNotMatch(f, /email|phone|conversations|messages/);
  assert.doesNotMatch(f, /"use server"|<form|<button|<Button\b|\.update\(|\.insert\(|\.delete\(|\.rpc\(/);
  for (const id of ["central-equipe", "equipe-contexto", "equipe-nota", "equipe-linha", "equipe-nome", "equipe-papel", "equipe-pode", "equipe-teste"]) {
    assert.ok(f.includes(`data-testid="${id}"`), id);
  }
  assert.match(f, /rotuloDoAdmin\("\/admin\/equipe"\)/);
  assert.match(f, /tituloDoAdmin\("\/admin\/equipe"\)/);
});

test("a tela entra no menu (grupo Equipe), para o admin e para o observador, e no Início da Central", () => {
  const equipe = (b: typeof BARRA_ADMIN) => b.find((g) => g.id === "admin-equipe")?.filhos?.map((f) => f.href);
  assert.ok(equipe(BARRA_ADMIN)?.includes("/admin/equipe"));
  assert.ok(equipe(barraAdminPara({ observadorQa: true }))?.includes("/admin/equipe"));
  assert.equal(rotuloDoAdmin("/admin/equipe"), "Pessoas da equipe");
  assert.equal(tituloDoAdmin("/admin/equipe"), "Pessoas da equipe — Admin");
  const e = ENTRADAS_CENTRAL.find((x) => x.chave === "equipe");
  assert.deepEqual(e, { chave: "equipe", rotulo: "Pessoas da equipe e permissões", sub: "Quem entra na Central e o que pode fazer", href: "/admin/equipe" });
  assert.ok(ler("../../app/(dashboard)/admin/atalhos-admin.tsx").includes('href: "/admin/equipe"'));
});
