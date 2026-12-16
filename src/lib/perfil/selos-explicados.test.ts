/*
  E1499 — o selo explicado (melhoria do Perfil da consulta do Airbnb, item 2; frases fechadas do coordenador, 15/12).
  Cada selo, ao toque, abre UMA frase curta e datada com o alcance exato do que foi conferido: o nome do selo, o que foi
  mesmo conferido e quando, nunca mais que isso. Trava: selo sem a fonte que o prova (a data) não aparece.
  Roda: node --test src/lib/perfil/selos-explicados.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import {
  ROTULO_DOCUMENTO_IMOVEL,
  ROTULO_DOCUMENTOS_APROVADOS,
  fraseDocumentoImovel,
  fraseDocumentosAprovados,
  fraseLinkedin,
  fraseTelefone,
  selosExplicados,
  tipoDoDocumentoNaFrase,
  tipoDaConferencia,
} from "./selos-explicados.ts";
import { selosReais } from "./perfil-publico.ts";
import { SELO_LINKEDIN } from "../linkedin/textos.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

test("E1499: as quatro frases fechadas, palavra por palavra", () => {
  assert.equal(fraseTelefone("dezembro de 2026"), "Telefone verificado. Confirmamos por código SMS que este número é seu, em dezembro de 2026.");
  assert.equal(fraseDocumentoImovel("a matrícula", "março de 2026"), "Documento do imóvel conferido. A Viva conferiu a matrícula deste imóvel em março de 2026.");
  assert.equal(fraseDocumentoImovel("o IPTU", "março de 2026"), "Documento do imóvel conferido. A Viva conferiu o IPTU deste imóvel em março de 2026.");
  assert.equal(
    fraseLinkedin("maio de 2026"),
    "LinkedIn conectado. Esta pessoa ligou a conta do LinkedIn ao perfil em maio de 2026. A Viva não confere o que está escrito no LinkedIn.",
  );
  assert.equal(fraseDocumentosAprovados("junho de 2026"), "Documentos aprovados. A Viva conferiu os documentos enviados em junho de 2026.");
});

test("E1499: cada frase começa pelo nome do selo, o mesmo texto dos outros sítios", () => {
  assert.ok(fraseTelefone("x").startsWith(`${selosReais({ telefoneVerificado: true })[0]}.`));
  assert.ok(fraseLinkedin("x").startsWith(`${SELO_LINKEDIN}.`));
  assert.ok(fraseDocumentoImovel("o IPTU", "x").startsWith(`${ROTULO_DOCUMENTO_IMOVEL}.`));
  assert.ok(fraseDocumentosAprovados("x").startsWith(`${ROTULO_DOCUMENTOS_APROVADOS}.`));
});

test("E1499: o {tipo} é o documento realmente conferido; nunca 'matrícula' quando foi outro; sem tipo, 'o documento'", () => {
  assert.equal(tipoDoDocumentoNaFrase("matricula"), "a matrícula");
  assert.equal(tipoDoDocumentoNaFrase("iptu"), "o IPTU");
  assert.equal(tipoDoDocumentoNaFrase("contrato_compra"), "o contrato de compra");
  assert.equal(tipoDoDocumentoNaFrase("escritura"), "a escritura");
  assert.equal(tipoDoDocumentoNaFrase("conta_consumo"), "a conta de consumo");
  assert.equal(tipoDoDocumentoNaFrase("contrato_administracao"), "o contrato de administração");
  for (const t of [null, undefined, "", "outro", "MATRICULA_X"]) assert.equal(tipoDoDocumentoNaFrase(t), "o documento", String(t));
  for (const t of ["iptu", "contrato_compra", "escritura", "conta_consumo", "contrato_administracao", null]) assert.doesNotMatch(tipoDoDocumentoNaFrase(t), /matr[íi]cula/i);
});

test("E1499: selosExplicados dá a frase datada a cada selo com fonte; trava: sem a data, o selo não aparece", () => {
  const selos = ["E-mail confirmado", "Telefone verificado", SELO_LINKEDIN];
  assert.deepEqual(selosExplicados(selos, { telefoneVerificadoEm: "2026-12-03T10:00:00Z", linkedinConectadoEm: "2026-05-20T10:00:00Z" }), [
    { rotulo: "E-mail confirmado", frase: null },
    { rotulo: "Telefone verificado", frase: "Telefone verificado. Confirmamos por código SMS que este número é seu, em dezembro de 2026." },
    { rotulo: SELO_LINKEDIN, frase: "LinkedIn conectado. Esta pessoa ligou a conta do LinkedIn ao perfil em maio de 2026. A Viva não confere o que está escrito no LinkedIn." },
  ]);
  // Sem a data que prova o selo, ele não aparece (nunca um selo sem a sua frase).
  assert.deepEqual(selosExplicados(selos, {}).map((s) => s.rotulo), ["E-mail confirmado"]);
  assert.deepEqual(selosExplicados(selos, { telefoneVerificadoEm: "lixo" }).map((s) => s.rotulo), ["E-mail confirmado"]);
});

test("E1499: o documento do imóvel entra só com o documento aprovado e a data; no fim da lista", () => {
  const doc = { tipo: "iptu", conferidoEm: "2026-03-02T10:00:00Z" };
  assert.deepEqual(selosExplicados(["E-mail confirmado"], { documentoImovel: doc }), [
    { rotulo: "E-mail confirmado", frase: null },
    { rotulo: ROTULO_DOCUMENTO_IMOVEL, frase: "Documento do imóvel conferido. A Viva conferiu o IPTU deste imóvel em março de 2026." },
  ]);
  assert.deepEqual(selosExplicados([], { documentoImovel: { tipo: "matricula", conferidoEm: null } }), []);
  assert.deepEqual(selosExplicados([], { documentoImovel: null }), []);
});

test("E1499: 'Identidade verificada' não é selo explicado; 'Documentos aprovados' não tem fonte e não aparece em lado nenhum", () => {
  assert.deepEqual(selosExplicados(["Identidade verificada"], {}), []);
  // Os documentos do morador (documentos_inquilino, 0093) só guardam o envio (enviado_em): a Viva não os revê.
  // A frase existe (fechada pelo coordenador), mas nenhum código fora deste módulo a usa nem produz o selo.
  const raiz = new URL("../../", import.meta.url).pathname;
  const usos: string[] = [];
  const andar = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (/\.(ts|tsx)$/.test(n) && !/\.test\.ts$/.test(n) && !p.endsWith("selos-explicados.ts")) {
        const s = fonteSemComentarios(readFileSync(p, "utf8"));
        if (/fraseDocumentosAprovados|ROTULO_DOCUMENTOS_APROVADOS|Documentos aprovados/.test(s)) usos.push(p);
      }
    }
  };
  andar(raiz);
  assert.deepEqual(usos, []);
  assert.deepEqual(selosExplicados([ROTULO_DOCUMENTOS_APROVADOS], {}), []);
});

test("E1499: o tipo sai da trilha da conferência (conferencia.tipo na matrícula; conferencia.lido.tipo no resto)", () => {
  assert.equal(tipoDaConferencia({ versao: 2, tipo: "matricula", estado: "aprovado" }), "matricula");
  assert.equal(tipoDaConferencia({ versao: 2, estado: "aprovado", lido: { tipo: "iptu", legivel: true } }), "iptu");
  for (const c of [null, undefined, "x", 3, {}, { lido: null }, { lido: { tipo: 7 } }, { tipo: "" }]) assert.equal(tipoDaConferencia(c), null, JSON.stringify(c));
});
