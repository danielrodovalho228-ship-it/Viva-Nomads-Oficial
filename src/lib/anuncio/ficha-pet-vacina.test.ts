// Minha conta F4 (E1464, mockup minha-conta, telas 16 e 17): peso, validade da carteira de vacinação e o estado da vacina.
// Roda: node --test --experimental-strip-types src/lib/anuncio/ficha-pet-vacina.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  DIAS_AVISO_VALIDADE,
  estadoVacinacao,
  linhaDoPet,
  mesAnoPet,
  validarPesoPet,
  validarValidadeCarteira,
  TEXTO_VALIDADE_PARA_O_DONO,
} from "./ficha-pet-vacina.ts";

const HOJE = "2026-12-13";

test("FV-1 carteira com validade longe: 'Vacinação em dia', com o mês e o ano", () => {
  const e = estadoVacinacao({ vacinasEmDia: true, temCarteira: true, validaAte: "2027-03-31", hoje: HOJE });
  assert.deepEqual(e, { chave: "valida", rotulo: "Vacinação em dia", detalhe: "Carteira válida até março de 2027", aviso: null, ok: true });
});

test("FV-2 a menos de 30 dias do fim: ainda em dia, com o aviso para atualizar a foto; o último dia ainda vale", () => {
  assert.equal(DIAS_AVISO_VALIDADE, 30);
  const e = estadoVacinacao({ vacinasEmDia: true, temCarteira: true, validaAte: "2027-01-12", hoje: HOJE });
  assert.equal(e.chave, "a_vencer");
  assert.equal(e.rotulo, "Vacinação em dia");
  assert.equal(e.detalhe, "Carteira válida até janeiro de 2027");
  assert.equal(e.aviso, "A validade da carteira está chegando ao fim. Atualize a foto da carteira.");
  assert.equal(e.ok, true);
  assert.equal(estadoVacinacao({ vacinasEmDia: true, temCarteira: true, validaAte: HOJE, hoje: HOJE }).chave, "a_vencer");
  // 30 dias certos ainda avisa; 31 já não.
  assert.equal(estadoVacinacao({ vacinasEmDia: true, temCarteira: true, validaAte: "2027-01-12", hoje: HOJE }).chave, "a_vencer");
  assert.equal(estadoVacinacao({ vacinasEmDia: true, temCarteira: true, validaAte: "2027-01-13", hoje: HOJE }).chave, "valida");
});

test("FV-3 validade passada: vencida, nunca 'em dia', mesmo com a declaração ligada", () => {
  const e = estadoVacinacao({ vacinasEmDia: true, temCarteira: true, validaAte: "2026-12-12", hoje: HOJE });
  assert.deepEqual(e, {
    chave: "vencida",
    rotulo: "Carteira vencida",
    detalhe: "A validade terminou em dezembro de 2026",
    aviso: "Envie a foto da carteira atualizada.",
    ok: false,
  });
});

test("FV-4 carteira sem validade, só a declaração, ou nada: nada se afirma além do que existe", () => {
  assert.deepEqual(estadoVacinacao({ vacinasEmDia: true, temCarteira: true, validaAte: null, hoje: HOJE }), {
    chave: "sem_validade", rotulo: "Carteira enviada", detalhe: "Validade não informada", aviso: "Informe até quando a carteira vale.", ok: false,
  });
  assert.deepEqual(estadoVacinacao({ vacinasEmDia: true, temCarteira: false, validaAte: null, hoje: HOJE }), {
    chave: "declarada", rotulo: "Vacinas em dia, segundo a ficha", detalhe: "Sem foto da carteira", aviso: "Envie a foto da carteira de vacinação.", ok: false,
  });
  assert.deepEqual(estadoVacinacao({ vacinasEmDia: false, temCarteira: false, validaAte: null, hoje: HOJE }), {
    chave: "pendente", rotulo: "Vacinas pendentes", detalhe: "Sem foto da carteira", aviso: null, ok: false,
  });
  // Validade sem carteira (dado órfão) não vale como carteira.
  assert.equal(estadoVacinacao({ vacinasEmDia: false, temCarteira: false, validaAte: "2027-03-31", hoje: HOJE }).chave, "pendente");
});

test("FV-5 a linha do pet: espécie, porte e peso (sem peso, sem o pedaço)", () => {
  assert.equal(linhaDoPet({ especie: "cao", porte: "P", pesoKg: 6 }), "Cão · porte pequeno · 6 kg");
  assert.equal(linhaDoPet({ especie: "gato", porte: "M", pesoKg: 4.5 }), "Gato · porte médio · 4,5 kg");
  assert.equal(linhaDoPet({ especie: "outro", porte: "G", pesoKg: null }), "Outro animal · porte grande");
});

test("FV-6 o peso: opcional, de 0,1 a 150 kg, uma casa decimal; vírgula aceita", () => {
  assert.deepEqual(validarPesoPet(""), { ok: true, pesoKg: null });
  assert.deepEqual(validarPesoPet(null), { ok: true, pesoKg: null });
  assert.deepEqual(validarPesoPet("6"), { ok: true, pesoKg: 6 });
  assert.deepEqual(validarPesoPet("4,5"), { ok: true, pesoKg: 4.5 });
  assert.deepEqual(validarPesoPet(12.34), { ok: true, pesoKg: 12.3 });
  for (const ruim of ["0", "-1", "150.1", "abc", "1e3", true]) assert.equal(validarPesoPet(ruim).ok, false, String(ruim));
  assert.deepEqual(validarPesoPet("150"), { ok: true, pesoKg: 150 });
});

test("FV-7 a validade da carteira: data real, de hoje para trás até 2 anos e para a frente até 3 anos; vazio limpa", () => {
  assert.deepEqual(validarValidadeCarteira("", HOJE), { ok: true, validaAte: null });
  assert.deepEqual(validarValidadeCarteira("2027-03-31", HOJE), { ok: true, validaAte: "2027-03-31" });
  assert.deepEqual(validarValidadeCarteira("2025-01-01", HOJE), { ok: true, validaAte: "2025-01-01" });
  for (const ruim of ["2027-02-30", "31/03/2027", "2024-12-12", "2029-12-14", 20270331]) {
    assert.equal(validarValidadeCarteira(ruim, HOJE).ok, false, String(ruim));
  }
  assert.equal(validarValidadeCarteira("2029-12-13", HOJE).ok, true);
});

test("FV-8 mês e ano por extenso, e o aviso do dono: a validade é informada pelo morador", () => {
  assert.equal(mesAnoPet("2027-03-31"), "março de 2027");
  assert.equal(mesAnoPet("lixo"), "");
  assert.equal(TEXTO_VALIDADE_PARA_O_DONO, "A validade é informada pelo morador. Confira na foto da carteira.");
});

test("FV-9 a ficha valida o peso junto (opcional); peso fora da faixa recusa a ficha", async () => {
  const { validarFichaPet } = await import("./ficha-pet.ts");
  const base = { nome: "Thor", especie: "cao", porte: "P", idadeAnos: 3, raca: "", castrado: true, vacinasEmDia: true, observacoes: "" };
  const a = validarFichaPet({ ...base, pesoKg: "6" });
  assert.ok(a.ok && a.ficha.pesoKg === 6);
  const b = validarFichaPet(base);
  assert.ok(b.ok && b.ficha.pesoKg === null);
  const c = validarFichaPet({ ...base, pesoKg: "200" });
  assert.deepEqual(c, { ok: false, error: "Peso em kg, de 0,1 a 150." });
});
