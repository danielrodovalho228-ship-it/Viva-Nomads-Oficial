/*
  A1 — copiar um anúncio existente (decisão do Daniel, cercas do coordenador): a cópia nasce RASCUNHO; o título tem de
  diferir do original para publicar; sem fotos, sem documento, sem comprovações; as declarações do padrão mínimo vêm
  pré-marcadas, mas só contam depois de o dono confirmar.
  Roda: node --test src/lib/anuncio/a1-copiar-anuncio.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(p, "utf8");

test("A1-1: a marca da cópia guarda o original e o padrão mínimo dele, ainda por aplicar", async () => {
  const { marcaDaCopia, copiaDoRascunho } = await import("./copiar-anuncio.ts");
  const d = marcaDaCopia({ id: "abc", title: "Casa no Centro" }, ["cama", "chuveiro", "cama", 7 as unknown as string]);
  assert.deepEqual(d, { copiaDe: { id: "abc", titulo: "Casa no Centro", padraoMinimo: ["cama", "chuveiro"], aplicada: false } });
  assert.deepEqual(copiaDoRascunho(d), { id: "abc", titulo: "Casa no Centro", padraoMinimo: ["cama", "chuveiro"], aplicada: false });
  for (const v of [null, undefined, 1, "x", {}, { copiaDe: null }, { copiaDe: { titulo: "x" } }, { copiaDe: { id: "", titulo: "x" } }]) {
    assert.equal(copiaDoRascunho(v), null, JSON.stringify(v));
  }
  // Lista estragada vira lista vazia; "aplicada" só com true.
  assert.deepEqual(copiaDoRascunho({ copiaDe: { id: "a", titulo: "T", padraoMinimo: "cama", aplicada: "sim" } }), { id: "a", titulo: "T", padraoMinimo: [], aplicada: false });
  assert.equal(copiaDoRascunho({ copiaDe: { id: "a", titulo: "T", aplicada: true } })?.aplicada, true);
});

test("A1-2: as cercas — sem fotos, sem vídeo, sem documento, sem endereço; o resto do anúncio vem", async () => {
  const { semCercasDaCopia } = await import("./copiar-anuncio.ts");
  const origem = {
    id: "abc",
    title: "Casa no Centro",
    description: "Boa casa",
    bedrooms: 2,
    monthlyPrice: 3200,
    city: "Uberlândia",
    neighborhood: "Centro",
    photos: ["a.jpg", "b.jpg"],
    videoUrl: "https://youtu.be/x",
    videoArquivo: "v.mp4",
    autorizacaoAnexada: true,
    subleaseDocTipo: "procuracao",
    proximities: [{ name: "Padaria" }],
    googlePlaces: [{ placeId: "p" }],
    amenities: ["Wi-Fi"],
  };
  const c = semCercasDaCopia(origem);
  assert.deepEqual(c.photos, []);
  assert.equal(c.videoUrl, "");
  assert.equal(c.videoArquivo, "");
  assert.equal(c.autorizacaoAnexada, false);
  assert.equal(c.subleaseDocTipo, "");
  assert.equal(c.neighborhood, "", "o bairro sai do endereço novo");
  assert.deepEqual(c.proximities, []);
  assert.deepEqual(c.googlePlaces, []);
  // O que é do anúncio (não da casa de lá) vem.
  assert.equal(c.title, "Casa no Centro");
  assert.equal(c.description, "Boa casa");
  assert.equal(c.bedrooms, 2);
  assert.equal(c.monthlyPrice, 3200);
  assert.equal(c.city, "Uberlândia");
  assert.deepEqual(c.amenities, ["Wi-Fi"]);
  // A origem não é mexida.
  assert.deepEqual(origem.photos, ["a.jpg", "b.jpg"]);
});

test("A1-3: o título tem de diferir do original (sem contar maiúsculas, acentos e espaços)", async () => {
  const { erroTituloDaCopia, MSG_TITULO_DA_COPIA } = await import("./copiar-anuncio.ts");
  const copia = { id: "a", titulo: "Casa no Centro", padraoMinimo: [], aplicada: true };
  assert.equal(MSG_TITULO_DA_COPIA, "Este anúncio é cópia de «Casa no Centro». Mude o título para publicar: dois anúncios não podem ter o mesmo nome.".replace("Casa no Centro", "{titulo}"));
  for (const t of ["Casa no Centro", "  casa  NO centro ", "Cása no Céntro"]) {
    assert.equal(erroTituloDaCopia(t, copia), "Este anúncio é cópia de «Casa no Centro». Mude o título para publicar: dois anúncios não podem ter o mesmo nome.", t);
  }
  assert.equal(erroTituloDaCopia("Casa no Centro 2", copia), null);
  assert.equal(erroTituloDaCopia("Casa no Centro", null), null, "anúncio que não é cópia não tem esta regra");
});

test("A1-4: o padrão mínimo do original vem pré-marcado e só o que ainda não foi confirmado aqui", async () => {
  const { padraoAConfirmar } = await import("./copiar-anuncio.ts");
  const copia = { id: "a", titulo: "T", padraoMinimo: ["cama", "chuveiro", "fechadura"], aplicada: true };
  assert.deepEqual(padraoAConfirmar(copia, []), ["cama", "chuveiro", "fechadura"]);
  assert.deepEqual(padraoAConfirmar(copia, ["chuveiro"]), ["cama", "fechadura"]);
  assert.deepEqual(padraoAConfirmar(copia, ["cama", "chuveiro", "fechadura", "extra"]), []);
  assert.deepEqual(padraoAConfirmar(null, []), []);
  // Chave que já não existe no padrão de hoje não volta.
  assert.deepEqual(padraoAConfirmar(copia, [], ["cama", "fechadura"]), ["cama", "fechadura"]);
});

test("A1-5: a ação do servidor — só o dono copia, nasce rascunho novo com a marca e sem conteúdo de lá", () => {
  const a = ler("src/lib/data/actions.ts");
  const f = a.slice(a.indexOf("export async function copiarAnuncio("), a.indexOf("// ── fim A1"));
  assert.ok(f.length > 0, "copiarAnuncio existe");
  assert.match(f, /\.eq\("owner_id", user\.id\)/, "só o dono");
  assert.match(f, /saveDraftData\(\{\s*id: null,\s*novo: true,/, "sempre um rascunho NOVO");
  assert.match(f, /data: marcaDaCopia\(\{ id: origem\.id, title: origem\.title \}, padrao\)/);
  assert.doesNotMatch(f, /photo|video|documento/i, "a ação não leva mídia nem documento");
});

test("A1-6: publicar recusa a cópia com o título do original (no servidor)", () => {
  const a = ler("src/lib/data/actions.ts");
  const up = a.slice(a.indexOf("export async function updateProperty("), a.indexOf("export async function", a.indexOf("export async function updateProperty(") + 10));
  // A barreira julga o rascunho que a publicação já lê (leitor único, sem leitura nova), logo depois das respostas.
  assert.match(up, /if \(semRespostas\) return [^\n]*\n\s*(\/\/[^\n]*\n\s*)?const erroCopia = erroTituloDaCopia\(input\.title \?\? "", copiaDoRascunho\(rascunho\)\);\s*if \(erroCopia\) return \{ ok: false, id, error: `\$\{erroCopia\} Suas alterações foram salvas\.` \};/);
});

test("A1-7: o cartão do anúncio oferece a cópia; o editor aplica a cópia uma vez e pede a confirmação do padrão", () => {
  const card = ler("src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx");
  assert.match(card, /data-testid="meu-anuncio-copiar"/);
  assert.match(card, /Copiar como novo anúncio/);
  const pg = ler("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  // A cópia lê o original ANTES de adotar o rascunho (como a carga do E1035); sem ler, não abre.
  const abrir = pg.slice(pg.indexOf("const d = r.draft;"), pg.indexOf("draftIdRef.current = draftParam;"));
  assert.match(abrir, /const copia = copiaDoRascunho\(d\);[\s\S]*?if \(copia && !copia\.aplicada\) \{\s*origemDaCopia = await loadPropertyForEdit\(copia\.id\)/);
  assert.match(abrir, /if \(!origemDaCopia\) \{\s*setFechado\(\{ id: draftParam, motivo: "indisponivel" \}\);\s*return;/);
  // Depois de aplicar o rascunho, o conteúdo do original entra sem as cercas, uma vez.
  assert.match(pg, /else if \(gravado\) aplicarImovelComoBase\(gravado\);\s*if \(copia && origemDaCopia\) \{\s*(\/\/.*\s*)?aplicarImovel\(semCercasDaCopia\(origemDaCopia\)\);/);
  assert.match(pg, /copiaDe: copiaDe \? \{ \.\.\.copiaDe, aplicada: true \} : undefined,/, "a marca segue no rascunho, já aplicada");
  const av = ler("src/components/anuncio/copia-avisos.tsx");
  assert.match(av, /data-testid="copia-padrao-a-confirmar"/);
  assert.match(av, /data-testid="copia-aviso-titulo"/);
  // Só depois de ler as confirmações DESTE anúncio (senão o que já está confirmado aqui apareceria como "a confirmar").
  assert.match(av, /if \(!p\.carregado \|\| vindos\.length === 0\) return null;/);
  assert.match(pg, /<CopiaPadraoAConfirmar\s+copia=\{copiaDe\}\s+confirmados=\{conforto\}\s+carregado=\{conf\.carregado\}/);
  assert.match(pg, /<CopiaAvisoTitulo titulo=\{title\} copia=\{copiaDe\} \/>/);
});
