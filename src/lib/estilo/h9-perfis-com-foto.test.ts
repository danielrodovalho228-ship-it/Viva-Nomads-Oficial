/*
  H9 (auditoria Hallmark das páginas públicas, 05/12; classificado pelo Gerente): os cartões de perfil de "Para quem é", na
  página inicial, tinham um ícone sozinho num quadrado ao lado do título. Regra do Daniel (16/10): cartão de categoria
  ganha a foto profissional do tema, nunca um ícone sozinho. A foto de cada perfil já existe; o quadrado do ícone sai.
  Roda: node --test src/lib/estilo/h9-perfis-com-foto.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(public)/page.tsx", import.meta.url), "utf8"));
const i = pagina.indexOf("{PERSONAS.map(");
const bloco = pagina.slice(i, pagina.indexOf("</section>", i));

test("cada cartão de perfil leva a foto profissional do perfil (BrandImage com PERSONA_PHOTOS)", () => {
  assert.ok(i > 0, "falta a lista de perfis");
  assert.match(bloco, /<BrandImage\s+src=\{PERSONA_PHOTOS\[p\.id\]\}/);
  for (const id of ["executivos", "saude", "familias", "nomades"]) assert.match(pagina, new RegExp(`${id}: PHOTOS\\.personas\\.${id},`), id);
});

test("nenhum ícone nos cartões de perfil: nem o quadrado do ícone, nem o mapa de ícones", () => {
  assert.doesNotMatch(bloco, /<Icon\b|PERSONA_ICONS|place-items-center rounded-lg bg-surface-2/);
  assert.doesNotMatch(pagina, /PERSONA_ICONS/);
  // Nenhum ícone do lucide dentro do bloco dos perfis.
  assert.doesNotMatch(bloco, /<(Briefcase|Stethoscope|Users|Laptop)\b/);
});
