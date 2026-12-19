/**
 * E1387 F2 — a conferência do arquivo enviado, na confirmação (contrato f2-servidor.2, §4 passo 3; regra 1 do
 * coordenador): tamanho igual ao declarado, primeiros bytes do tipo (como no #4622), sha-256 igual ao declarado e, no
 * vídeo, duração até 60 s e nenhuma faixa de áudio. Qualquer falha: a rota apaga o arquivo e recusa. Puro (node:crypto).
 */
import { createHash } from "node:crypto";
import { LIMITES, type CodigoDeErro } from "./contrato-f2.ts";

const ascii = (b: Uint8Array, i: number, n: number) => String.fromCharCode(...b.subarray(i, i + n));

/** Os primeiros bytes batem com o tipo declarado: jpeg FF D8 FF; mp4 e mov (ISO BMFF) com a caixa ftyp no início. */
export function comecaComoOTipo(mime: string, b: Uint8Array): boolean {
  if (mime === "image/jpeg") return b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  if (mime === "video/mp4" || mime === "video/quicktime") return b.length >= 12 && ascii(b, 4, 4) === "ftyp";
  return false;
}

interface Caixa {
  tipo: string;
  inicio: number;
  fim: number;
}

/** As caixas de um intervalo (tamanho de 32 bits, 64 bits com tamanho 1, ou 0 = até ao fim). null se alguma estiver cortada. */
function caixas(b: Uint8Array, de: number, ate: number): Caixa[] | null {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const lista: Caixa[] = [];
  let i = de;
  while (i < ate) {
    if (ate - i < 8) return null;
    let tamanho = dv.getUint32(i);
    let cabeca = 8;
    if (tamanho === 1) {
      if (ate - i < 16) return null;
      tamanho = Number(dv.getBigUint64(i + 8));
      cabeca = 16;
    } else if (tamanho === 0) tamanho = ate - i;
    if (tamanho < cabeca || i + tamanho > ate) return null;
    lista.push({ tipo: ascii(b, i + 4, 4), inicio: i + cabeca, fim: i + tamanho });
    i += tamanho;
  }
  return lista;
}

/** Duração (mvhd do moov) e se alguma faixa é de áudio (hdlr "soun"). null quando o vídeo não se lê. */
export function lerVideo(b: Uint8Array): { duracaoS: number; temSom: boolean } | null {
  const topo = caixas(b, 0, b.length);
  const moov = topo?.find((c) => c.tipo === "moov");
  if (!moov) return null;
  const dentro = caixas(b, moov.inicio, moov.fim);
  const mvhd = dentro?.find((c) => c.tipo === "mvhd");
  if (!dentro || !mvhd) return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const versao = b[mvhd.inicio];
  const precisa = versao === 1 ? 32 : 20;
  if (mvhd.fim - mvhd.inicio < precisa) return null;
  const escala = versao === 1 ? dv.getUint32(mvhd.inicio + 20) : dv.getUint32(mvhd.inicio + 12);
  const duracao = versao === 1 ? Number(dv.getBigUint64(mvhd.inicio + 24)) : dv.getUint32(mvhd.inicio + 16);
  if (!escala) return null;
  let temSom = false;
  for (const t of dentro.filter((c) => c.tipo === "trak")) {
    const mdia = caixas(b, t.inicio, t.fim)?.find((c) => c.tipo === "mdia");
    if (!mdia) return null;
    const hdlr = caixas(b, mdia.inicio, mdia.fim)?.find((c) => c.tipo === "hdlr");
    if (hdlr && hdlr.fim - hdlr.inicio >= 12 && ascii(b, hdlr.inicio + 8, 4) === "soun") temSom = true;
  }
  return { duracaoS: Math.round((duracao / escala) * 10) / 10, temSom };
}

export type Conferencia = { ok: true; duracaoS: number | null } | { ok: false; codigo: CodigoDeErro };

/** A conferência inteira, contra o que o pedido de envio declarou. */
export function conferirArquivo(declarado: { mime: string; bytes: number; sha256: string }, b: Uint8Array): Conferencia {
  const video = declarado.mime !== "image/jpeg";
  const maximo = video ? LIMITES.video.bytesMaximo : LIMITES.foto.bytesMaximo;
  if (b.length > maximo) return { ok: false, codigo: "arquivo_grande" };
  if (b.length !== declarado.bytes || !comecaComoOTipo(declarado.mime, b)) return { ok: false, codigo: "arquivo_invalido" };
  if (createHash("sha256").update(b).digest("hex") !== declarado.sha256) return { ok: false, codigo: "arquivo_invalido" };
  if (!video) return { ok: true, duracaoS: null };
  const v = lerVideo(b);
  if (!v || v.temSom || v.duracaoS <= 0 || v.duracaoS > LIMITES.video.duracaoMaximaS) return { ok: false, codigo: "arquivo_invalido" };
  return { ok: true, duracaoS: v.duracaoS };
}
