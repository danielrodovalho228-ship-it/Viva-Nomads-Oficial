/*
  A24 (decisão do coordenador, 16/12): na Ajuda, os 5 anos não são "o prazo exigido por lei". São o prazo provisório
  da Viva (V6), ainda na pauta da Dra. Beatriz. A frase diz "durante o prazo legal" e, à parte, quanto guardamos hoje,
  com o número da constante (PRAZOS.anosDepoisDoContrato): quando a resposta chegar, muda a constante, não a frase.
  Roda: node --test --experimental-strip-types src/lib/ajuda/a24-prazo-provisorio-faq.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { FAQ, respostaPara } from "../atendimento/faq.ts";
import { PRAZOS } from "../conta/apagar-conta.ts";

const artigo = FAQ.find((p) => p.id === "excluir-conta");

test("A24-FAQ-1: a Ajuda não chama \"exigido por lei\" ao prazo provisório; diz o prazo legal e, à parte, quanto guardamos hoje", () => {
  assert.ok(artigo, "o artigo de apagar a conta existe");
  const r = respostaPara(artigo!, "visitante");
  assert.doesNotMatch(r, /prazo exigido por lei/);
  assert.match(
    r,
    new RegExp(`fica guardado, só com acesso da equipe, durante o prazo legal\\. Hoje, guardamos esses dados por ${PRAZOS.anosDepoisDoContrato} anos depois do fim de cada contrato\\.`)
  );
});

test("A24-FAQ-2: o número dos anos vem da constante, nunca escrito à mão", () => {
  const f = fonteSemComentarios(readFileSync("src/lib/atendimento/faq.ts", "utf8"));
  assert.match(f, /Hoje, guardamos esses dados por \$\{PRAZOS\.anosDepoisDoContrato\} anos depois do fim de cada contrato\./);
  assert.doesNotMatch(f, /guardamos esses dados por \d+ anos/);
});

/*
  A24 (linha da Code 2, 16/12): os backups do Supabase de produção guardam os dados por 90 dias. A frase da Ajuda diz o
  número real, vindo da constante DIAS_DOS_BACKUPS; se o prazo dos backups mudar, muda a constante, não a frase.
*/
test("A24-FAQ-3: as cópias em backups são apagadas no prazo real dos backups de produção (90 dias, da constante)", async () => {
  const { DIAS_DOS_BACKUPS } = await import("../conta/apagar-conta.ts");
  assert.equal(DIAS_DOS_BACKUPS, 90);
  const r = respostaPara(artigo!, "visitante");
  assert.match(r, /cópias em backups de segurança são apagadas em até 90 dias\./);
  assert.doesNotMatch(r, /em até 30 dias/);
  const f = fonteSemComentarios(readFileSync("src/lib/atendimento/faq.ts", "utf8"));
  assert.match(f, /apagadas em até \$\{DIAS_DOS_BACKUPS\} dias\./);
  assert.doesNotMatch(f, /apagadas em até \d+ dias/);
});
