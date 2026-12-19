/**
 * E1387 F2 — os corpos das gravações (contrato f2-servidor.2, §1 passo 5 e §4–§5): o que entra, o que é pedido_invalido
 * e o que é cerca. Puro.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  chaveDeIdempotencia,
  lerConferenciaDoItem,
  lerCorpoVazio,
  lerEnvioDeMidia,
  lerLocalizacao,
  lerMarca,
  lerNaoVistoriado,
  lerRespostaDoComodo,
  lerRespostaDaSugestao,
  temCoordenada,
} from "./pedidos.ts";

const H = "2026-12-18T10:00:00.000Z";
const SHA = "a".repeat(64);
const FOTO = {
  finalidade: "captura", tipo: "foto", origem: "camera-do-app", mime: "image/jpeg", bytes: 2048, sha256: SHA,
  comodoId: "fachada", itemId: null, vaga: "Fachada inteira", divergenciaId: null, tiradaEm: H, dentroDoRaio: true,
  precisaoM: 12, duracaoS: null, substitui: null,
};
const VIDEO = { ...FOTO, tipo: "video", som: false, mime: "video/mp4", bytes: 5_000_000, duracaoS: 12, vaga: null, itemId: "torneira" };

test("Idempotency-Key: só UUID v4", () => {
  assert.equal(chaveDeIdempotencia("3f2b8c1e-9d4a-4b7e-8f21-0c5d6e7f8a9b"), "3f2b8c1e-9d4a-4b7e-8f21-0c5d6e7f8a9b");
  assert.equal(chaveDeIdempotencia("3F2B8C1E-9D4A-4B7E-8F21-0C5D6E7F8A9B"), "3f2b8c1e-9d4a-4b7e-8f21-0c5d6e7f8a9b");
  assert.equal(chaveDeIdempotencia(null), null);
  assert.equal(chaveDeIdempotencia(""), null);
  assert.equal(chaveDeIdempotencia("3f2b8c1e-9d4a-1b7e-8f21-0c5d6e7f8a9b"), null, "v1 não");
  assert.equal(chaveDeIdempotencia("3f2b8c1e-9d4a-4b7e-cf21-0c5d6e7f8a9b"), null, "variante errada");
});

test("cerca: coordenada em qualquer chave, a qualquer profundidade", () => {
  assert.equal(temCoordenada({ dentroDoRaio: true }), false);
  for (const k of ["lat", "lng", "lon", "latitude", "longitude", "coords", "coordenadas", "Latitude", "posicao", "position"]) {
    assert.equal(temCoordenada({ a: { b: [{ [k]: 1 }] } }), true, k);
  }
  assert.equal(lerLocalizacao({ dentroDoRaio: true, precisaoM: 5, medidaEm: H, lat: -15.7 }).codigo, "cerca");
  assert.equal(lerMarca({ modo: "observado", estado: "OK", nota: null, tocadoEm: H, local: { lng: 1 } }).codigo, "cerca");
});

test("localização: só dentro/fora, precisão inteira ≥ 0 ou null, hora ISO", () => {
  assert.deepEqual(lerLocalizacao({ dentroDoRaio: false, precisaoM: null, medidaEm: H }), {
    ok: true, valor: { dentroDoRaio: false, precisaoM: null, medidaEm: H },
  });
  for (const mau of [
    {}, null, [], "x",
    { dentroDoRaio: "sim", precisaoM: 1, medidaEm: H },
    { dentroDoRaio: true, precisaoM: -1, medidaEm: H },
    { dentroDoRaio: true, precisaoM: 1.5, medidaEm: H },
    { dentroDoRaio: true, precisaoM: 1, medidaEm: "ontem" },
    { dentroDoRaio: true, precisaoM: 1 },
  ]) assert.equal(lerLocalizacao(mau).codigo, "pedido_invalido", JSON.stringify(mau));
});

test("envio de mídia: foto e vídeo válidos; a grafia antiga só se normaliza na leitura, nunca numa gravação nova (regra 5)", () => {
  const f = lerEnvioDeMidia(FOTO);
  assert.equal(f.ok, true);
  assert.equal(f.ok && f.valor.origem, "camera-do-app");
  const v = lerEnvioDeMidia(VIDEO);
  assert.equal(v.ok && v.valor.som, false);
  assert.equal(lerEnvioDeMidia({ ...FOTO, origem: "camera-da-app" }).codigo, "cerca");
});

test("envio de mídia: cercas (origem, som, coordenada)", () => {
  assert.equal(lerEnvioDeMidia({ ...FOTO, origem: "galeria" }).codigo, "cerca");
  assert.equal(lerEnvioDeMidia({ ...FOTO, origem: undefined }).codigo, "cerca");
  assert.equal(lerEnvioDeMidia({ ...VIDEO, som: true }).codigo, "cerca");
  assert.equal(lerEnvioDeMidia({ ...VIDEO, som: undefined }).codigo, "cerca");
  assert.equal(lerEnvioDeMidia({ ...FOTO, latitude: 1 }).codigo, "cerca");
});

test("envio de mídia: tipo, tamanho e duração", () => {
  assert.equal(lerEnvioDeMidia({ ...FOTO, mime: "image/png" }).codigo, "arquivo_invalido");
  assert.equal(lerEnvioDeMidia({ ...FOTO, mime: "video/mp4" }).codigo, "arquivo_invalido");
  assert.equal(lerEnvioDeMidia({ ...VIDEO, mime: "image/jpeg" }).codigo, "arquivo_invalido");
  assert.equal(lerEnvioDeMidia({ ...FOTO, bytes: 15 * 1024 * 1024 }).ok, true);
  assert.equal(lerEnvioDeMidia({ ...FOTO, bytes: 15 * 1024 * 1024 + 1 }).codigo, "arquivo_grande");
  assert.equal(lerEnvioDeMidia({ ...VIDEO, bytes: 100 * 1024 * 1024 + 1 }).codigo, "arquivo_grande");
  assert.equal(lerEnvioDeMidia({ ...VIDEO, duracaoS: 60 }).ok, true);
  assert.equal(lerEnvioDeMidia({ ...VIDEO, duracaoS: 61 }).codigo, "arquivo_invalido");
  assert.equal(lerEnvioDeMidia({ ...VIDEO, duracaoS: null }).codigo, "pedido_invalido");
  assert.equal(lerEnvioDeMidia({ ...FOTO, duracaoS: 3 }).codigo, "pedido_invalido");
  assert.equal(lerEnvioDeMidia({ ...FOTO, som: false }).codigo, "pedido_invalido");
});

test("envio de mídia: campos tortos são pedido_invalido", () => {
  for (const [k, val] of [
    ["finalidade", "outra"], ["tipo", "audio"], ["bytes", 0], ["bytes", 1.5], ["sha256", "A".repeat(64)], ["sha256", "a".repeat(63)],
    ["comodoId", "../x"], ["comodoId", null], ["itemId", "a/b"], ["vaga", ""], ["vaga", "x".repeat(121)], ["divergenciaId", "nao-uuid"],
    ["substitui", "nao-uuid"], ["tiradaEm", "x"], ["dentroDoRaio", null], ["precisaoM", -2],
  ] as const) {
    assert.equal(lerEnvioDeMidia({ ...FOTO, [k]: val }).codigo, "pedido_invalido", `${k}=${String(val)}`);
  }
});

test("marca: estado null desfaz; nota até 280; modo e hora", () => {
  assert.deepEqual(lerMarca({ modo: "testado", estado: null, nota: null, tocadoEm: H }), {
    ok: true, valor: { modo: "testado", estado: null, nota: null, tocadoEm: H },
  });
  assert.equal(lerMarca({ modo: "observado", estado: "Dano", nota: "x".repeat(280), tocadoEm: H }).ok, true);
  assert.equal(lerMarca({ modo: "observado", estado: "Dano", nota: "x".repeat(281), tocadoEm: H }).codigo, "pedido_invalido");
  assert.equal(lerMarca({ modo: "observado", estado: "Quebrado", nota: null, tocadoEm: H }).codigo, "pedido_invalido");
  assert.equal(lerMarca({ modo: "olhado", estado: "OK", nota: null, tocadoEm: H }).codigo, "pedido_invalido");
  assert.equal(lerMarca({ modo: "observado", estado: "OK", nota: "   ", tocadoEm: H }).ok && "ok", "ok");
  const vazia = lerMarca({ modo: "observado", estado: "OK", nota: "   ", tocadoEm: H });
  assert.equal(vazia.ok && vazia.valor.nota, null, "nota só de espaços vira null");
});

test("resposta da sugestão: corrigir exige correcao", () => {
  assert.equal(lerRespostaDaSugestao({ resposta: "confirmar", correcao: null, tocadoEm: H }).ok, true);
  assert.equal(lerRespostaDaSugestao({ resposta: "corrigir", correcao: null, tocadoEm: H }).codigo, "pedido_invalido");
  assert.equal(lerRespostaDaSugestao({ resposta: "corrigir", correcao: "Pia com mancha", tocadoEm: H }).ok, true);
  assert.equal(lerRespostaDaSugestao({ resposta: "apagar", correcao: null, tocadoEm: H }).codigo, "pedido_invalido");
});

test("conferência do item: contestado exige nota; foto é UUID", () => {
  assert.equal(lerConferenciaDoItem({ estado: "aceito", nota: null, fotoMidiaId: null, tocadoEm: H }).ok, true);
  assert.equal(lerConferenciaDoItem({ estado: "contestado", nota: null, fotoMidiaId: null, tocadoEm: H }).codigo, "pedido_invalido");
  assert.equal(
    lerConferenciaDoItem({ estado: "contestado", nota: "Risco no tampo", fotoMidiaId: "3f2b8c1e-9d4a-4b7e-8f21-0c5d6e7f8a9b", tocadoEm: H }).ok,
    true,
  );
  assert.equal(lerConferenciaDoItem({ estado: "contestado", nota: "x", fotoMidiaId: "foto", tocadoEm: H }).codigo, "pedido_invalido");
  assert.equal(lerConferenciaDoItem({ estado: "talvez", nota: null, fotoMidiaId: null, tocadoEm: H }).codigo, "pedido_invalido");
});

test("corpo vazio: nada, {} ou só espaços", () => {
  assert.equal(lerCorpoVazio("").ok, true);
  assert.equal(lerCorpoVazio("  ").ok, true);
  assert.equal(lerCorpoVazio("{}").ok, true);
  assert.equal(lerCorpoVazio('{"x":1}').codigo, "pedido_invalido");
  assert.equal(lerCorpoVazio('{"lat":1}').codigo, "cerca");
  assert.equal(lerCorpoVazio("{").codigo, "pedido_invalido");
});

// ── f2-servidor.5 (§61): o motivo do cômodo não vistoriado passa pelos filtros das mensagens ──

test(".5 lerNaoVistoriado: motivo de 1 a 280; null desfaz; contato mascarado; CPF e RG recusados; coordenada é cerca", () => {
  assert.deepEqual(lerNaoVistoriado({ motivo: "  Quarto trancado pelo dono  " }), { ok: true, valor: { motivo: "Quarto trancado pelo dono" } });
  assert.deepEqual(lerNaoVistoriado({ motivo: null }), { ok: true, valor: { motivo: null } });
  for (const mau of ["", "   ", 7, undefined, "x".repeat(281)]) {
    assert.deepEqual(lerNaoVistoriado({ motivo: mau }), { ok: false, codigo: "pedido_invalido" }, String(mau));
  }
  assert.deepEqual(lerNaoVistoriado({}), { ok: false, codigo: "pedido_invalido" }, "sem motivo: inválido (null é que desfaz)");
  assert.equal(lerNaoVistoriado({ motivo: "x".repeat(280) }).ok, true);
  const contato = lerNaoVistoriado({ motivo: "Chave com o zelador, liga 34 99876-5432 ou zelador@exemplo.com" });
  assert.ok(contato.ok);
  assert.ok(contato.ok && contato.valor.motivo && !/99876|zelador@/.test(contato.valor.motivo), "o contato sai mascarado");
  assert.ok(contato.ok && contato.valor.motivo?.includes("[contato protegido]"));
  for (const doc of ["O dono, CPF 111.444.777-35, levou a chave", "RG 12.345.678-9 do zelador"]) {
    assert.deepEqual(lerNaoVistoriado({ motivo: doc }), { ok: false, codigo: "pedido_invalido" }, doc);
  }
  assert.deepEqual(lerNaoVistoriado({ motivo: "Trancado", lat: -18.9 }), { ok: false, codigo: "cerca" });
  assert.deepEqual(lerNaoVistoriado(["Trancado"]), { ok: false, codigo: "pedido_invalido" });
});

// ── f2-servidor.6 (§63): a resposta da conferência ao cômodo marcado ──

test(".6 lerRespostaDoComodo: aceito sem motivo; contestado exige motivo (1–280, filtros das mensagens); coordenada é cerca", () => {
  assert.deepEqual(lerRespostaDoComodo({ resposta: "aceito", motivo: null, tocadoEm: H }), { ok: true, valor: { resposta: "aceito", motivo: null, tocadoEm: H } });
  assert.deepEqual(lerRespostaDoComodo({ resposta: "aceito", motivo: "ignorado", tocadoEm: H }), { ok: true, valor: { resposta: "aceito", motivo: null, tocadoEm: H } }, "aceito não guarda motivo");
  assert.deepEqual(lerRespostaDoComodo({ resposta: "contestado", motivo: " Não estava trancado ", tocadoEm: H }), { ok: true, valor: { resposta: "contestado", motivo: "Não estava trancado", tocadoEm: H } });
  for (const mau of [null, "", "   ", 3, "x".repeat(281)]) {
    assert.deepEqual(lerRespostaDoComodo({ resposta: "contestado", motivo: mau, tocadoEm: H }), { ok: false, codigo: "pedido_invalido" }, `contestar sem motivo válido: ${String(mau)}`);
  }
  assert.deepEqual(lerRespostaDoComodo({ resposta: "contestado", motivo: "CPF 111.444.777-35 do dono", tocadoEm: H }), { ok: false, codigo: "pedido_invalido" });
  const c = lerRespostaDoComodo({ resposta: "contestado", motivo: "Liga 34 99876-5432", tocadoEm: H });
  assert.ok(c.ok && c.valor.motivo?.includes("[contato protegido]") && !c.valor.motivo.includes("99876"));
  for (const mau of ["aberto", "OK", null]) {
    for (const motivo of [null, "Não estava trancado"]) {
      assert.deepEqual(lerRespostaDoComodo({ resposta: mau, motivo, tocadoEm: H }), { ok: false, codigo: "pedido_invalido" }, `${String(mau)} / ${String(motivo)}`);
    }
  }
  assert.deepEqual(lerRespostaDoComodo({ resposta: "aceito", motivo: null, tocadoEm: "ontem" }), { ok: false, codigo: "pedido_invalido" });
  assert.deepEqual(lerRespostaDoComodo({ resposta: "aceito", motivo: null, tocadoEm: H, lng: 1 }), { ok: false, codigo: "cerca" });
});

test("§68 B: a nota da marca, a nota da conferência e a correção da sugestão passam pelos filtros das mensagens na rota (contato mascarado, CPF e RG recusados)", () => {
  const FONE = "Chave com o zelador 34 99876-5432";
  const CPF = "O dono, CPF 111.444.777-35, tem a chave";
  const sem = (t: string | null | undefined) => typeof t === "string" && t.includes("[contato protegido]") && !t.includes("99876");
  const m = lerMarca({ modo: "observado", estado: "Dano", nota: FONE, tocadoEm: H });
  assert.ok(m.ok && sem(m.valor.nota), "marca: contato mascarado");
  assert.deepEqual(lerMarca({ modo: "observado", estado: "Dano", nota: CPF, tocadoEm: H }), { ok: false, codigo: "pedido_invalido" });
  const c = lerConferenciaDoItem({ estado: "contestado", nota: FONE, fotoMidiaId: null, tocadoEm: H });
  assert.ok(c.ok && sem(c.valor.nota), "conferência: contato mascarado");
  assert.deepEqual(lerConferenciaDoItem({ estado: "contestado", nota: CPF, fotoMidiaId: null, tocadoEm: H }), { ok: false, codigo: "pedido_invalido" });
  const s = lerRespostaDaSugestao({ resposta: "corrigir", correcao: FONE, tocadoEm: H });
  assert.ok(s.ok && sem(s.valor.correcao), "sugestão: contato mascarado");
  assert.deepEqual(lerRespostaDaSugestao({ resposta: "corrigir", correcao: CPF, tocadoEm: H }), { ok: false, codigo: "pedido_invalido" });
  // O tamanho conta depois do filtro; o texto limpo passa igual; vazio continua a ser null.
  const longo = `${"x".repeat(265)} 34 99876-5432`; // 279 antes do filtro, 285 depois: recusado, como a base exige
  assert.equal(longo.length, 279);
  assert.deepEqual(lerMarca({ modo: "observado", estado: "Dano", nota: longo, tocadoEm: H }), { ok: false, codigo: "pedido_invalido" });
  const limpo = lerMarca({ modo: "observado", estado: "OK", nota: " Risco no canto, CEP 38400-000 ", tocadoEm: H });
  assert.ok(limpo.ok && limpo.valor.nota === "Risco no canto, CEP 38400-000");
  const vazio = lerMarca({ modo: "observado", estado: "OK", nota: "   ", tocadoEm: H });
  assert.ok(vazio.ok && vazio.valor.nota === null);
});
