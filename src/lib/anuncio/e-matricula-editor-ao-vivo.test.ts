/*
  Defeito 1 da prova ao vivo do Gerente (15/12, 06:08–06:25 CST, porta de QA): no editor de três imóveis (um ativo, dois
  rascunhos), a palavra "matrícula" não aparecia em nenhuma secção, e o "Falta para publicar" não tinha porta nem link.
  Causa (diagnóstico publicado no PR): o #4793 só passava a matrícula ao editor com a chave MATRICULA_OBRIGATORIA
  ligada; ao vivo ela está desligada (espera o parecer da Dra. Beatriz). E o contrato da chave (E633, flags.ts) diz o
  contrário: desligada, a matrícula é OPCIONAL e "o item aparece só como melhoria", como o servidor já a conta
  (fatosDosImoveis). Além disso, o editor não tem onde enviar a matrícula, e nenhum item dela levava a um link: o envio
  vive no assistente (etapa Documentos).
  Roda: node --test --experimental-strip-types src/lib/anuncio/e-matricula-editor-ao-vivo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import type { FatosAnuncio } from "./prontidao.ts";
import { hrefParaMelhorar } from "./prontidao.ts";
import { pendenciasParaPublicar } from "./pendencias-para-publicar.ts";
import { portasDoServidor } from "./portas-do-servidor.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const EDITOR = "src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx";

const base: FatosAnuncio = {
  enderecoOk: true,
  detalhesOk: true,
  periodoOk: true,
  fotos: 12,
  titulo: "Apartamento claro perto do metrô",
  preco: 4100,
  garantiaOk: true,
  sublocacaoOk: true,
  privacidadeOk: true,
  documento: "approved",
  descricao: "Apartamento mobiliado, claro, com varanda e internet rápida, a dois minutos do metrô e do mercado do bairro.",
  selo: false,
  video: false,
};

test("AV-1: chave desligada (como ao vivo): o rascunho mostra a matrícula como melhoria, sem barrar", () => {
  // O que o servidor manda para um rascunho com a chave desligada (prontidao-servidor.ts).
  const portas = portasDoServidor({ ...base, matriculaObrigatoria: false, matriculaEnviada: false });
  assert.deepEqual(portas, { matriculaObrigatoria: false, matriculaEnviada: false });
  const p = pendenciasParaPublicar({ fatos: { ...base, ...portas } });
  const item = p.prontidao.opcionais.find((o) => o.key === "matricula_atualizada");
  assert.ok(item, "o item opcional da matrícula aparece no editor");
  assert.equal(item.ok, false);
  assert.equal(p.podePublicar, true, "opcional: não barra o Publicar");
  // Enviada: o item fica feito.
  const enviada = pendenciasParaPublicar({ fatos: { ...base, ...portasDoServidor({ ...base, matriculaObrigatoria: false, matriculaEnviada: true }) } });
  assert.equal(enviada.prontidao.opcionais.find((o) => o.key === "matricula_atualizada")?.ok, true);
});

test("AV-2: o anúncio ativo continua sem o item (o servidor não manda a matrícula para o publicado)", () => {
  assert.deepEqual(portasDoServidor({ ...base, matriculaObrigatoria: false }), {});
  const p = pendenciasParaPublicar({ fatos: { ...base, ...portasDoServidor({ ...base, matriculaObrigatoria: false }) } });
  assert.ok(!p.prontidao.opcionais.some((o) => o.key === "matricula_atualizada"));
});

test("AV-3: o item da matrícula tem porta — a etapa Documentos do assistente, naquele anúncio", () => {
  assert.equal(hrefParaMelhorar("matricula_atualizada", "abc-123", false), "/dashboard/imoveis/novo?draft=abc-123&etapa=documentos");
  assert.equal(hrefParaMelhorar("matricula_atualizada", "abc-123", true), "/dashboard/imoveis/novo?draft=abc-123&etapa=documentos");
  // O resto continua como estava.
  assert.equal(hrefParaMelhorar("titulo", "abc-123", false), null);
});

test("AV-4: no editor, a matrícula obrigatória em falta também tem o link (o 'Falta para publicar' deixa de ser só texto)", () => {
  const src = fonteSemComentarios(readFileSync(join(RAIZ, EDITOR), "utf8"));
  assert.match(src, /data-testid="falta-matricula"/);
  assert.match(src, /hrefParaMelhorar\("matricula_atualizada", property\.id, false\)/);
  // O link só aparece com o item obrigatório em falta.
  assert.match(src, /obrigatorios\.some\(\(o\) => o\.key === "matricula_atualizada" && !o\.ok\)/);
});

/*
  Pista 3, mordida do #4801 (@d1217e305c, 15/12/2026). O mutante A7 tirava o `!publicado &&` do link "Enviar a
  matrícula" e nenhum teste caía. Logo depois de publicar no editor (publicadoAgora), os fatos do servidor ainda são os
  do rascunho: com a matrícula enviada noutra aba, o anúncio já publicado mostraria "Enviar a matrícula". A guarda fica
  presa ao mesmo bloco, como a do "Falta para publicar".
*/
test("AV-5 (Pista 3): o link da matrícula em falta só aparece no anúncio ainda não publicado", () => {
  const src = fonteSemComentarios(readFileSync(join(RAIZ, EDITOR), "utf8"));
  assert.match(src, /\{!publicado && comp\.obrigatorios\.some\(\(o\) => o\.key === "matricula_atualizada" && !o\.ok\) && \(\s*<a [^>]*data-testid="falta-matricula"/);
});
