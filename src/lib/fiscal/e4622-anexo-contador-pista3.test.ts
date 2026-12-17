/*
  Pista 3 — mordida do #4622 (E1460 fatia 3: recibo do proprietário CNPJ e anexo do contador). Os mutantes que os testes
  N1–N7 deixavam vivos:
   P3-A1 trocar o anexo (upsert) e abrir como download;
   P3-A2 quais recibos têm anexo: a procura é pelo id, com limite 1 (sem a procura, o recibo certo some da tela);
   P3-A3 a regra pura: SVG (e outros tipos) recusados; o texto diz que o recibo vale sem o anexo;
   P3-N1 a pergunta da nota: resposta que não é Sim/Não é recusada; conta sem tipo é recusada; o selo só com "Sim" do PJ;
   P3-T1 a tela: o campo só no recibo de aluguel não anulado, o link só com anexo, PJ lido do perfil, Trocar/Anexar,
         o arquivo obrigatório e o id do recibo no formulário;
   P3-T2 a rota: 401 sem sessão, 404 sem ligação, o id da URL;
   P3-T3 a ação: sem sessão nada, arquivo que não é File nada, o id do recibo do formulário e a tela revalidada.
  Roda: node --test src/lib/fiscal/e4622-anexo-contador-pista3.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

register("./e1460-f3-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const { anexarDocumentoDoContador, linkDoAnexoContador, recibosComAnexoContador } = await import("./anexo-contador-servidor.ts");
const { validarAnexoContador, AJUDA_ANEXO_CONTADOR } = await import("./anexo-contador.ts");
const { emiteNotaLocacaoParaGravar, donoEmiteNota } = await import("./nota-locacao.ts");

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(rel, import.meta.url), "utf8"));
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const DOC = "b0b0b0b0-0000-4000-8000-000000000001";
const DOC2 = "b0b0b0b0-0000-4000-8000-000000000002";

/** Armazenamento como o do Supabase: sem upsert, o caminho que já existe é recusado; list respeita search e limit. */
function armazenamento() {
  const objetos = new Map<string, string>();
  const opcoesAssinadas: unknown[] = [];
  const storage = {
    from: (bucket: string) => ({
      upload: async (caminho: string, _b: Uint8Array, o: { contentType: string; upsert?: boolean }) => {
        const k = `${bucket}/${caminho}`;
        if (objetos.has(k) && !o.upsert) return { data: null, error: { message: "The resource already exists" } };
        objetos.set(k, o.contentType);
        return { data: { path: caminho }, error: null };
      },
      list: async (pasta: string, o: { search?: string; limit?: number } = {}) => {
        const nomes = [...objetos.keys()].filter((k) => k.startsWith(`${bucket}/${pasta}/`)).map((k) => k.slice(`${bucket}/${pasta}/`.length)).sort();
        const achados = nomes.filter((n) => !o.search || n.includes(o.search)).slice(0, o.limit ?? 100);
        return { data: achados.map((name) => ({ name })), error: null };
      },
      createSignedUrl: async (caminho: string, segundos: number, o?: unknown) => {
        if (!objetos.has(`${bucket}/${caminho}`)) return { data: null, error: { message: "não existe" } };
        opcoesAssinadas.push(o);
        return { data: { signedUrl: `https://armazenamento.invalid/${caminho}?t=${segundos}` }, error: null };
      },
    }),
  };
  return { objetos, opcoesAssinadas, admin: { storage } as never };
}

function sessaoDoDono() {
  return criarBanco({
    documentos_fiscais: [
      { id: DOC, tipo: "recibo_aluguel", owner_id: DONO, tenant_id: MORADOR, anulado_em: null },
      { id: DOC2, tipo: "recibo_aluguel", owner_id: DONO, tenant_id: MORADOR, anulado_em: null },
    ],
    profiles: [{ id: DONO, person_type: "pj" }],
  }).admin as never;
}
// #4622: os arquivos de teste começam pelos bytes do seu tipo (o anexo confere os primeiros bytes).
const comInicio = (inicio: number[]) => {
  const b = new Uint8Array(1000);
  b.set(inicio);
  return b;
};
const pdf = { tipo: "application/pdf", tamanho: 1000, bytes: comInicio([0x25, 0x50, 0x44, 0x46]) };
const png = { tipo: "image/png", tamanho: 1000, bytes: comInicio([0x89, 0x50, 0x4e, 0x47]) };

test("P3-A1 trocar o anexo grava por cima (upsert) e a ligação abre como download", async () => {
  const a = armazenamento();
  const c = { sessao: sessaoDoDono(), admin: a.admin, userId: DONO };
  assert.deepEqual(await anexarDocumentoDoContador(c, DOC, pdf), { ok: true });
  assert.deepEqual(await anexarDocumentoDoContador(c, DOC, png), { ok: true }, "Trocar: o segundo envio substitui o primeiro");
  assert.equal(a.objetos.get(`documentos/contador/${DOC}`), "image/png");
  assert.match(String(await linkDoAnexoContador(c, DOC)), /contador\//);
  assert.deepEqual(a.opcoesAssinadas, [{ download: true }], "abre como download, não inline no domínio do armazenamento");
});

test("P3-A2 quais recibos têm anexo: a procura é pelo id de cada recibo (com limite 1 o primeiro da pasta não serve)", async () => {
  const a = armazenamento();
  const c = { sessao: sessaoDoDono(), admin: a.admin, userId: DONO };
  await anexarDocumentoDoContador(c, DOC, pdf);
  await anexarDocumentoDoContador(c, DOC2, pdf);
  const so2 = armazenamento();
  await anexarDocumentoDoContador({ ...c, admin: so2.admin }, DOC2, pdf);
  assert.deepEqual([...(await recibosComAnexoContador(a.admin, [DOC, DOC2]))].sort(), [DOC, DOC2]);
  assert.deepEqual([...(await recibosComAnexoContador(so2.admin, [DOC, DOC2]))], [DOC2], "só o recibo que tem anexo");
  assert.deepEqual([...(await recibosComAnexoContador(armazenamento().admin, [DOC]))], [], "sem anexo nenhum");
});

test("P3-A3 a regra pura: só PDF, JPG e PNG (SVG e HTML recusados); o texto diz que o recibo vale sem o anexo", () => {
  for (const tipo of ["image/svg+xml", "text/html", "image/gif", "application/octet-stream", ""]) assert.equal(validarAnexoContador({ tipo, tamanho: 1000, bytes: pdf.bytes }).ok, false, tipo); // ASSERÇÃO ALTERADA (#4622): leva bytes; recusado mesmo com conteúdo PDF
  assert.match(AJUDA_ANEXO_CONTADOR, /^Opcional/);
  assert.match(AJUDA_ANEXO_CONTADOR, /O recibo vale sem ele\./);
});

test("P3-N1 a pergunta da nota: só Sim/Não ou nada; conta sem tipo recusada; o selo só com o Sim do PJ", () => {
  for (const r of ["sim", "true", 1, 0, {}]) assert.equal(emiteNotaLocacaoParaGravar("pj", r).ok, false, String(r));
  for (const t of [null, undefined, "", "outro"]) {
    assert.equal(emiteNotaLocacaoParaGravar(t, null).ok, false, `tipo ${String(t)}`);
    assert.equal(emiteNotaLocacaoParaGravar(t, true).ok, false, `tipo ${String(t)}`);
  }
  assert.equal(donoEmiteNota({ tipoPessoa: "pj", emiteNota: true }), true);
  assert.equal(donoEmiteNota({ tipoPessoa: "pj", emiteNota: null }), false, "sem resposta não ganha o selo");
  assert.equal(donoEmiteNota({ tipoPessoa: "pj", emiteNota: undefined }), false);
  assert.equal(donoEmiteNota({ tipoPessoa: "pj", emiteNota: false }), false);
});

test("P3-T1 a tela: o campo só no recibo de aluguel não anulado; o link só com anexo; PJ lido do perfil", () => {
  const tela = ler("../../app/(dashboard)/dashboard/recibos/page.tsx");
  assert.match(tela, /\{souPj && r\.tipo === "recibo_aluguel" && !r\.anulado && \(\s*<form action=\{anexarDocumentoDoContadorAction\}/);
  assert.match(tela, /\{comAnexo\.has\(r\.id\) && \(\s*<a href=\{`\/api\/documentos\/\$\{r\.id\}\/contador`\}/);
  assert.match(tela, /\.from\("profiles"\)\.select\("person_type"\)\.eq\("id", userId\)\.maybeSingle\(\);\s*return \(data as \{ person_type\?: string \| null \} \| null\)\?\.person_type === "pj";/);
  assert.match(tela, /\{comAnexo\.has\(r\.id\) \? "Trocar" : "Anexar"\}/);
  assert.match(tela, /<input type="hidden" name="documento" value=\{r\.id\} \/>/);
  assert.match(tela, /<SeletorArquivo name="arquivo" accept="application\/pdf,image\/jpeg,image\/png" required /);
});

test("P3-T2 a rota: sem sessão 401, sem ligação 404, o id é o da URL", () => {
  const rota = ler("../../app/api/documentos/[id]/contador/route.ts");
  assert.match(rota, /if \(!user\) return NextResponse\.json\(\{ error: "Entre na sua conta\." \}, \{ status: 401 \}\);/);
  assert.match(rota, /const url = await linkDoAnexoContador\(\{ sessao: supabase as never, admin, userId: user\.id \}, id\);/);
  assert.match(rota, /if \(!url\) return NextResponse\.json\(\{ error: "Documento não encontrado\." \}, \{ status: 404 \}\);\s*return NextResponse\.redirect\(url, 302\);/);
});

test("P3-T3 a ação: sem sessão ou sem arquivo não faz nada; o recibo vem do campo documento; a tela é revalidada", () => {
  const acao = ler("../data/anexo-contador-actions.ts");
  assert.match(acao, /if \(!user\) return;/);
  assert.match(acao, /const documentoId = String\(formData\.get\("documento"\) \?\? ""\);/);
  assert.match(acao, /const file = formData\.get\("arquivo"\);\s*if \(!\(file instanceof File\)\) return;/);
  assert.match(acao, /anexarDocumentoDoContador\(\{ sessao: supabase as never, admin, userId: user\.id \}, documentoId,/);
  // ASSERÇÃO ALTERADA (#4622): a tela é revalidada antes de a recusa voltar a ela (redirect); antes era a última linha.
  assert.match(acao, /revalidatePath\("\/dashboard\/recibos"\);\s*if \(!r\.ok\) \{/);
});
