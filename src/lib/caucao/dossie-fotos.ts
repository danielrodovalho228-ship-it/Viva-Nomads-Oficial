import sharp from "sharp";
import { PDFDocument } from "pdf-lib";
import type { ArquivoDoDossie } from "../fiscal/documento.ts";

/*
  E1261 PR 3 — a conversão das fotos e dos comprovantes para o dossiê, NO SERVIDOR, na geração (lote 32; revoga a conversão
  no navegador do lote 28 e a do envio do comprovante da ORDEM-1414). Os envios não mudam.
  - Só para o PDF: lê os bytes guardados e devolve uma CÓPIA; o arquivo guardado nunca é reescrito.
  - Toda imagem (WebP, PNG ou JPEG) vira JPEG, com a orientação da câmera aplicada e reduzida para o tamanho do PDF.
  - O comprovante em PDF passa como PDF (junta-se como páginas no fim do dossiê), se abrir.
  - O que nem convertido abre devolve "formato": o dossiê põe a linha do coordenador no lugar e sai na mesma.
  O molde é o de src/lib/foto-reconversao.ts (o sharp que a casa já usa; sem dependência nova).
*/

/**
 * Decisão da Code 2 (lote 32: "o tamanho exacto fica com a Code 2"), declarada no PR 3: 1280 px no lado maior. Numa página
 * A4 a foto ocupa meia largura (~240 pt); 1280 px dá mais de 300 dpi mesmo numa foto em página inteira, e a cópia fica
 * na casa das centenas de KB.
 */
export const DOSSIE_FOTO_LADO_MAX_PX = 1280;
/** Decisão da Code 2: a qualidade da cópia JPEG. */
export const DOSSIE_FOTO_QUALIDADE_JPEG = 80;

const comecaComPdf = (b: Uint8Array) => b.length >= 5 && b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44 && b[3] === 0x46 && b[4] === 0x2d;

/** A cópia de um arquivo guardado (foto ou comprovante) para o dossiê. Nunca lança. */
export async function prepararParaODossie(p: { bytes: Uint8Array; mime: string | null }): Promise<ArquivoDoDossie> {
  // O conteúdo decide, não o mime: um PDF é PDF pelos primeiros bytes.
  if (comecaComPdf(p.bytes) || p.mime === "application/pdf") {
    try {
      await PDFDocument.load(p.bytes);
      return { tipo: "pdf", bytes: p.bytes };
    } catch {
      return { tipo: "formato" };
    }
  }
  try {
    const jpeg = await sharp(p.bytes, { limitInputPixels: 100_000_000 })
      .rotate()
      .resize({ width: DOSSIE_FOTO_LADO_MAX_PX, height: DOSSIE_FOTO_LADO_MAX_PX, fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: DOSSIE_FOTO_QUALIDADE_JPEG })
      .toBuffer();
    return { tipo: "imagem", jpeg: new Uint8Array(jpeg) };
  } catch {
    return { tipo: "formato" };
  }
}
