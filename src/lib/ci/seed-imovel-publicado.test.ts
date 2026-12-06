/*
  Seed da E2E da prévia (defeito herdado do E1301, ORDEM-DUET-2002): desde que a prévia semeia na base de TESTE, o upsert
  do imóvel do seed mandava `status: "active"` sem fotos, e o gatilho das 8 fotos (0009/0120,
  trg_properties_z_min_photos) recusava: "Anúncio precisa de pelo menos 8 fotos para ser publicado." — a E2E da prévia
  caía em todos os PRs ("E2E INCOMPLETO: 0 de 0").

  A regra: o seed põe as 8 fotos (e o resto do que publicar exige) ANTES de mudar o estado, e só muda o estado se o
  imóvel ainda não estiver publicado. `photo_count` não se escreve (o gatilho protege-o e recalcula-o das fotos).
  Corre com um administrador falso que regista a ordem das operações.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ITENS_CONFORTO, VERSAO_CONFORTO } from "../../config/conforto-minimo.ts";
import { garantirImovelPublicado, confortoDaFonte, FOTOS_MINIMAS } from "../../../scripts/seed-imovel-publicado.mjs";

type Op = { tabela: string; op: string; dados?: unknown; filtro?: Record<string, unknown> };

/** Administrador falso: guarda as linhas por tabela e regista cada escrita, pela ordem. */
function falso(inicial: { imovel?: Record<string, unknown> | null; fotos?: number; docAprovado?: boolean } = {}) {
  const ops: Op[] = [];
  const db = {
    properties: inicial.imovel ? [{ ...inicial.imovel }] : ([] as Record<string, unknown>[]),
    property_photos: Array.from({ length: inicial.fotos ?? 0 }, (_, i) => ({ id: `f${i}`, property_id: "P" })),
    qualification_checklists: inicial.docAprovado ? [{ property_id: "P", document_status: "approved" }] : [],
    conforto_declaracoes: [] as unknown[],
  } as Record<string, Record<string, unknown>[]>;
  const consulta = (tabela: string) => {
    const filtro: Record<string, unknown> = {};
    let acao: { op: string; dados?: unknown } = { op: "select" };
    const q = {
      select: () => q,
      eq: (k: string, v: unknown) => ((filtro[k] = v), q),
      limit: () => q,
      insert: (dados: unknown) => ((acao = { op: "insert", dados }), q),
      update: (dados: unknown) => ((acao = { op: "update", dados }), q),
      upsert: (dados: unknown) => ((acao = { op: "upsert", dados }), q),
      delete: () => ((acao = { op: "delete" }), q),
      maybeSingle: () => q,
      then: (ok: (r: unknown) => unknown, ko?: (e: unknown) => unknown) => {
        try {
          const linhas = db[tabela].filter((l) => Object.entries(filtro).every(([k, v]) => l[k] === v || (k === "id" && tabela !== "properties")));
          if (acao.op === "select") return Promise.resolve({ data: tabela === "properties" ? (linhas[0] ?? null) : linhas, error: null, count: linhas.length }).then(ok, ko);
          ops.push({ tabela, op: acao.op, dados: acao.dados, filtro: { ...filtro } });
          if (acao.op === "insert" || acao.op === "upsert") db[tabela].push(...([] as Record<string, unknown>[]).concat(acao.dados as Record<string, unknown>).map((l) => ({ ...l })));
          if (acao.op === "delete") db[tabela] = db[tabela].filter((l) => !linhas.includes(l));
          if (acao.op === "update") for (const l of linhas) Object.assign(l, acao.dados);
          return Promise.resolve({ data: null, error: null }).then(ok, ko);
        } catch (e) {
          return Promise.reject(e).then(ok, ko);
        }
      },
    };
    return q;
  };
  const uploads: string[] = [];
  const admin = {
    from: (t: string) => consulta(t),
    storage: { from: () => ({ upload: async (caminho: string) => (uploads.push(caminho), { error: null }) }) },
  };
  return { admin, ops, db, uploads };
}

const ARGS = { id: "P", ownerId: "D", urlBase: "https://teste.supabase.co", dados: { title: "Studio — conta de teste (E2E)", monthly_price: 3200 } };
const indice = (ops: Op[], f: (o: Op) => boolean) => ops.findIndex(f);
const mudaEstado = (o: Op) => o.tabela === "properties" && (o.op === "update" || o.op === "upsert") && (o.dados as Record<string, unknown>)?.status === "active";

test("S1 imóvel já na base, sem fotos e por publicar: as 8 fotos entram ANTES de o estado mudar para active", async () => {
  const f = falso({ imovel: { id: "P", status: "draft" }, fotos: 0, docAprovado: true });
  await garantirImovelPublicado(f.admin, ARGS);
  const fotos = indice(f.ops, (o) => o.tabela === "property_photos" && o.op === "insert");
  const estado = indice(f.ops, mudaEstado);
  assert.ok(fotos >= 0, "as fotos são gravadas");
  assert.equal((f.ops[fotos].dados as unknown[]).length, FOTOS_MINIMAS);
  assert.equal(FOTOS_MINIMAS, 8);
  assert.ok(estado > fotos, `o estado muda depois das fotos: ${JSON.stringify(f.ops.map((o) => `${o.tabela}.${o.op}`))}`);
  assert.equal(f.db.properties[0].status, "active");
});

test("S2 nenhuma escrita de dados do imóvel leva o estado nem a contagem de fotos (o gatilho protege photo_count)", async () => {
  const f = falso({ imovel: { id: "P", status: "draft" }, fotos: 0, docAprovado: true });
  await garantirImovelPublicado(f.admin, ARGS);
  const escritas = f.ops.filter((o) => o.tabela === "properties" && !mudaEstado(o));
  assert.ok(escritas.length >= 1, "os dados do imóvel são gravados");
  for (const o of escritas) {
    assert.equal((o.dados as Record<string, unknown>).status === "active", false, "o estado não vai junto com os dados");
    assert.equal("photo_count" in (o.dados as Record<string, unknown>), false, "photo_count não se escreve");
  }
  assert.equal(f.ops.filter(mudaEstado).length, 1, "o estado muda numa escrita só, e só ele");
  assert.deepEqual(Object.keys(f.ops.find(mudaEstado)!.dados as object), ["status"]);
});

test("S3 imóvel já publicado (a base de teste de hoje): não reescreve o estado — o gatilho das fotos nem é chamado", async () => {
  const f = falso({ imovel: { id: "P", status: "active" }, fotos: 0, docAprovado: true });
  await garantirImovelPublicado(f.admin, ARGS);
  assert.equal(f.ops.filter(mudaEstado).length, 0);
  assert.equal(f.ops.filter((o) => o.tabela === "properties" && "status" in ((o.dados as object) ?? {})).length, 0);
  assert.equal(f.db.property_photos.length, FOTOS_MINIMAS, "e fica com as 8 fotos");
});

test("S4 base nova (o imóvel não existe): nasce rascunho, ganha fotos, documento aprovado e conforto, e só então publica", async () => {
  const f = falso({ imovel: null });
  await garantirImovelPublicado(f.admin, ARGS);
  const nasce = indice(f.ops, (o) => o.tabela === "properties" && o.op === "insert");
  assert.ok(nasce >= 0);
  assert.equal((f.ops[nasce].dados as Record<string, unknown>).status, "draft", "nasce rascunho");
  const estado = indice(f.ops, mudaEstado);
  for (const t of ["property_photos", "qualification_checklists", "conforto_declaracoes"]) {
    const i = indice(f.ops, (o) => o.tabela === t && (o.op === "insert" || o.op === "upsert"));
    assert.ok(i > nasce && i < estado, `${t} entre o nascer e o publicar: ${JSON.stringify(f.ops.map((o) => `${o.tabela}.${o.op}`))}`);
  }
  assert.equal(f.db.properties[0].status, "active");
  // O conforto inteiro, da lista única: uma linha confirmada por item, na versão em vigor.
  const conforto = f.db.conforto_declaracoes as { chave: string; confirmado: boolean; versao_lista: number; confirmado_por: string }[];
  assert.deepEqual(conforto.map((l) => l.chave), ITENS_CONFORTO.map((i) => i.chave));
  assert.ok(conforto.every((l) => l.confirmado === true && l.versao_lista === VERSAO_CONFORTO && l.confirmado_por === "D"));
});

test("S5 idempotente: com 8 fotos, documento aprovado e já publicado, a segunda corrida não apaga nem duplica fotos", async () => {
  const f = falso({ imovel: { id: "P", status: "active" }, fotos: 8, docAprovado: true });
  await garantirImovelPublicado(f.admin, ARGS);
  assert.equal(f.ops.filter((o) => o.tabela === "property_photos").length, 0, "as fotos ficam");
  assert.equal(f.ops.filter((o) => o.tabela === "qualification_checklists").length, 0, "o documento aprovado fica");
  assert.equal(f.db.property_photos.length, 8);
});

test("S6 as fotos ficam na pasta do dono, com o endereço https do bucket público, e os arquivos sobem antes das linhas", async () => {
  const f = falso({ imovel: { id: "P", status: "draft" }, fotos: 0, docAprovado: true });
  await garantirImovelPublicado(f.admin, ARGS);
  const linhas = f.ops.find((o) => o.tabela === "property_photos" && o.op === "insert")!.dados as { url: string; sort_order: number }[];
  linhas.forEach((l, i) => {
    assert.equal(l.url, `https://teste.supabase.co/storage/v1/object/public/property-photos/D/P-${i}.png`);
    assert.equal(l.sort_order, i);
  });
  assert.deepEqual(f.uploads, linhas.map((_, i) => `D/P-${i}.png`));
});

test("S7 o conforto vem da lista única (src/config/conforto-minimo.ts), lida da fonte pelo script", () => {
  const c = confortoDaFonte(readFileSync("src/config/conforto-minimo.ts", "utf8"));
  assert.deepEqual(c.chaves, ITENS_CONFORTO.map((i) => i.chave));
  assert.equal(c.versao, VERSAO_CONFORTO);
});

test("S8 o seed usa o módulo e já não manda status: \"active\" junto com os dados do imóvel", () => {
  const seed = readFileSync("scripts/seed-test-data.mjs", "utf8");
  assert.match(seed, /from "\.\/seed-imovel-publicado\.mjs"/);
  assert.match(seed, /garantirImovelPublicado\(/);
  assert.doesNotMatch(seed, /status:\s*"active"/);
});
