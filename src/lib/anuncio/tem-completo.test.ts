/* Roda: node --test src/lib/anuncio/tem-completo.test.ts — E191 (o "Tem" do anúncio é a mesma lista do diálogo). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { agruparComodidades, comodidadesPrincipais } from "./comodidades.ts";
import type { Property } from "../types.ts";

test("ube-006 (7 comodidades): o diálogo tem 7 e o resumo de 6 deixava 'Vaga de garagem' de fora", () => {
  const p = { amenities: ["Mobiliado completo", "Ar-condicionado", "Máquina de lavar", "Cozinha equipada", "Smart TV", "Wi-Fi", "Vaga de garagem"], propertyType: "apartamento" } as unknown as Property;
  const a = agruparComodidades(p);
  assert.equal(a.total, 7);
  assert.ok(!comodidadesPrincipais(a).includes("Vaga de garagem"));
  assert.ok(a.grupos.flatMap((g) => g.items).includes("Vaga de garagem"));
});

// Asserção alterada (E1454 fatia 2, 12/12): o mockup aprovado põe "Ver tudo o que tem" também com o "Não tem" ao lado
// (num imóvel completo a lista é longa). O "Tem" mostra as principais e a lista completa (a mesma, agrupada) abre ali
// mesmo no botão; nenhuma comodidade some: "Vaga de garagem" está na lista completa (prova de render na
// src/components/property/e1454-fatia2.render.test.ts, G4).
test("com 'Tem' × 'Não tem', o 'Tem' mostra as principais e abre a lista completa no botão", () => {
  const tela = readFileSync("src/components/property/amenities-grid.tsx", "utf8");
  assert.match(tela, /const principais = comodidadesPrincipais\(\{ \.\.\.agrupadas, grupos: blocos\.imovel \}\);/);
  assert.match(tela, /<AbreFecha[\s\S]*?titulo="Ver tudo o que tem"[\s\S]*?blocos\.imovel\.map\(\(g\) =>/);
});
