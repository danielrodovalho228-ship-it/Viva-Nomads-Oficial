/*
  E1491 (Gerente, com a validação do coordenador, 14/12) — a regra pública anti-golpe, com o texto exacto, numa fonte
  só (REGRA_ANTIGOLPE em antigolpe.ts) e em dois sítios deste PR: uma pergunta própria na Central de Ajuda (tema
  Segurança e conta) e o aviso de segurança das Mensagens. O terceiro sítio, o rodapé dos e-mails, vai pelo modelo do
  E1416 (#4715), num commit de texto à parte.
  Roda: node --test --experimental-strip-types src/lib/seguranca/e1491-regra-antigolpe.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { REGRA_ANTIGOLPE } from "./antigolpe.ts";
import { FAQ } from "../atendimento/faq.ts";
import { TEMAS_AJUDA } from "../ajuda/temas.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));

test("RA-1 o texto exacto da regra", () => {
  assert.equal(
    REGRA_ANTIGOLPE,
    "A Viva nunca pede para instalar programas, nunca pede acesso ao seu computador ou celular e nunca pede senhas ou códigos. Se alguém pedir em nome da Viva, não aceite e fale com a Viva.",
  );
});

test("RA-2 a pergunta própria na Central de Ajuda, no tema Segurança e conta, logo depois do golpe", () => {
  const p = FAQ.find((f) => f.id === "nunca-pede-acesso");
  assert.ok(p, "a pergunta existe");
  assert.equal(p.resposta, REGRA_ANTIGOLPE, "a resposta é a regra, sem mais nada");
  assert.match(p.pergunta, /instalar|acesso|senha|código/i);
  const seg = TEMAS_AJUDA.find((t) => t.id === "seguranca")!;
  const i = seg.perguntas.indexOf("nunca-pede-acesso");
  assert.equal(i, seg.perguntas.indexOf("golpe") + 1);
  assert.match(ler("src/lib/atendimento/faq.ts"), /resposta: REGRA_ANTIGOLPE,/, "a resposta vem da fonte única");
});

test("RA-3 o aviso de segurança das Mensagens leva a regra (e só ele)", () => {
  const c = ler("src/components/seguranca/aviso-antigolpe.tsx");
  assert.match(c, /\{comRegra && <span className="mt-1 block" data-testid="regra-antigolpe">\{REGRA_ANTIGOLPE\}<\/span>\}/);
  const m = ler("src/app/(dashboard)/dashboard/mensagens/messages-client.tsx");
  assert.match(m, /<AvisoAntigolpe className="mb-3" comRegra \/>/);
  for (const outro of ["src/app/(public)/imoveis/[id]/property-detail.tsx", "src/app/(public)/pedidos/novo/page.tsx"]) {
    assert.doesNotMatch(ler(outro), /comRegra/, `${outro}: fora desta ordem`);
  }
});
