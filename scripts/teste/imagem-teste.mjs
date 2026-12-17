/*
  Um PNG verdadeiro para as fotos das provas da estadia curta (semente e exercício da saída): RGB de 8 bits, com um
  degradê que muda com o tom (fotos diferentes entre si). O servidor do produto abre-o e re-codifica-o como uma foto.
*/
import { crc32, deflateSync } from "node:zlib";

function bloco(tipo, dados) {
  const t = Buffer.from(tipo, "ascii");
  const tam = Buffer.alloc(4);
  tam.writeUInt32BE(dados.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, dados])) >>> 0);
  return Buffer.concat([tam, t, dados, crc]);
}

/** PNG de largura × altura; o tom (1, 2, 3…) muda as cores. */
export function pngDeTeste(largura, altura, tom = 1) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(largura, 0);
  ihdr.writeUInt32BE(altura, 4);
  ihdr[8] = 8; // bits por canal
  ihdr[9] = 2; // RGB
  const linha = 1 + largura * 3;
  const cru = Buffer.alloc(linha * altura);
  for (let y = 0; y < altura; y++) {
    cru[y * linha] = 0; // sem filtro
    for (let x = 0; x < largura; x++) {
      const o = y * linha + 1 + x * 3;
      cru[o] = (x * 255 / largura + tom * 60) & 255;
      cru[o + 1] = (y * 255 / altura + tom * 30) & 255;
      cru[o + 2] = ((x + y) * 128 / (largura + altura) + tom * 90) & 255;
    }
  }
  const assinatura = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  return Buffer.concat([assinatura, bloco("IHDR", ihdr), bloco("IDAT", deflateSync(cru)), bloco("IEND", Buffer.alloc(0))]);
}
