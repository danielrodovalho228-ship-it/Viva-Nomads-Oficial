import { PDFDocument } from "pdf-lib";
import { validarFotoConferencia } from "@/lib/conferencia";

/*
  O arquivo de um comprovante da caução — o da devolução (E1248) e o de cada item do desconto (E1261): um PDF de verdade,
  até 15 MB, ou uma imagem da conferência (JPG, PNG ou WebP). O tipo lê-se pelos primeiros bytes; a extensão não vale.
*/
/** O teto do PDF do comprovante: o do bucket da conferência (0117). */
export const COMPROVANTE_PDF_MAX_BYTES = 15 * 1024 * 1024;

export function validarComprovante(bytes: Uint8Array, tamanho: number): { ok: true; tipo: string; ext: string; imagem: boolean } | { ok: false } {
  const pdf = bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46;
  if (pdf) return tamanho > 0 && tamanho <= COMPROVANTE_PDF_MAX_BYTES ? { ok: true, tipo: "application/pdf", ext: "pdf", imagem: false } : { ok: false };
  const foto = validarFotoConferencia({ bytes, tamanho });
  return foto.ok ? { ok: true, tipo: foto.tipo, ext: foto.ext, imagem: true } : { ok: false };
}

/** O PDF abre (a leitura põe-lhe a marca de quem vê; uma prova que não se lê não serve). */
export async function pdfAbre(bytes: Uint8Array): Promise<boolean> {
  try {
    await PDFDocument.load(bytes, { ignoreEncryption: false, updateMetadata: false });
    return true;
  } catch {
    return false;
  }
}
