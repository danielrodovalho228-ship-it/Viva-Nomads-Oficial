/*
  E1476 (Pista 4, ronda 6 sobre a F0, tela 17 "Garantia locatícia"): as regras da caução À VISTA (Valor · Teto · Onde
  fica · Devolução) e o cartão Seguro-fiança, por cima da lista; não escondidas em "Como funciona a caução" (que fica,
  com a frase inteira da regra). Decisão do Gerente (ronda de 14/12): "Onde fica" diz a frase única da caução, a da
  tela 16 ("Guardada na Viva").
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { REGRAS_CAUCAO_VISIVEIS, NOTA_CAUCAO, SEGURO_FIANCA } from "./garantia-tela.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");

test("G1 as quatro regras da caução, à vista, pela fonte única da regra", () => {
  assert.deepEqual(REGRAS_CAUCAO_VISIVEIS.map((r) => r.rotulo), ["Valor", "Teto", "Onde fica", "Devolução"]);
  assert.equal(REGRAS_CAUCAO_VISIVEIS[0].valor, "50% do aluguel da estadia");
  assert.equal(REGRAS_CAUCAO_VISIVEIS[1].valor, "3 meses de aluguel");
  // ASSERÇÃO ALTERADA (decisão do Gerente, ronda de 14/12: a frase única da caução é a da tela 16, "Guardada na Viva").
  assert.equal(REGRAS_CAUCAO_VISIVEIS[2].valor, "Guardada na Viva");
  assert.equal(REGRAS_CAUCAO_VISIVEIS[3].valor, "Depois da conferência de saída");
  assert.match(NOTA_CAUCAO, /só do que a conferência de saída provar/);
});

// ASSERÇÃO ALTERADA (decisão do Gerente, ronda de 14/12: a frase única da caução é a da tela 16, "Guardada na Viva"): "Guardada na Viva" sai da lista proibida; "entra na Viva" e "na plataforma" continuam.
test("G2 o dinheiro no texto: a frase única da caução, e nunca 'entra na Viva'", () => {
  const tudo = [...REGRAS_CAUCAO_VISIVEIS.map((r) => r.valor), NOTA_CAUCAO, SEGURO_FIANCA.texto].join(" ");
  assert.doesNotMatch(tudo, /entra na Viva|na plataforma/i);
  assert.equal(tudo.match(/Guardada na Viva/g)?.length, 1);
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
