/*
  E1328 (Cadastro v2, etapa D, Passo 2 — sexta volta da Pista 3): a lista "Para publicar, falta:" do Passo 2 diz as fotos
  no formato decidido pelo coordenador, "Mais N fotos (mínimo de 8)" — o mesmo do "Mais 60 caracteres na descrição
  (mínimo de 60)" das capturas —, e não "Pelo menos 8 fotos (tem N)". A trava prende o formato no sentido decidido: a
  função pura, a página a usá-la na lista do passo, e o rótulo da prontidão (editor, FAQ, cartões) intocado.
  Roda: node --test src/lib/anuncio/e1328-fotos-mais-n.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fatosDaLinha, prontidaoAnuncio, MIN_FOTOS, OBRIGATORIOS_ROTULOS, type FatosAnuncio, type LinhaAnuncio } from "./prontidao.ts";
import { faltamNoPassoDoCadastro, pendenciasParaPublicar, textoFotosQueFaltam } from "./pendencias-para-publicar.ts";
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

test("o formato decidido: 'Mais N fotos (mínimo de 8)', no singular com 1", () => {
  assert.equal(MIN_FOTOS, 8);
  assert.equal(textoFotosQueFaltam(0), "Mais 8 fotos (mínimo de 8)");
  assert.equal(textoFotosQueFaltam(3), "Mais 5 fotos (mínimo de 8)");
  assert.equal(textoFotosQueFaltam(7), "Mais 1 foto (mínimo de 8)");
  assert.equal(textoFotosQueFaltam(8), null);
  assert.equal(textoFotosQueFaltam(12), null);
});

test("a lista do Passo 2 diz as fotos no formato decidido; os outros itens e os outros passos ficam como estão", () => {
  const pend = pendenciasParaPublicar(prontidaoAnuncio({ ...completo(), fotos: 3, descricao: "curta" }));
  const passo2 = faltamNoPassoDoCadastro(pend, 2);
  assert.ok(passo2.includes("Mais 5 fotos (mínimo de 8)"), JSON.stringify(passo2));
  assert.ok(!passo2.some((t) => /Pelo menos 8 fotos|\(tem \d+\)/.test(t)), JSON.stringify(passo2));
  assert.equal(passo2.length, pend.etapas[1].faltam.length);
  for (let n = 1; n <= 10; n++) if (n !== 2) assert.deepEqual(faltamNoPassoDoCadastro(pend, n), pend.etapas[n - 1].faltam);
  assert.deepEqual(faltamNoPassoDoCadastro(pendenciasParaPublicar(prontidaoAnuncio({ ...completo(), fotos: 8 })), 2).filter((t) => /foto/i.test(t)), []);
});

test("o assistente usa-a na lista do passo; o rótulo da prontidão (editor, FAQ, cartões) não muda", () => {
  const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx", import.meta.url), "utf8"));
  assert.match(pagina, /const faltaAqui = faltamNoPassoDoCadastro\(pendencias, pos \+ 1\);/);
  assert.ok(OBRIGATORIOS_ROTULOS.includes(`Pelo menos ${MIN_FOTOS} fotos` as never));
});
