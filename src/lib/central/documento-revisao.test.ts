/*
  Central da equipe, fatia 1c (mockup central-equipe-sequencia-completa, tela 3 "Documentos"): o documento por rever.
    1. O anúncio NOVO pode ir à revisão com o documento "em análise": fica "Enviado para revisão", fora da busca, e a
       Central só o põe no ar com o documento aprovado. Sem documento (ou recusado) não se envia. O que já foi publicado
       (pausado → reativar) continua a exigir o documento aprovado.
    2. A prontidão diz isto: o item do documento conta como cumprido para o rascunho com o documento em análise, sem
       a faixa "Documento aprovado" (que só aparece com o documento aprovado de facto).
    3. Recusar exige o motivo (o registo de acções guarda-o: 3 a 500 letras).
    4. Os textos da tela, os do mockup.
  Roda: node --test src/lib/central/documento-revisao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  documentoPermiteEnviar,
  TEXTO_DOCUMENTOS_ENVIO,
  TEXTO_DOCUMENTOS_DECISAO,
  validarRecusaDocumento,
} from "./documento-revisao.ts";
import { prontidaoAnuncio, faixaDocumentoAprovado, type FatosAnuncio } from "../anuncio/prontidao.ts";

const FATOS: FatosAnuncio = {
  enderecoOk: true,
  detalhesOk: true,
  periodoOk: true,
  fotos: 8,
  titulo: "Casa 3 quartos, Tibery",
  preco: 3000,
  garantiaOk: true,
  sublocacaoOk: true,
  privacidadeOk: true,
  documento: "approved",
  descricao: "x".repeat(200),
  melhorar: [],
  pct: 0,
} as FatosAnuncio;

const doc = (f: Partial<FatosAnuncio>) => prontidaoAnuncio({ ...FATOS, ...f }).obrigatorios.find((i) => i.key === "documento")!;

test("enviar à revisão: o documento aprovado ou em análise basta; sem documento ou recusado, não", () => {
  assert.equal(documentoPermiteEnviar("approved"), true);
  assert.equal(documentoPermiteEnviar("pending"), true);
  assert.equal(documentoPermiteEnviar("none"), false);
  assert.equal(documentoPermiteEnviar("rejected"), false);
});

test("prontidão: em análise conta como cumprido só para o rascunho que vai à revisão (a marca documentoEmAnaliseBasta)", () => {
  assert.equal(doc({ documento: "pending" }).ok, false, "sem a marca (o publicado): o documento em análise não basta");
  const emAnalise = doc({ documento: "pending", documentoEmAnaliseBasta: true });
  assert.equal(emAnalise.ok, true);
  assert.equal(emAnalise.emAnalise, true);
  assert.match(emAnalise.detalhe ?? "", /em análise/);
  assert.match(emAnalise.detalhe ?? "", /pode enviar/);
  assert.equal(doc({ documento: "none", documentoEmAnaliseBasta: true }).ok, false);
  assert.equal(doc({ documento: "rejected", documentoEmAnaliseBasta: true }).ok, false);
  const aprovado = doc({ documento: "approved", documentoEmAnaliseBasta: true });
  assert.equal(aprovado.ok, true);
  assert.notEqual(aprovado.emAnalise, true);
  assert.equal(prontidaoAnuncio({ ...FATOS, documento: "pending", documentoEmAnaliseBasta: true }).podePublicar, true);
});

test("a faixa \"Documento aprovado\" não aparece com o documento ainda em análise", () => {
  const emAnalise = prontidaoAnuncio({ ...FATOS, documento: "pending", documentoEmAnaliseBasta: true });
  assert.equal(faixaDocumentoAprovado(emAnalise, "draft"), null);
  const aprovado = prontidaoAnuncio({ ...FATOS, documento: "approved", documentoEmAnaliseBasta: true });
  assert.ok(faixaDocumentoAprovado(aprovado, "draft"));
});

test("recusar exige o motivo, de 3 a 500 letras", () => {
  assert.equal(validarRecusaDocumento(""), "Informe o motivo da recusa.");
  assert.equal(validarRecusaDocumento("   "), "Informe o motivo da recusa.");
  assert.equal(validarRecusaDocumento("ok"), "O motivo precisa de pelo menos 3 letras.");
  assert.equal(validarRecusaDocumento("x".repeat(501)), "O motivo cabe em 500 caracteres.");
  assert.equal(validarRecusaDocumento("A matrícula está ilegível."), null);
});

test("os textos da tela são os do mockup", () => {
  assert.equal(
    TEXTO_DOCUMENTOS_ENVIO,
    "Enquanto o documento está “em análise”, o anúncio fica “Enviado para revisão” e não entra na busca. Sem documento, não se envia a proposta."
  );
  assert.equal(
    TEXTO_DOCUMENTOS_DECISAO,
    "Aprovar liberta o anúncio para a revisão final. Recusar diz ao dono o que corrigir, na tela do anúncio dele."
  );
});

test("o dono lê a recusa do documento na tela do anúncio dele (o motivo da equipe)", async () => {
  const { motivoDaRecusaDoDocumento, fraseRecusaDocumento } = await import("./documento-revisao.ts");
  assert.equal(motivoDaRecusaDoDocumento({ status: "rejected", reason: "Matrícula ilegível", novo: null, motivoNovo: null }), "Matrícula ilegível");
  assert.equal(motivoDaRecusaDoDocumento({ status: "approved", reason: null, novo: "rejected", motivoNovo: "Foto cortada" }), "Foto cortada");
  assert.equal(motivoDaRecusaDoDocumento({ status: "rejected", reason: null, novo: null, motivoNovo: null }), "");
  assert.equal(motivoDaRecusaDoDocumento({ status: "pending", reason: null, novo: null, motivoNovo: null }), null);
  assert.equal(motivoDaRecusaDoDocumento({ status: "approved", reason: null, novo: "pending", motivoNovo: null }), null);
  assert.equal(fraseRecusaDocumento("Matrícula ilegível"), "A Viva recusou o documento: Matrícula ilegível. Envie outro documento para o anúncio seguir para a revisão.");
  assert.equal(fraseRecusaDocumento(""), "A Viva recusou o documento. Envie outro documento para o anúncio seguir para a revisão.");
});
