/*
  E1494 (14/12) — Conta › Segurança e verificações: uma porta por ação.
  (a) A senha e as duas etapas têm o cartão delas nesta página ("Alterar senha", "Verificação em duas etapas") e o
      e-mail está no topo ("Acesso e segurança"). A lista do fundo não repete nenhum dos três — nada de "Alterar senha"
      / "Ativar" que leva para a mesma página.
  (b) A ação do documento vive num sítio só (Conta › Dados): a Segurança não tem "Enviar novo documento".
  Roda: node --test --experimental-strip-types src/lib/seguranca/e1494-seguranca.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));
const blocos = ler("components/account/conta-blocos.tsx");
const lista = blocos.slice(blocos.indexOf("export function ConfiancaLista("));
const pagina = ler("app/(dashboard)/dashboard/conta/seguranca/page.tsx");

test("SG-1 (a): a lista do fundo não repete e-mail, duas etapas nem senha", () => {
  const chaves = [...lista.matchAll(/^\s+chave: "([\w-]+)",$/gm)].map((m) => m[1]);
  assert.deepEqual(chaves.filter((c) => c !== "linkedin"), ["celular", "identidade"]);
  assert.doesNotMatch(lista, /Alterar senha|"Ativar"|"Gerenciar"|href: "\/dashboard\/conta\/seguranca"/);
});

test("SG-1 (a): cada ação tem o seu cartão na página, uma vez", () => {
  assert.equal((pagina.match(/<ChangePassword \/>/g) ?? []).length, 1);
  assert.equal((pagina.match(/<DuasEtapasPanel /g) ?? []).length, 1);
  assert.equal((pagina.match(/<EstadoDeRelance \/>/g) ?? []).length, 1);
});

test("SG-2 (b): sem 'Enviar novo documento' na Segurança", () => {
  for (const s of [pagina, lista]) assert.doesNotMatch(s, /novo documento/i);
});
