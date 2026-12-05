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

// Mordida da Pista 3 (05/12): fugiam um ícone fora dos quatro antigos num quadrado de canto diferente e um ícone solto,
// sem quadrado. A regra passa a ser a do Daniel, inteira: a foto é a ÚNICA imagem do cartão de perfil. Dentro do bloco
// dos perfis, o único componente (nome com maiúscula) é o BrandImage, uma vez só; nenhum ícone de nenhuma biblioteca,
// nenhum svg/img/picture, nenhuma referência a ícone (p.icon, Icon), nenhum emoji.
test("qualquer ícone fica proibido nos cartões de perfil: a foto é a única imagem do cartão", () => {
  assert.ok(i > 0, "falta a lista de perfis");
  const componentes = [...bloco.matchAll(/<([A-Z][\w.]*|[a-z]\w*\.[\w.]+)\b/g)].map((m) => m[1]);
  assert.deepEqual(componentes, ["BrandImage"], `componentes no cartão de perfil: ${componentes.join(", ")}`);
  assert.doesNotMatch(bloco, /<(svg|img|picture|use|path|i)\b/);
  assert.doesNotMatch(bloco, /icon/i);
  assert.doesNotMatch(bloco, /\p{Extended_Pictographic}/u);
});
