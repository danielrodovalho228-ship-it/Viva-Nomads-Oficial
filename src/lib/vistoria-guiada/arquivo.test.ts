/**
 * E1387 F2 — a conferência do arquivo na confirmação (contrato f2-servidor.2, §4 passo 3; regra 1): primeiros bytes
 * contra o tipo, sha-256, tamanho, e no vídeo a duração e a falta de faixa de áudio. Arquivos montados aqui, byte a byte.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { conferirArquivo, comecaComoOTipo, lerVideo } from "./arquivo.ts";

const u32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const txt = (s: string) => [...s].map((c) => c.charCodeAt(0));
const caixa = (tipo: string, ...corpo: number[][]) => {
  const dentro = corpo.flat();
  return [...u32(8 + dentro.length), ...txt(tipo), ...dentro];
};
const mvhd0 = (escala: number, duracao: number) => caixa("mvhd", [0, 0, 0, 0], u32(0), u32(0), u32(escala), u32(duracao), new Array(80).fill(0));
const mvhd1 = (escala: number, duracao: number) =>
  caixa("mvhd", [1, 0, 0, 0], u32(0), u32(0), u32(0), u32(0), u32(escala), u32(0), u32(duracao), new Array(80).fill(0));
const hdlr = (h: string) => caixa("hdlr", [0, 0, 0, 0], u32(0), txt(h), u32(0), u32(0), u32(0), [0]);
const trak = (h: string) => caixa("trak", caixa("tkhd", new Array(84).fill(0)), caixa("mdia", caixa("mdhd", new Array(24).fill(0)), hdlr(h)));
const ftyp = (marca: string) => caixa("ftyp", txt(marca), u32(0), txt("isom"));
const video = (o: { marca?: string; mvhd?: number[]; faixas?: string[]; mdatAntes?: boolean }) => {
  const moov = caixa("moov", o.mvhd ?? mvhd0(1000, 12_000), ...(o.faixas ?? ["vide"]).map(trak));
  const mdat = caixa("mdat", new Array(64).fill(7));
  return new Uint8Array([...ftyp(o.marca ?? "isom"), ...(o.mdatAntes === false ? moov : mdat), ...(o.mdatAntes === false ? mdat : moov)]);
};
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, ...txt("JFIF"), 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xd9]);
const sha = (b: Uint8Array) => createHash("sha256").update(b).digest("hex");

test("primeiros bytes: jpeg FF D8 FF; mp4/mov com ftyp", () => {
  assert.equal(comecaComoOTipo("image/jpeg", JPEG), true);
  assert.equal(comecaComoOTipo("image/jpeg", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0, 0, 0, 0])), false, "png não é jpeg");
  assert.equal(comecaComoOTipo("video/mp4", video({})), true);
  assert.equal(comecaComoOTipo("video/quicktime", video({ marca: "qt  " })), true);
  assert.equal(comecaComoOTipo("video/mp4", JPEG), false);
  assert.equal(comecaComoOTipo("image/jpeg", video({})), false);
  assert.equal(comecaComoOTipo("image/gif", JPEG), false, "tipo fora da lista");
  assert.equal(comecaComoOTipo("image/jpeg", new Uint8Array([0xff, 0xd8])), false, "curto demais");
  assert.equal(comecaComoOTipo("image/jpeg", new Uint8Array([0xff, 0xd8, 0x00, 0xe0, 0, 0])), false, "o terceiro byte também conta");
});

test("vídeo: duração pelo mvhd (v0 e v1), com o moov antes ou depois do mdat", () => {
  assert.deepEqual(lerVideo(video({})), { duracaoS: 12, temSom: false });
  assert.deepEqual(lerVideo(video({ mvhd: mvhd1(600, 600 * 45), mdatAntes: false })), { duracaoS: 45, temSom: false });
  assert.deepEqual(lerVideo(video({ mvhd: mvhd0(90000, 90000 * 61) })), { duracaoS: 61, temSom: false });
});

test("vídeo: faixa de áudio é som (soun), em qualquer faixa", () => {
  assert.equal(lerVideo(video({ faixas: ["vide", "soun"] }))?.temSom, true);
  assert.equal(lerVideo(video({ faixas: ["soun", "vide"] }))?.temSom, true);
  assert.equal(lerVideo(video({ faixas: ["vide", "meta"] }))?.temSom, false);
});

test("vídeo torto: sem moov, caixa cortada ou escala zero → null", () => {
  assert.equal(lerVideo(new Uint8Array([...ftyp("isom"), ...caixa("mdat", [1, 2, 3])])), null);
  assert.equal(lerVideo(video({}).slice(0, 40)), null);
  assert.equal(lerVideo(video({ mvhd: mvhd0(0, 10) })), null);
  assert.equal(lerVideo(new Uint8Array([0, 0, 0, 4, 1, 2])), null);
});

test("conferirArquivo: o que passa e cada recusa (regra 1: falha apaga e recusa)", () => {
  const v = video({});
  assert.deepEqual(conferirArquivo({ mime: "image/jpeg", bytes: JPEG.length, sha256: sha(JPEG) }, JPEG), { ok: true, duracaoS: null });
  assert.deepEqual(conferirArquivo({ mime: "video/mp4", bytes: v.length, sha256: sha(v) }, v), { ok: true, duracaoS: 12 });
  assert.deepEqual(conferirArquivo({ mime: "image/jpeg", bytes: JPEG.length + 1, sha256: sha(JPEG) }, JPEG), { ok: false, codigo: "arquivo_invalido" });
  assert.deepEqual(conferirArquivo({ mime: "image/jpeg", bytes: JPEG.length, sha256: "0".repeat(64) }, JPEG), { ok: false, codigo: "arquivo_invalido" });
  assert.deepEqual(conferirArquivo({ mime: "video/mp4", bytes: JPEG.length, sha256: sha(JPEG) }, JPEG), { ok: false, codigo: "arquivo_invalido" });
  const comSom = video({ faixas: ["vide", "soun"] });
  assert.deepEqual(conferirArquivo({ mime: "video/mp4", bytes: comSom.length, sha256: sha(comSom) }, comSom), { ok: false, codigo: "arquivo_invalido" });
  const longo = video({ mvhd: mvhd0(1000, 60_500) });
  assert.deepEqual(conferirArquivo({ mime: "video/mp4", bytes: longo.length, sha256: sha(longo) }, longo), { ok: false, codigo: "arquivo_invalido" });
  const sessenta = video({ mvhd: mvhd0(1000, 60_000) });
  assert.deepEqual(conferirArquivo({ mime: "video/quicktime", bytes: sessenta.length, sha256: sha(sessenta) }, sessenta), { ok: true, duracaoS: 60 });
  const grande = new Uint8Array(15 * 1024 * 1024 + 1);
  grande.set([0xff, 0xd8, 0xff]);
  assert.deepEqual(conferirArquivo({ mime: "image/jpeg", bytes: grande.length, sha256: sha(grande) }, grande), { ok: false, codigo: "arquivo_grande" });
});
