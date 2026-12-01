/*
  E1277 — o número de um documento da plataforma (REC-2026-000123) aparecia mascarado no chamado: a guarda de contactos
  (guardContactInfo, aplicada na escrita) lia "2026-000123" como telefone. A excepção é ESTREITA, no molde da protecção
  dos UUID: só o formato exacto do número que proximo_numero_documento gera — um prefixo de contador (PREFIXOS, a fonte
  única), hífen, ano de 4 dígitos, hífen, 6 dígitos, com fronteira de palavra dos dois lados. Só daqui para a frente.
  Roda: node --test src/lib/messages/e1277-numero-documento.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { guardContactInfo } from "./contact-guard.ts";
import { PREFIXOS } from "../fiscal/prefixos.ts";

const PREFIXOS_DE_CONTADOR = Object.entries(PREFIXOS)
  .filter(([, r]) => typeof r.numeracao === "object")
  .map(([p]) => p);

test("o número do recibo passa inteiro (e a mensagem não conta como mascarada)", () => {
  const r = guardContactInfo("Peço a anulação do recibo REC-2026-000123.");
  assert.equal(r.text, "Peço a anulação do recibo REC-2026-000123.");
  assert.equal(r.masked, false);
});

test("CAU- e DEV- (e todos os prefixos de contador) no mesmo formato passam inteiros", () => {
  assert.ok(PREFIXOS_DE_CONTADOR.includes("REC") && PREFIXOS_DE_CONTADOR.includes("CAU") && PREFIXOS_DE_CONTADOR.includes("DEV"));
  for (const p of PREFIXOS_DE_CONTADOR) {
    const n = `${p}-2026-004512`;
    assert.equal(guardContactInfo(`documento ${n} anexo`).text, `documento ${n} anexo`, p);
  }
  assert.equal(guardContactInfo("CAU-2026-000045 e DEV-2026-000007").text, "CAU-2026-000045 e DEV-2026-000007");
});

test("um telefone disfarçado de número de documento continua mascarado", () => {
  for (const t of ["REC-11987654321", "REC-2026-11987654321", "REC-2026-0001234567", "ABC-2026-000123", "XREC-2026-000123"]) {
    const r = guardContactInfo(t);
    assert.notEqual(r.text, t, t);
    assert.equal(r.masked, true, t);
  }
});

// Apertado depois do produto (mutante "todos os prefixos" sobrevivia): só os prefixos de CONTADOR têm o formato exacto.
test("um prefixo que não é de contador (ORC, VN-CT, VN-SV) no mesmo formato não ganha a excepção", () => {
  const fora = Object.entries(PREFIXOS).filter(([, r]) => r.numeracao === "proprio").map(([p]) => p);
  assert.ok(fora.includes("ORC"));
  for (const p of fora) {
    const t = `${p}-2026-000123`;
    const r = guardContactInfo(t);
    assert.notEqual(r.text, t, p);
    assert.equal(r.masked, true, p);
  }
});

test("os telefones continuam mascarados, também ao lado de um número de documento", () => {
  for (const t of ["(11) 98765-4321", "11987654321", "+55 11 98765-4321"]) assert.equal(guardContactInfo(t).masked, true, t);
  const r = guardContactInfo("Recibo REC-2026-000123; o meu número é 11987654321");
  assert.match(r.text, /REC-2026-000123/);
  assert.doesNotMatch(r.text, /11987654321/);
  assert.equal(r.masked, true);
});

test("o UUID continua protegido como antes, ao lado de um número de documento", () => {
  const id = "3f2b6c1e-9a4d-4e7b-8c21-5d6e7f809a1b";
  assert.equal(guardContactInfo(`${id} REC-2026-000123`).text, `${id} REC-2026-000123`);
});

// Fecho da mordida da Pista 3 (cabeça 055bf2801, ORDEM-DUET 1573) — escrito a partir da descrição dela.
test("F-A — um telefone fixo no formato do número (REC-1134-567890) é mascarado: o ano da excepção é sempre 20xx", () => {
  for (const t of ["REC-1134-567890", "REC-1198-765432", "Liga para REC-1134-567890 hoje"]) {
    const r = guardContactInfo(t);
    assert.doesNotMatch(r.text, /1134-567890|1198-765432/, t);
    assert.equal(r.masked, true, t);
  }
  assert.equal(guardContactInfo("REC-2026-000123").text, "REC-2026-000123");
});

test("F-B — só a cauda de exactamente 6 dígitos ganha a excepção (7 dígitos não passa inteiro)", () => {
  for (const t of ["REC-2026-0001234", "REC-1198-7654321"]) {
    const r = guardContactInfo(t);
    assert.notEqual(r.text, t, t);
    assert.equal(r.masked, true, t);
  }
});

test("F-C — a guarda não escreve nenhum prefixo à mão: a lista deriva de PREFIXOS (fonte única)", async () => {
  const { readFileSync } = await import("node:fs");
  const { fonteSemComentarios } = await import("../fonte-sem-comentarios.ts");
  const fonte = fonteSemComentarios(readFileSync("src/lib/messages/contact-guard.ts", "utf8"));
  assert.match(fonte, /import \{ PREFIXOS \} from "\.\.\/fiscal\/prefixos\.ts";/);
  for (const p of PREFIXOS_DE_CONTADOR) assert.doesNotMatch(fonte, new RegExp(`\\b${p}\\b`), p);
});
