/*
  E1261 PR 3 — o dossiê gerado, guardado e entregue, EXECUTADO (ESPEC-E1261 v21, 10.5; lotes 28 e 32; PRONTIDAO-E1261-PR3-v7,
  3.1; F29, F30, F31, F35 e a trava F36). Corre no arnês e1248-harness, com o banco falso (o registo, o cofre e os gémeos).
   - Só as duas partes o baixam, e só com a chave (F29).
   - Versão nova só se a linha do tempo mudou; senão, a última, com o mesmo ficheiro, sem gerar de novo (F30, F31). Cada
     versão é um documento registado DOS, com o mesmo número e a versão seguinte, guardado no cofre dos documentos.
   - As fotos e os comprovantes guardados ficam iguais, byte a byte; a foto WebP entra no PDF (a cópia JPEG); o arquivo
     corrompido cai na linha do formato (F36).
  Roda: node --test src/lib/caucao/e1261-dossie-servidor.test.ts
*/
process.env.NEXT_PUBLIC_CAUCAO_PRAZOS_ATIVA = "on";
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import sharp from "sharp";
import { PDFDict, PDFDocument, PDFName } from "pdf-lib";

register("../data/e1248-harness/loader.mjs", import.meta.url);
const { criarBanco } = await import("../testes/banco-falso.ts");
const S = (await import("./dossie-servidor.ts").catch(() => ({}))) as {
  dossieDaCaucao?: (admin: unknown, i: { contratoId: string; uid: string }) => Promise<{ ok: true; bytes: Uint8Array; versao: number; nome: string } | { ok: false; motivo: string }>;
};
const { textoDoPdf } = await import("../fiscal/pdf-texto.ts");

type Linha = Record<string, unknown>;
const g = globalThis as unknown as Record<string, unknown>;
const DONO = "d0d0d0d0-0000-4000-8000-000000000001";
const MORADOR = "a0a0a0a0-0000-4000-8000-000000000002";
const OUTRO = "e0e0e0e0-0000-4000-8000-000000000003";
const C = "c0c0c0c0-0000-4000-8000-0000000000c1";
const ENVIO = "2026-11-20T12:00:00.000Z";
const FOTO_E = `${DONO}/1764000000000-entrada.webp`;
const FOTO_S = `${DONO}/1764000000001-saida.jpg`;
const COMP = `${DONO}/7c9e6679-7425-40de-944b-e07fc1f90ae7.webp`;
const RUIM = `${DONO}/1764000000002-ruim.jpg`;
const hash = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const img = async (f: "webp" | "jpeg") => new Uint8Array(await sharp({ create: { width: 1600, height: 1200, channels: 3, background: { r: 40, g: 90, b: 140 } } })[f]().toBuffer());

let db: ReturnType<typeof criarBanco>;
let guardados: Record<string, string> = {};
async function semear() {
  db = criarBanco({
    contratos: [{ id: C, status: "concluido", tenant_id: MORADOR, property_id: "im1", garantia: "caucao", encerrado_em: null, properties: { owner_id: DONO, title: "Apto Centro", address: "Centro", exact_address: "Rua X, 1", city: "Uberlândia", state: "MG" }, contrato_blocos: [{ inicio: "2026-09-01", fim: "2026-11-15", status: "encerrado" }] }],
    pagamentos_bloco: [{ contrato_id: C, tipo: "caucao", valor: 1000, confirmado_pelo_inquilino: true, anulado_em: null }],
    conferencias: [{ id: "ce", contrato_id: C, tipo: "entrada", aviso_foto_em: "2026-09-01T12:00:00.000Z" }, { id: "cs", contrato_id: C, tipo: "saida", fechada_em: "2026-11-16T12:00:00.000Z" }],
    caucao_prazos: [{ contrato_id: C, saida_em: "2026-11-15", parecer_em: "2026-11-17T12:00:00.000Z", aviso_parecer_em: "2026-11-17T12:00:00.000Z", respostas_em: ENVIO, devolvida_em: null, disputa_fim_em: null, disputa_movimento_em: null, aviso_arquivamento_em: null }],
    caucao_desconto_itens: [
      { id: "d1", contrato_id: C, categoria: "dano", comodo: "Sala", valor: 300, status: "contestado", contestacao_texto: "Já estava rasgado.", foto_entrada_path: FOTO_E, foto_saida_path: FOTO_S, comprovante_path: COMP, retirado_em: null, status_antes_retirada: null, criado_em: "2026-11-17T12:00:00.000Z" },
      { id: "d2", contrato_id: C, categoria: "sujeira_excessiva", comodo: "Cozinha", valor: 200, status: "aceito", contestacao_texto: null, foto_entrada_path: RUIM, foto_saida_path: FOTO_S, comprovante_path: null, retirado_em: null, status_antes_retirada: null, criado_em: "2026-11-17T12:00:01.000Z" },
    ],
    caucao_propostas_acordo: [],
    caucao_disputa_arquivamentos: [],
    caucao_dossies: [],
    caucao_acertos: [],
    documentos_registro: [],
    avisos: [],
    profiles: [
      { id: DONO, email: "dono@teste.invalid", full_name: "Ana Locadora", phone: "+55 34 99999-0000", is_teste: false },
      { id: MORADOR, email: "morador@teste.invalid", full_name: "Bruno Morador", phone: "+55 34 98888-0000", is_teste: false },
    ],
  });
  db.arquivos.set(`conferencia/${FOTO_E}`, await img("webp"));
  db.arquivos.set(`conferencia/${FOTO_S}`, await img("jpeg"));
  db.arquivos.set(`conferencia/${COMP}`, await img("webp"));
  db.arquivos.set(`conferencia/${RUIM}`, new Uint8Array([9, 9, 9, 9, 9]));
  guardados = Object.fromEntries([...db.arquivos.entries()].map(([k, v]) => [k, hash(v)]));
  g.__e1248Admin = db.admin;
}
beforeEach(async () => {
  process.env.CAUCAO_PRAZOS_CORTE = "2026-01-01";
  await semear();
});
const dossie = (uid: string) => {
  assert.equal(typeof S.dossieDaCaucao, "function", "dossieDaCaucao existe");
  return S.dossieDaCaucao!(db.admin, { contratoId: C, uid });
};
const versoes = () => db.banco.caucao_dossies ?? [];
const plano = (t: string) => t.replace(/\s+/g, " ");

test("F29: quem não é parte, ou com a chave desligada, não encontra o dossiê; nada se gera", async () => {
  assert.deepEqual(await dossie(OUTRO), { ok: false, motivo: "nao_encontrado" });
  delete process.env.CAUCAO_PRAZOS_CORTE;
  assert.deepEqual(await dossie(DONO), { ok: false, motivo: "nao_encontrado" });
  assert.equal(versoes().length, 0);
});

test("a primeira geração: a versão 1, registada DOS, guardada no cofre dos documentos, com a marca da linha do tempo", async () => {
  const r = await dossie(MORADOR);
  assert.equal(r.ok, true);
  if (!r.ok) return;
  assert.equal(r.versao, 1);
  assert.equal(versoes().length, 1);
  const v = versoes()[0];
  assert.match(String(v.numero), /^DOS-\d{4}-000001$/);
  assert.match(String(v.marca_linha_do_tempo), /^[0-9a-f]{64}$/);
  assert.ok(db.arquivos.has(`documentos/${v.pdf_path}`), "guardado");
  assert.equal(hash(db.arquivos.get(`documentos/${v.pdf_path}`)!), String(v.hash_sha256));
  const reg = db.banco.documentos_registro;
  assert.equal(reg.length, 1);
  assert.deepEqual({ prefixo: reg[0].prefixo, versao: reg[0].versao, ref: reg[0].ref_id }, { prefixo: "DOS", versao: 1, ref: C });
  assert.match(r.nome, /\.pdf$/);
});

test("F30: pedido duas vezes sem a linha do tempo mudar — a mesma versão, o mesmo ficheiro, nada gerado de novo", async () => {
  const a = await dossie(DONO);
  const b = await dossie(MORADOR);
  assert.ok(a.ok && b.ok);
  if (!a.ok || !b.ok) return;
  assert.equal(b.versao, 1);
  assert.equal(hash(b.bytes), hash(a.bytes), "o mesmo ficheiro");
  assert.equal(versoes().length, 1);
  assert.equal(db.banco.documentos_registro.length, 1, "nenhum registo novo");
});

test("F31: depois de um evento novo, a versão 2, com o mesmo número; a 1 fica igual", async () => {
  await dossie(DONO);
  const v1 = { ...versoes()[0] };
  const bytes1 = hash(db.arquivos.get(`documentos/${v1.pdf_path}`)!);
  db.banco.caucao_propostas_acordo.push({ id: "p1", contrato_id: C, papel: "dono", autor_id: DONO, valor: 850, status: "aberta", criada_em: "2026-12-01T12:00:00.000Z", respondida_em: null });
  const r = await dossie(MORADOR);
  assert.ok(r.ok);
  if (!r.ok) return;
  assert.equal(r.versao, 2);
  assert.equal(versoes().length, 2);
  assert.equal(versoes()[1].numero, v1.numero, "o mesmo número, a versão seguinte");
  assert.notEqual(versoes()[1].marca_linha_do_tempo, v1.marca_linha_do_tempo);
  assert.equal(hash(db.arquivos.get(`documentos/${v1.pdf_path}`)!), bytes1, "a anterior continua igual");
  assert.ok(plano(await textoDoPdf(r.bytes)).includes("Proposta de acordo do proprietário"), "o evento novo está na linha do tempo");
});

test("F36 e F35: a foto WebP e o comprovante WebP entram no PDF; o arquivo corrompido cai na linha; os guardados ficam iguais; só os nomes", async () => {
  const r = await dossie(DONO);
  assert.ok(r.ok);
  if (!r.ok) return;
  const texto = plano(await textoDoPdf(r.bytes));
  assert.ok(texto.includes("Foto num formato que o PDF não abre: veja-a no contrato"), "o corrompido");
  assert.ok(texto.includes("Ana Locadora") && texto.includes("Bruno Morador"), "os nomes");
  assert.ok(!texto.includes("@") && !texto.includes("99999"), "nenhum contato");
  const doc = await PDFDocument.load(r.bytes);
  const desenhadas = doc.getPages().reduce((n, pg) => {
    const x = pg.node.Resources()?.lookup(PDFName.of("XObject"));
    return n + (x instanceof PDFDict ? x.keys().length : 0);
  }, 0);
  assert.equal(desenhadas, 4, "as duas fotos do item 1 (a WebP convertida), o comprovante WebP, e a saída do item 2");
  for (const [k, h] of Object.entries(guardados)) assert.equal(hash(db.arquivos.get(k)!), h, `${k} igual, byte a byte`);
});

test("a rota do dossiê: só a sessão, a função do servidor, 404 para quem não é parte, a recusa do texto 7, sem cache", async () => {
  const { readFileSync } = await import("node:fs");
  const r = readFileSync("src/app/api/contrato/[id]/dossie/route.ts", "utf8");
  assert.match(r, /dossieDaCaucao\(admin, \{ contratoId: id, uid: user\.id \}\)/);
  assert.match(r, /status: 404/);
  assert.match(r, /MSG_DOSSIE_FALHOU/);
  assert.match(r, /"cache-control": "private, no-store"/);
  assert.match(r, /attachment; filename=/);
});
