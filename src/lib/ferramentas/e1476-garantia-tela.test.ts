/*
  E1476 (Pista 4, ronda 6 sobre a F0, tela 17 "Garantia locatícia"): as regras da caução À VISTA (Valor · Teto · Onde
  fica · Devolução) e o cartão Seguro-fiança, por cima da lista; não escondidas em "Como funciona a caução" (que fica,
  com a frase inteira da regra). O texto regulado vence o mockup: a caução nunca "guardada na Viva" — o morador paga
  direto ao proprietário.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REGRAS_CAUCAO_VISIVEIS, NOTA_CAUCAO, SEGURO_FIANCA } from "./garantia-tela.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { CAUCAO_FRASE } from "../faixas.ts";

const ler = (p: string) => readFileSync(p, "utf8");

test("G1 as quatro regras da caução, à vista, pela fonte única da regra", () => {
  assert.deepEqual(REGRAS_CAUCAO_VISIVEIS.map((r) => r.rotulo), ["Valor", "Teto", "Onde fica", "Devolução"]);
  assert.equal(REGRAS_CAUCAO_VISIVEIS[0].valor, "50% do aluguel da estadia");
  assert.equal(REGRAS_CAUCAO_VISIVEIS[1].valor, "3 meses de aluguel");
  // ASSERÇÃO ALTERADA (decisão do coordenador, ronda do Gerente de 14/12: a caução diz a verdade de hoje por uma só constante, CAUCAO_FRASE): antes "Paga direto a você".
  assert.equal(REGRAS_CAUCAO_VISIVEIS[2].valor, CAUCAO_FRASE);
  // ASSERÇÃO ALTERADA (ao trazer a main: "Vistoria em tudo", decisão do Daniel de 13/12, guarda e4735): a conferência de
  // saída chama-se vistoria de saída.
  assert.equal(REGRAS_CAUCAO_VISIVEIS[3].valor, "Depois da vistoria de saída");
  assert.match(NOTA_CAUCAO, /só do que a vistoria de saída provar/);
});

test("G2 o dinheiro no texto: nunca 'guardada na Viva' nem 'entra na Viva'", () => {
  const tudo = [...REGRAS_CAUCAO_VISIVEIS.map((r) => r.valor), NOTA_CAUCAO, SEGURO_FIANCA.texto].join(" ");
  assert.doesNotMatch(tudo, /guardad[ao]s? na Viva|entra na Viva|na plataforma/i);
});

test("G3 o cartão Seguro-fiança: sem caução quando é a garantia, e em estruturação", () => {
  assert.equal(SEGURO_FIANCA.titulo, "Seguro-fiança");
  assert.match(SEGURO_FIANCA.texto, /não há caução/);
  assert.match(SEGURO_FIANCA.texto, /em estruturação/);
});

test("G4 a página: os dois cartões por cima, e 'Como funciona a caução' continua", () => {
  const t = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/garantias/garantias-client.tsx"));
  assert.match(t, /data-testid="garantia-regras-caucao"/);
  assert.match(t, /REGRAS_CAUCAO_VISIVEIS\.map\(/);
  assert.match(t, /data-testid="garantia-seguro-fianca"/);
  assert.match(t, /\{SEGURO_FIANCA\.texto\}/);
  assert.match(t, /data-testid="caucao-como-funciona"/);
  assert.ok(t.indexOf('data-testid="garantia-regras-caucao"') < t.indexOf("<EmptyState"), "as regras vêm antes do estado vazio");
});
