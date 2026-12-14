/*
  Defeito do Gerente (prova ao vivo de 14/12, fatia 3 do E1454 / #4666): a nota do "O que há perto" prometia "a até
  2 km do imóvel" e o primeiro lugar em destaque era um hospital a 3,4 km. O mockup aprovado da página do anúncio
  (E1454) não promete raio e mostra lugares a 2,8 e 3,4 km no "pior cenário"; a nota "até 2 km" é do E1434 (Tela 3).
  Cura: o bloco continua a mostrar o que existe e a frase diz o raio REAL do que mostra — "a até 2 km" quando tudo
  cabe nos 2 km (o texto aprovado do E1434), o maior raio mostrado quando passa disso.
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fraseDoRaio, type ItemPerto } from "./proximidades.ts";

const item = (distanciaM: number, nome = "X"): ItemPerto => ({ categoria: "saude", tipo: "hospital", nome, texto: "", distanciaM });

test("tudo dentro dos 2 km: o texto aprovado do E1434", () => {
  assert.equal(fraseDoRaio([item(300), item(1900), item(2000)]), "Estas são as referências a até 2 km do imóvel.");
});

test("um lugar a 3,4 km: a frase diz 3,4 km, nunca 2 km (o caso da prova ao vivo)", () => {
  const f = fraseDoRaio([item(3400, "Hospital Santa Mônica"), item(800)]);
  assert.equal(f, "Estas são as referências a até 3,4 km do imóvel.");
  assert.doesNotMatch(f, /até 2 km/);
});

test("arredonda como a distância de cada linha (nunca promete menos do que a linha mostra)", () => {
  assert.equal(fraseDoRaio([item(2049)]), "Estas são as referências a até 2 km do imóvel.");
  assert.equal(fraseDoRaio([item(2051)]), "Estas são as referências a até 2,1 km do imóvel.");
  assert.equal(fraseDoRaio([item(5000)]), "Estas são as referências a até 5 km do imóvel.");
});

test("lugar sem distância (indicado à mão só com endereço) não mexe no raio", () => {
  assert.equal(fraseDoRaio([item(Number.POSITIVE_INFINITY), item(700)]), "Estas são as referências a até 2 km do imóvel.");
});

test("a página mede a frase pelos MESMOS lugares que mostra (os públicos), sem o raio escrito à mão", () => {
  const src = readFileSync(new URL("../../components/property/location-nearby.tsx", import.meta.url), "utf8");
  assert.match(src, /\{fraseDoRaio\(proximities\)\}/);
  assert.doesNotMatch(src, /referências a até 2 km do imóvel/);
});
