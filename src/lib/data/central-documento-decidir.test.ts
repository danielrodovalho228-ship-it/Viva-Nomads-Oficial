/*
  Central da equipe, fatia 1c: no código.
    1. moderarDocumento decide pela função decidir_documento do banco (que escreve no registo de acções na mesma
       transação); já não grava o documento direto. A recusa passa por validarRecusaDocumento.
    2. Os portões de publicar: o anúncio NOVO vai à revisão com o documento aprovado ou em análise
       (documentoPermiteEnviar); o já publicado (pausado → reativar) continua a exigir o aprovado.
    3. O assistente (anúncio novo) deixa enviar com o documento em análise; a prontidão do servidor e do editor marcam o
       rascunho com documentoEmAnaliseBasta.
    4. A tela de documentos da Central diz as duas frases do mockup; o editor do dono mostra a recusa com o motivo.
  Roda: node --test src/lib/data/central-documento-decidir.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));
const ACOES = ler("./actions.ts");
const DOCS = ler("./documentos-admin.ts");
const ASSISTENTE = ler("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const EDITOR = ler("../../app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");
const EDITOR_PAGE = ler("../../app/(dashboard)/dashboard/imoveis/[id]/editar/page.tsx");
const PRONT_SERV = ler("../anuncio/prontidao-servidor.ts");
const CHECKLIST = ler("../../app/(dashboard)/dashboard/imoveis/novo/checklist-publicar.tsx");
const ADMIN_DOCS = ler("../../app/(dashboard)/admin/documentos/admin-documentos-client.tsx");

function corpoDe(fonte: string, cabeca: string): string {
  const i = fonte.indexOf(cabeca);
  assert.ok(i >= 0, `achei ${cabeca}`);
  const fim = fonte.slice(i + cabeca.length).search(/\n(?:export )?(?:async )?function /);
  return fonte.slice(i, fim < 0 ? undefined : i + cabeca.length + fim);
}

test("moderarDocumento decide pela função do banco, com o registo; não grava o documento direto", () => {
  const corpo = corpoDe(DOCS, "export async function moderarDocumento(");
  assert.match(corpo, /\.rpc\("decidir_documento", \{\s*p_autor: user\.id,\s*p_qual: qualId,\s*p_aprovado: aprovado,\s*p_motivo: aprovado \? null : motivoLimpo,?\s*\}\)/);
  assert.doesNotMatch(corpo, /montarDecisaoDocumento/);
  assert.doesNotMatch(corpo, /\.update\(/);
  assert.match(corpo, /const recusaInvalida = aprovado \? null : validarRecusaDocumento\(motivoLimpo\);\s*if \(recusaInvalida\) return \{ ok: false, error: recusaInvalida \};/);
  // As travas de antes continuam: admin, observador, conflito de interesse e CPF/CNPJ.
  assert.match(corpo, /ehAdmin\(supabase, user\.id\)/);
  assert.match(corpo, /recusaObservador\(user\.id, \{ documentos: \[qualId\] \}\)/);
  assert.match(corpo, /erroConflitoInteresse\(/);
  assert.match(corpo, /motivoBloqueioAprovacao\(/);
  assert.match(corpo, /logModeracao\(/);
  assert.match(corpo, /avisarDecisoesDoImovel\(/);
});

test("portões: o anúncio novo vai à revisão com o documento em análise; o publicado exige o aprovado", () => {
  const criar = corpoDe(ACOES, "export async function createProperty(");
  assert.match(criar, /if \(!input\.asDraft && !documentoPermiteEnviar\(qualificacao\.status\)\) \{/);
  const editar = corpoDe(ACOES, "export async function updateProperty(");
  assert.match(editar, /if \(!documentoPermiteEnviar\(q\.status\)\) \{/);
  assert.match(editar, /docDoImovel = q\.status;/);
  const iAntes = editar.indexOf("const { data: antes, error: erroAntes }");
  const iTrava = editar.indexOf('if (docDoImovel !== null && docDoImovel !== "approved" && antes?.status !== "draft") {');
  assert.ok(iAntes >= 0 && iTrava > iAntes, "o já publicado volta a exigir o documento aprovado, depois de ler o estado");
});

test("assistente, prontidão do servidor e editor: o rascunho com o documento em análise pode enviar", () => {
  assert.match(ASSISTENTE, /if \(!asDraft && !editingId && !documentoPermiteEnviar\(docStatus\)\) \{/);
  assert.match(ASSISTENTE, /documentoEmAnaliseBasta: editingId \? undefined : true,/);
  assert.match(PRONT_SERV, /if \(p\.status === "draft"\) f\.documentoEmAnaliseBasta = true;/);
  assert.match(EDITOR, /documentoEmAnaliseBasta: property\.status === "draft" \? fatos\?\.documentoEmAnaliseBasta : undefined,/);
  // O item cumprido por estar em análise continua a dizer que está em análise (no editor e no checklist do assistente).
  assert.match(EDITOR, /const docEmAnalise = comp\.obrigatorios\.find\(\(i\) => i\.key === "documento" && i\.emAnalise\) \?\? null;/);
  assert.match(EDITOR, /data-testid="documento-em-analise"[^>]*>\s*Documento do imóvel: \{docEmAnalise\.detalhe\}\./);
  assert.match(CHECKLIST, /\{\(!c\.ok \|\| c\.emAnalise\) && c\.detalhe && /);
});

test("a tela de documentos diz as frases do mockup; o editor do dono mostra a recusa com o motivo", () => {
  assert.match(ADMIN_DOCS, /data-testid="documentos-central-envio"[^>]*>\s*\{TEXTO_DOCUMENTOS_ENVIO\}/);
  assert.match(ADMIN_DOCS, /data-testid="documentos-central-decisao"[^>]*>\s*\{TEXTO_DOCUMENTOS_DECISAO\}/);
  assert.match(EDITOR_PAGE, /documentoRecusado = motivoDaRecusaDoDocumento\(await getMyDocumentStatus\(id\)\);/);
  assert.match(EDITOR, /data-testid="documento-recusado"[^>]*>\s*\{fraseRecusaDocumento\(documentoRecusado\)\}/);
});
