/*
  Central da equipe, fatia 3a (mockup central-equipe-sequencia-completa, tela 6 "Contas e pessoas", aprovado pelo Daniel
  em 12/12/2026): "Procurar por nome, e-mail ou telefone. A ficha mostra o estado, não a vida da pessoa." / "As conversas
  dela com proprietários não se abrem aqui. O atendimento lê só as conversas do Fale com a Viva."
   - a busca de contas procura por nome, e-mail ou telefone (o telefone só pelos dígitos), sem deixar caracteres que
     mudam o filtro;
   - marcar e desmarcar a conta de teste passa pela função marcar_conta_teste (0402), com o registo de acções; quem
     marca vai junto;
   - a tela diz as frases do mockup.
  Roda: node --test src/lib/central/contas-central.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TEXTO_CONTAS_CONTEXTO, TEXTO_CONTAS_NOTA, filtroBuscaConta } from "./contas-central.ts";
import { mudarContaTeste, type DepsContaTeste } from "../admin/conta-teste.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));

test("a busca: nome, e-mail ou telefone; o telefone pelos dígitos; sem caracteres do filtro", () => {
  assert.equal(filtroBuscaConta(undefined), null);
  assert.equal(filtroBuscaConta("   "), null);
  assert.equal(filtroBuscaConta("Marina"), "full_name.ilike.%Marina%,email.ilike.%Marina%");
  assert.equal(filtroBuscaConta("marina@exemplo.com"), "full_name.ilike.%marina@exemplo.com%,email.ilike.%marina@exemplo.com%");
  assert.equal(filtroBuscaConta("(34) 99999-0000"), "full_name.ilike.%34 99999-0000%,email.ilike.%34 99999-0000%,phone.ilike.%34999990000%");
  assert.equal(filtroBuscaConta("a,b(c)*d%e\\f"), "full_name.ilike.%a b c d e f%,email.ilike.%a b c d e f%");
  assert.equal(filtroBuscaConta("123"), "full_name.ilike.%123%,email.ilike.%123%", "telefone só com 4 dígitos ou mais");
  assert.ok((filtroBuscaConta("x".repeat(200)) ?? "").length < 200, "termo curto");
});

test("as frases da tela", () => {
  assert.equal(TEXTO_CONTAS_CONTEXTO, "Procurar por nome, e-mail ou telefone. A ficha mostra o estado, não a vida da pessoa.");
  assert.equal(TEXTO_CONTAS_NOTA, "As conversas entre moradores e proprietários não se abrem aqui. O atendimento lê só as conversas do Fale com a Viva.");
  const pagina = ler("../../app/(dashboard)/admin/usuarios/page.tsx");
  assert.match(pagina, /data-testid="contas-central-contexto"[^>]*>\s*\{TEXTO_CONTAS_CONTEXTO\}/);
  assert.match(pagina, /data-testid="contas-central-nota"[^>]*>\s*\{TEXTO_CONTAS_NOTA\}/);
  assert.match(pagina, /const busca = filtroBuscaConta\(f\.q\);\s*if \(busca\) q = q\.or\(busca\);/);
  assert.doesNotMatch(pagina, /q\.ilike\("full_name"/);
});

test("marcar a conta de teste passa pela função do banco, com quem marca", async () => {
  const acao = ler("../data/conta-teste-actions.ts");
  assert.match(acao, /admin\.rpc\("marcar_conta_teste", \{ p_autor: autor, p_perfil: id, p_marcar: valor \}\)/);
  assert.doesNotMatch(acao, /from\("profiles"\)\.update\(\{ is_teste/);
  const vistos: unknown[][] = [];
  const deps: DepsContaTeste = {
    usuarioId: async () => "aaaaaaaa-0000-4000-8000-000000000001",
    ehAdmin: async () => true,
    servico: { gravarIsTeste: async (...a) => (vistos.push(a), true), slugParceiro: async () => null },
    log: async () => {},
    revalidar: () => {},
  };
  await mudarContaTeste(deps, "bbbbbbbb-0000-4000-8000-000000000002", true);
  assert.deepEqual(vistos, [["bbbbbbbb-0000-4000-8000-000000000002", true, "aaaaaaaa-0000-4000-8000-000000000001"]]);
});
