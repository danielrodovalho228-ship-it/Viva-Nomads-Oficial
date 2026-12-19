/*
  E1494 (14/12) — Perfil, contra os mockups aprovados.
  (a) a lista "Complete seu perfil" nunca repete uma linha: a fonte (medidorPerfil) conta cada chave uma vez só, mesmo
      que o cadastro chegue com itens repetidos;
  (b) a nota de "Por que estou na cidade" sai inteira (sem truncate nem line-clamp);
  (c) MU-8: "você", nunca "te vê", nas notas e nos rótulos do Perfil;
  (d) "Meus pets" (mockup perfil-01) fica sempre na tela.
  Roda: node --test --experimental-strip-types src/lib/perfil/e1494-perfil.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { medidorPerfil, progressoPerfil } from "./perfil-publico.ts";
import { TITULO_ESPELHO, TITULO_ESPELHO_DONO } from "./espelho.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));

test("P-1 (a): a lista de faltas não repete linha, mesmo com o cadastro repetido", () => {
  const barra = progressoPerfil({ foto: false, bio: null, idiomas: [], cidade: null, profissao: null, motivo: null }, { anuncia: false }).itens;
  const repetido = { chave: "documento", rotulo: "Documento", feito: false };
  const m = medidorPerfil(barra, [repetido, repetido, repetido, { chave: "cidade", rotulo: "Cidade", feito: false }]);
  const chaves = m.itens.map((i) => i.chave);
  assert.deepEqual(chaves, [...new Set(chaves)]);
  assert.deepEqual(m.falta, [...new Set(m.falta)]);
  assert.equal(chaves.filter((c) => c === "documento").length, 1);
});

test("P-2 (b): a nota de 'Por que estou na cidade' sai inteira", () => {
  const s = ler("components/account/por-que-na-cidade.tsx");
  const nota = s.match(/<p className="([^"]*)">\s*Opcional\. Antes do aceite[^<]*<\/p>/);
  assert.ok(nota, "a nota existe");
  assert.doesNotMatch(nota[1], /truncate|line-clamp|text-ellipsis|whitespace-nowrap|overflow-hidden/);
});

test("P-3 (c): MU-8 — 'você', nunca 'te vê', no espelho e no rótulo lateral", () => {
  assert.equal(TITULO_ESPELHO, "É assim que o proprietário vê você quando pede para morar");
  assert.equal(TITULO_ESPELHO_DONO, "É assim que o morador vê você no seu anúncio");
  const tela = ler("components/account/perfil-tela.tsx");
  assert.match(tela, /aria-label=\{papelEspelho === "proprietario" \? "Como o morador vê você" : "Como o proprietário vê você"\}/);
  for (const p of ["components/account/perfil-tela.tsx", "lib/perfil/espelho.ts", "components/account/espelho-perfil.tsx", "components/account/espelho-papel.tsx"])
    assert.doesNotMatch(ler(p), /\bte vê\b/, p);
});

test("P-4 (d): 'Meus pets' fica sempre no Perfil (sem condição na frente)", () => {
  const tela = ler("components/account/perfil-tela.tsx");
  assert.match(tela, /^\s*<PetsFicha \/>\s*$/m);
  assert.doesNotMatch(tela, /(&&|\?)\s*\(?\s*<PetsFicha/);
});
