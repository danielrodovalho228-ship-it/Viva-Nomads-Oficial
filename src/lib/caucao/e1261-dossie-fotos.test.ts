/*
  E1261 PR 3 — as fotos e os comprovantes no dossiê (lote 32; ESPEC-E1261 v21, 10.5; PRONTIDAO-E1261-PR3-v7, 3.1; casos
  F32, F33 e a trava F36 do coordenador). A conversão é no SERVIDOR, na geração do dossiê, e só para o PDF:
  - toda imagem entra no PDF como uma cópia em JPEG, reduzida para 1280 px no lado maior (o tamanho é decisão da Code 2,
    declarada no PR), com a orientação da câmera aplicada;
  - o arquivo guardado não muda, byte a byte;
  - o que nem convertido abre cai na linha "Foto num formato que o PDF não abre: veja-a no contrato", e o PDF sai na mesma;
  - o comprovante em PDF junta-se como páginas no fim, com a referência no item.
  Roda: node --test src/lib/caucao/e1261-dossie-fotos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import sharp from "sharp";
import { PDFDict, PDFDocument, PDFName } from "pdf-lib";
import { gerarPdf } from "../fiscal/pdf.ts";
import { textoDasPaginas, textoDoPdf } from "../fiscal/pdf-texto.ts";

const F = (await import("./dossie-fotos.ts").catch(() => ({}))) as Record<string, unknown>;
type Preparada = { tipo: "imagem"; jpeg: Uint8Array } | { tipo: "pdf"; bytes: Uint8Array } | { tipo: "formato" };
const preparar = (p: { bytes: Uint8Array; mime: string | null }) => (F.prepararParaODossie as (p: unknown) => Promise<Preparada>)(p);

const hash = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");
const imagem = async (formato: "webp" | "jpeg" | "png", w = 3000, h = 2000) => {
  const img = sharp({ create: { width: w, height: h, channels: 3, background: { r: 30, g: 120, b: 80 } } });
  return new Uint8Array(await (formato === "webp" ? img.webp() : formato === "png" ? img.png() : img.jpeg()).toBuffer());
};
const pdfDeUmaPagina = async (texto: string) => {
  const d = await PDFDocument.create();
  const p = d.addPage([300, 300]);
  const f = await d.embedFont("Helvetica");
  p.drawText(texto, { x: 20, y: 150, size: 12, font: f });
  return d.save({ useObjectStreams: false });
};
/** As imagens DESENHADAS em cada página (o pdf-lib dá uma chave nova no XObject da página a cada drawImage). */
const desenhadas = async (pdf: Uint8Array) =>
  (await PDFDocument.load(pdf)).getPages().map((pg) => {
    const x = pg.node.Resources()?.lookup(PDFName.of("XObject"));
    return x instanceof PDFDict ? x.keys().length : 0;
  });
const plano = (t: string) => t.replace(/\s+/g, " ");
const larguras = (pdf: Uint8Array) => [...Buffer.from(pdf).toString("latin1").matchAll(/\/Subtype \/Image[\s\S]*?\/Width (\d+)|\/Width (\d+)[\s\S]*?\/Subtype \/Image/g)].map((m) => Number(m[1] ?? m[2]));

test("a cópia para o PDF: JPEG reduzido a 1280 px no lado maior, a partir de WebP, PNG ou JPEG", async () => {
  assert.equal(typeof F.prepararParaODossie, "function", "prepararParaODossie existe");
  assert.equal(F.DOSSIE_FOTO_LADO_MAX_PX, 1280);
  for (const fmt of ["webp", "png", "jpeg"] as const) {
    const r = await preparar({ bytes: await imagem(fmt), mime: `image/${fmt}` });
    assert.equal(r.tipo, "imagem", fmt);
    const meta = await sharp((r as { jpeg: Uint8Array }).jpeg).metadata();
    assert.equal(meta.format, "jpeg", `${fmt} → jpeg`);
    assert.equal(Math.max(meta.width!, meta.height!), 1280, `${fmt}: o lado maior`);
  }
  const pequena = await preparar({ bytes: await imagem("webp", 600, 400), mime: "image/webp" });
  assert.equal((await sharp((pequena as { jpeg: Uint8Array }).jpeg).metadata()).width, 600, "a pequena não aumenta");
});

test("o comprovante em PDF passa como PDF; o arquivo que não abre (nem convertido) vira 'formato'; o mime não engana", async () => {
  const pdf = await pdfDeUmaPagina("Comprovante de teste");
  assert.equal((await preparar({ bytes: pdf, mime: "application/pdf" })).tipo, "pdf");
  assert.equal((await preparar({ bytes: new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8]), mime: "image/webp" })).tipo, "formato", "corrompido");
  assert.equal((await preparar({ bytes: new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 9, 9]), mime: "application/pdf" })).tipo, "formato", "PDF que não abre");
  assert.equal((await preparar({ bytes: await imagem("webp", 200, 100), mime: null })).tipo, "imagem", "sem mime, pelo conteúdo");
  assert.equal((await preparar({ bytes: pdf, mime: null })).tipo, "pdf", "o PDF sem mime, pelos primeiros bytes");
  assert.equal((await preparar({ bytes: pdf, mime: "application/octet-stream" })).tipo, "pdf", "o PDF com mime genérico");
});

test("o arquivo guardado fica igual, byte a byte, depois da preparação (a cópia é outra)", async () => {
  const original = await imagem("webp");
  const antes = hash(original);
  const copia = Buffer.from(original);
  const r = await preparar({ bytes: original, mime: "image/webp" });
  assert.equal(hash(original), antes);
  assert.ok(Buffer.from(original).equals(copia));
  assert.notEqual(hash((r as { jpeg: Uint8Array }).jpeg), antes, "o PDF leva uma cópia, não o original");
});

test("F36 e F33: a foto de entrada em WebP no PDF ao lado da de saída; o comprovante em WebP também; o PDF junta as páginas do comprovante em PDF", async () => {
  const entrada = await preparar({ bytes: await imagem("webp"), mime: "image/webp" });
  const saida = await preparar({ bytes: await imagem("jpeg"), mime: "image/jpeg" });
  const comprovanteImg = await preparar({ bytes: await imagem("webp", 1600, 2400), mime: "image/webp" });
  const comprovantePdf = await preparar({ bytes: await pdfDeUmaPagina("Nota fiscal do conserto"), mime: "application/pdf" });
  const bytes = await gerarPdf({
    titulo: "Dossiê da caução: contrato VN-CT-2026-000042",
    subtitulo: "teste",
    quadro: [],
    corpo: [],
    secoes: [
      { titulo: "Item 1: Dano, Sala, R$ 300,00", fotos: [{ legenda: "Entrada", foto: entrada }, { legenda: "Saída", foto: saida }], linhas: ["Comprovante do valor"], comprovante: { referencia: "Comprovante do item 1", arquivo: comprovanteImg } },
      { titulo: "Item 2: Sujeira, Cozinha, R$ 150,00", fotos: [{ legenda: "Entrada", foto: entrada }, { legenda: "Saída", foto: saida }], comprovante: { referencia: "Comprovante do item 2", arquivo: comprovantePdf } },
    ],
    rodape: ["Rodapé."],
  } as never);
  const doc = await PDFDocument.load(bytes);
  const texto = plano(await textoDoPdf(bytes));
  assert.ok(texto.includes("Item 1: Dano, Sala, R$ 300,00"));
  assert.equal((texto.match(/Entrada/g) ?? []).length, 2, "a legenda Entrada em cada item");
  assert.equal((texto.match(/Saída/g) ?? []).length, 2, "a legenda Saída em cada item");
  // Duas fotos por item + o comprovante-imagem = 5 imagens; o JPEG é o mesmo objeto só se o pdf-lib o reaproveitar: contam-se ≥ 3 distintas.
  const ws = larguras(bytes);
  assert.ok(ws.length >= 3, `imagens no PDF: ${ws.length}`);
  assert.ok(ws.every((w) => w <= 1280), `todas reduzidas: ${ws.join(",")}`);
  assert.ok(texto.includes("Comprovante do item 2"), "a referência no item");
  const porPagina = await desenhadas(bytes);
  assert.equal(porPagina.slice(0, -1).reduce((a, b) => a + b, 0), 5, `desenhadas: as 4 fotos e o comprovante-imagem (${porPagina.join(",")})`);
  assert.ok(doc.getPageCount() >= 2, "as páginas do comprovante no fim");
  const ultimaTexto = plano((await textoDasPaginas(bytes)).at(-1)!);
  assert.ok(ultimaTexto.includes("Nota fiscal do conserto"), "a última página é a do comprovante em PDF");
});

test("F32 e F36: o arquivo corrompido gera o dossiê na mesma, com a linha do formato no lugar da foto", async () => {
  const boa = await preparar({ bytes: await imagem("jpeg"), mime: "image/jpeg" });
  const ruim = await preparar({ bytes: new Uint8Array([7, 7, 7, 7]), mime: "image/webp" });
  const bytes = await gerarPdf({
    titulo: "Dossiê",
    subtitulo: "teste",
    quadro: [],
    corpo: [],
    secoes: [{ titulo: "Item 1: Dano, Sala, R$ 300,00", fotos: [{ legenda: "Entrada", foto: ruim }, { legenda: "Saída", foto: boa }], comprovante: { referencia: "Comprovante do item 1", arquivo: ruim } }],
    rodape: [],
  } as never);
  const texto = plano(await textoDoPdf(bytes));
  assert.equal((texto.match(/Foto num formato que o PDF não abre: veja-a no contrato/g) ?? []).length, 2, "a foto e o comprovante corrompidos");
  assert.ok(texto.includes("Saída"));
  assert.equal(larguras(bytes).length, 1, "só a foto boa entra como imagem");
  assert.equal((await desenhadas(bytes)).reduce((a, b) => a + b, 0), 1, "e só ela é desenhada");
});

test("a conversão do dossiê vive no servidor, sem dependência nova: o sharp que a casa já importa (foto-reconversao.ts)", () => {
  const src = readFileSync("src/lib/caucao/dossie-fotos.ts", "utf8");
  assert.match(src, /from "sharp"/);
  assert.match(readFileSync("src/lib/foto-reconversao.ts", "utf8"), /from "sharp"/, "o molde da casa");
  assert.doesNotMatch(src, /"use client"/);
});

test("V5 (ORDEM-DUET 1436): a foto com a orientação da câmera (EXIF 6, de pé) entra no dossiê rodada — a cópia fica de pé", async () => {
  // Gravada deitada (400 × 200) com a marca "rodar 90°" da câmera: vista certa, é 200 × 400.
  const deitada = new Uint8Array(await sharp({ create: { width: 400, height: 200, channels: 3, background: { r: 200, g: 40, b: 40 } } }).jpeg().withMetadata({ orientation: 6 }).toBuffer());
  assert.equal((await sharp(deitada).metadata()).orientation, 6, "a marca está no original");
  const r = await preparar({ bytes: deitada, mime: "image/jpeg" });
  assert.equal(r.tipo, "imagem");
  const m = await sharp((r as { jpeg: Uint8Array }).jpeg).metadata();
  assert.deepEqual({ largura: m.width, altura: m.height }, { largura: 200, altura: 400 }, "a cópia já vem de pé");
  assert.ok(!m.orientation || m.orientation === 1, "e sem a marca para o leitor rodar de novo");
});
