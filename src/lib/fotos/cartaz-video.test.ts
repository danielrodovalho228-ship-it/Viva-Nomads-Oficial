/*
  H25, delta da mordida da Pista 3 (05/12): a trava lia o texto do atributo poster sem provar o VALOR — uma função da capa
  que devolvesse sempre vazio passava (V3). Agora a função do cartaz é exportada e testada com o otimizador verdadeiro do
  next/image; e no erro (o otimizador recusa a foto, ou devolve vazio) ela devolve a capa crua, nunca vazio (V8).
  Roda: node --test src/lib/fotos/cartaz-video.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import * as imagemDoNext from "next/image.js";
import { cartazDoVideo, type GerarPropsImagem } from "./cartaz-video.ts";

const getImageProps = ((imagemDoNext as unknown as { getImageProps?: GerarPropsImagem }).getImageProps ??
  (imagemDoNext as unknown as { default: { getImageProps: GerarPropsImagem } }).default.getImageProps) as GerarPropsImagem;
const CAPA = "/images/imoveis/ube/ube-001-sala.webp";

test("com capa: o cartaz é a capa no endereço otimizado do next/image (1080 px), provado pelo valor", () => {
  assert.equal(cartazDoVideo(CAPA, getImageProps), "/_next/image?url=%2Fimages%2Fimoveis%2Fube%2Fube-001-sala.webp&w=1080&q=75");
});

test("no erro do otimizador, o cartaz é a capa crua (nunca vazio)", () => {
  const recusa: GerarPropsImagem = () => {
    throw new Error("hostname não configurado");
  };
  assert.equal(cartazDoVideo(CAPA, recusa), CAPA);
  // O otimizador que devolve vazio conta como erro: fica a capa crua.
  assert.equal(cartazDoVideo(CAPA, () => ({ props: { src: "" } })), CAPA);
  assert.equal(cartazDoVideo(CAPA, () => ({ props: {} })), CAPA);
});

test("sem capa, não há cartaz", () => {
  assert.equal(cartazDoVideo(undefined, getImageProps), undefined);
  assert.equal(cartazDoVideo("", getImageProps), undefined);
});
