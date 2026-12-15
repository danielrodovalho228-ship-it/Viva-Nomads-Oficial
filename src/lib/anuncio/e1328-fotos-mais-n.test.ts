/*
  E1328 (Cadastro v2, etapa D, Passo 2 — sexta volta da Pista 3): a lista "Para publicar, falta:" do Passo 2 diz as fotos
  com a frase exata das capturas aprovadas do protótipo, "Mais N fotos (mínimo 8)" (sem o "de"; decisão do Gerente:
  mandam as capturas), e não "Pelo menos 8 fotos (tem N)". A partir do Passo 10 (decisão de 06/12) a frase vem
  da própria pendência (fraseFotos / fraseDaPendencia), a mesma no cartão, nas etapas e na Revisão; a trava prende-a.
  Roda: node --test src/lib/anuncio/e1328-fotos-mais-n.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fatosDaLinha, fraseFotos, prontidaoAnuncio, MIN_FOTOS, type FatosAnuncio, type LinhaAnuncio } from "./prontidao.ts";
import { pendenciasParaPublicar } from "./pendencias-para-publicar.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

/** O anúncio completo de prontidao.test.ts (ddf86c66). */
const TESTE_DDF86C66: LinhaAnuncio = {
  title: "TESTE (não alugar) – Apto 2 quartos no Santa Mônica",
  address: "Saraiva",
  city: "Uberlândia",
  bathrooms: 1,
  area_m2: 65,
  min_period_days: 30,
  monthly_price: 2900,
  garantias_aceitas: ["caucao_avista"],
  ownership_type: "own",
  sublease_authorized: true,
  description: "x".repeat(219),
  ready_to_live_badge: false,
  video_url: null,
};

const completo = (): FatosAnuncio => fatosDaLinha(TESTE_DDF86C66, 8, "approved");

test("o formato decidido: 'Mais N fotos (mínimo 8)', no singular com 1", () => {
  assert.equal(MIN_FOTOS, 8);
  assert.equal(fraseFotos(0), "Mais 8 fotos (mínimo 8)");
  assert.equal(fraseFotos(3), "Mais 5 fotos (mínimo 8)");
  assert.equal(fraseFotos(7), "Mais 1 foto (mínimo 8)");
});

test("a lista do Passo 2 diz as fotos no formato decidido, e nada no formato antigo", () => {
  // Asserção alterada (E1436 fatia 1, 11/12): as fotos são o Passo 3.
  const passo2 = pendenciasParaPublicar(prontidaoAnuncio({ ...completo(), fotos: 3 })).etapas[2].faltam;
  assert.deepEqual(passo2, ["Mais 5 fotos (mínimo 8)"]);
  const todas = pendenciasParaPublicar(prontidaoAnuncio({ ...completo(), fotos: 3, descricao: "curta" })).etapas.flatMap((e) => e.faltam);
  assert.ok(!todas.some((t) => /Pelo menos 8 fotos|\(tem \d+\)/.test(t)), JSON.stringify(todas));
  // Asserção alterada (E1436 fatia 1, 11/12): as fotos são o Passo 3.
  assert.deepEqual(pendenciasParaPublicar(prontidaoAnuncio({ ...completo(), fotos: 8 })).etapas[2].faltam, []);
});

test("o assistente mostra no Passo 2 os itens da etapa (a mesma conta da Revisão)", () => {
  const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8"));
  assert.match(pagina, /const faltaAqui = pendencias\.etapas\[pos\]\?\.faltam \?\? \[\];/);
});
