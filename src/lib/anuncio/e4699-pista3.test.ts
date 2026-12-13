/*
  Pista 3, mordida do #4699 (E1436, fatia central). Mutantes que sobreviviam às travas do PR:
   • R11 a linha do Premium com UMA área a subir usa o artigo certo de cada área ("a cozinha", "o sono", …);
   • C4 a contagem do padrão mínimo nunca diz "Faltam -N" (confirmadas acima do total fica sem falta).
  Roda: node --test src/lib/anuncio/e4699-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { AREAS, ROTULO_AREA, type Area } from "../../config/niveis.ts";
import { resumoDoNivelPasso4 } from "../niveis/resumo-passo4.ts";
import { textoContagemPadrao } from "./cadastro-e1436.ts";

const ARTIGO_ESPERADO: Record<Area, "o" | "a"> = {
  sono: "o", clima: "o", banho: "o", cozinha: "a", sala: "a", trabalho: "o", internet: "a", lavanderia: "a", ruido: "o",
};

test("P3-R11: o Premium com uma área só a subir usa o artigo daquela área", () => {
  for (const area of AREAS) {
    const porArea = Object.fromEntries(AREAS.map((a) => [a, a === area ? "conforto" : "premium"])) as Record<Area, "conforto" | "premium">;
    const r = resumoDoNivelPasso4({ nivel: "conforto", proximo: "premium", porArea, falta: [] });
    assert.equal(r.premium, `Para o Premium, todas as áreas têm de estar em Premium. Hoje falta ${ARTIGO_ESPERADO[area]} ${ROTULO_AREA[area].toLowerCase()} subir.`);
  }
});

test("P3-C4: confirmadas acima do total não dá falta negativa", () => {
  assert.equal(textoContagemPadrao(13, 12), "13 de 12 confirmadas.");
  assert.equal(textoContagemPadrao(12, 12), "12 de 12 confirmadas.");
});
