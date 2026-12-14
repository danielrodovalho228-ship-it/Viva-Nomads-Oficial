/*
  Pista 3, mordida do #4699 (E1436 fatia central). Mutantes que sobreviviam às travas do PR:
   • C5 com todas as fotos lidas, o progresso não diz "Estamos a terminar a última";
   • F2 três ou mais fotos suspeitas: "As fotos 1, 3 e 5" (vírgulas e o "e" só no fim);
   • N1 nível Essencial por uma área abaixo do Essencial e nenhuma área em Essencial: a frase não fica pendurada
     ("por causa das áreas de .");
   • N3 abaixo do Essencial não há "Como chegar ao Essencial" (o caminho é o padrão mínimo, dito na frase);
   • N7 listaPt de um item é o próprio item;
   • P5 a contagem do padrão mínimo conta só os itens da lista (uma chave antiga não faz "13 de 12");
   • K1/K2 o bloco do nível usa a área a área da MESMA entrada e o "falta" sem as fotos já sugeridas.
  Roda: node --test src/lib/anuncio/e4699-fatia-central-pista3.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { textoAnaliseFotos } from "./cadastro-e1436.ts";
import { avisoCoerencia } from "../fotos/coerencia.ts";
import { listaPt, resumoDoNivelPasso4 } from "../niveis/resumo-passo4.ts";
import { AREAS, type Area, type NivelOuAdequacao } from "../../config/niveis.ts";

const todas = (n: NivelOuAdequacao, extra: Partial<Record<Area, NivelOuAdequacao>> = {}) =>
  ({ ...Object.fromEntries(AREAS.map((a) => [a, n])), ...extra }) as Record<Area, NivelOuAdequacao>;

test("P3-C5: com todas as fotos lidas, nada de 'a terminar a última'", () => {
  assert.doesNotMatch(textoAnaliseFotos(8, 8), /terminar a última/);
  assert.match(textoAnaliseFotos(7, 8), /Estamos a terminar a última\./);
});

test("P3-F2: três fotos suspeitas, 'As fotos 1, 3 e 5'", () => {
  assert.match(avisoCoerencia({ misturado: true, suspeitas: [1, 3, 5] } as never) ?? "", /As fotos 1, 3 e 5 não parecem do mesmo imóvel/);
});

test("P3-N1: Essencial por uma área abaixo do Essencial, sem área em Essencial: frase inteira, sem 'por causa' pendurado", () => {
  const r = resumoDoNivelPasso4({ nivel: "essencial", proximo: "conforto", porArea: todas("conforto", { internet: "em_adequacao" }), falta: [] });
  assert.equal(r.frase, "Hoje o seu anúncio está em Essencial.");
});

test("P3-N3: abaixo do Essencial não há 'Como chegar ao Essencial'", () => {
  const r = resumoDoNivelPasso4({
    nivel: "em_adequacao",
    proximo: "essencial",
    porArea: todas("em_adequacao"),
    falta: [{ area: "sala", itens: [{ chave: "sofa", rotulo: "Sofá", prova: "foto" }] }],
  });
  assert.equal(r.comoChegarTitulo, null);
  assert.deepEqual(r.comoChegar, []);
});

test("P3-N7: listaPt de um item é o item; de nenhum, vazio", () => {
  assert.equal(listaPt(["sala"]), "sala");
  assert.equal(listaPt([]), "");
});

test("P3-P5/K1/K2: a fiação da contagem e do resumo do nível", () => {
  const cadastro = readFileSync("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx", "utf8");
  assert.match(cadastro, /textoContagemPadrao\(ITENS_CONFORTO\.filter\(\(i\) => conforto\.includes\(i\.chave\)\)\.length, ITENS_CONFORTO\.length\)/);
  const nivel = readFileSync("src/components/niveis/nivel-cadastro.tsx", "utf8");
  assert.match(nivel, /const falta = faltaSemSugestao\(faltaTudo, new Set\(sugeridas\)\);/);
  // Asserção alterada (divergência 2 do #4699, Gerente, 14/12): o resumo recebe também se a internet tem medição ("por medir").
  assert.match(nivel, /resumoDoNivelPasso4\(\{ nivel, proximo, porArea: nivelDoImovel\(entradaNivel\)\.porArea, falta, internetMedida: base\.medidas\.length > 0 \}\)/);
});
