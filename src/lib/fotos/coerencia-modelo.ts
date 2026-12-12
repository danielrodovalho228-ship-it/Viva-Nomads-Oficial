import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import sharp from "sharp";
import { textoDaResposta } from "@/lib/ai/falha-ia";
import { registrarChamadaIa } from "@/lib/ai/registro-ia";
import { MODELO_DETECCAO } from "./deteccao";
import { COERENCIA_LADO_PX, COERENCIA_OUTPUT_SCHEMA, COERENCIA_SYSTEM_PROMPT } from "./coerencia";

/*
  E1436 — a chamada ao modelo com o CONJUNTO de fotos do anúncio, numeradas na ordem da galeria. Cada foto vai
  reduzida (384 px, JPEG, sem EXIF); nenhum nome, endereço ou dado da pessoa. Uma linha em ia_chamadas (rota
  'deteccao', tipo do erro 'coerencia_*', sem conteúdo). Devolve o JSON cru (quem valida é validarCoerencia); falha da
  API lança (a rodada não grava nada e a tela segue sem aviso).
*/
export async function miniaturaParaCoerencia(bytes: Uint8Array): Promise<string | null> {
  try {
    const jpeg = await sharp(bytes, { limitInputPixels: 100_000_000 })
      .rotate()
      .resize({ width: COERENCIA_LADO_PX, height: COERENCIA_LADO_PX, fit: "inside", withoutEnlargement: true })
      .jpeg({ quality: 75 })
      .toBuffer();
    return jpeg.toString("base64");
  } catch {
    return null;
  }
}

export async function conferirConjuntoNoModelo(miniaturas: string[]): Promise<unknown> {
  const inicio = Date.now();
  const bytes = miniaturas.reduce((s, m) => s + Math.floor((m.length * 3) / 4), 0);
  const registro = { rota: "deteccao" as const, modelo: MODELO_DETECCAO, arquivoMime: "image/jpeg", arquivoBytes: bytes, reduzido: true };
  const conteudo: Anthropic.Messages.ContentBlockParam[] = [];
  miniaturas.forEach((m, i) => {
    conteudo.push({ type: "text", text: `Foto ${i + 1}` });
    conteudo.push({ type: "image", source: { type: "base64", media_type: "image/jpeg", data: m } });
  });
  conteudo.push({ type: "text", text: `São ${miniaturas.length} fotos. Todas parecem do mesmo imóvel? Quais destoam?` });
  try {
    const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
    const res = await anthropic.messages.create({
      model: MODELO_DETECCAO,
      max_tokens: 512,
      system: COERENCIA_SYSTEM_PROMPT,
      output_config: { effort: "low", format: { type: "json_schema", schema: COERENCIA_OUTPUT_SCHEMA as unknown as Record<string, unknown> } },
      messages: [{ role: "user", content: conteudo }],
    });
    let cru: unknown;
    try {
      cru = JSON.parse(textoDaResposta(res));
    } catch {
      cru = null;
    }
    await registrarChamadaIa({ ...registro, ok: cru !== null, status: 200, tipoErro: cru !== null ? undefined : "coerencia_invalida", duracaoMs: Date.now() - inicio });
    return cru;
  } catch (e) {
    await registrarChamadaIa({ ...registro, ok: false, status: 503, tipoErro: "coerencia_falha", duracaoMs: Date.now() - inicio });
    throw e;
  }
}
