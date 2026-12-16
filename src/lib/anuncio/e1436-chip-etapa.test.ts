/*
  E1436, divergência 5 do #4699 (Gerente, 14/12, aprovado): o chip do celular por baixo de "Etapa N de 10 · Nome"
  (mockup e1436-cadastro-completo-celular, linha `.prog .st`: "✓ Tipo · faltam 9 etapas" … "✓ Documentos · falta 1 etapa").
   C1  o texto de cada etapa, como no mockup, na primeira passagem (o visto é ícone, nunca carácter);
   C2  enquanto a análise das fotos corre: relógio, sem visto ("Fotos a analisar · faltam 7 etapas");
   C3  nunca visto com a análise pendente ou falhada, nem com a etapa incompleta; um só visto, e só na etapa completa;
   C4  a contagem é a real: as outras etapas que ainda não estão completas (fotos por analisar contam), no singular "falta 1";
   C5  a análise "feita" vem das fotos já analisadas (sobrevive ao recarregar); a correr, falhada ou por fazer, não;
   C6  a barra do topo mostra o chip só no celular, com o ícone de verdade, e a página passa-lhe o estado real.
  Roda: node --test src/lib/anuncio/e1436-chip-etapa.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { analiseFotosDoChip, chipDaEtapa, type AnaliseFotosChip } from "./chip-etapa.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8"));

/** A primeira passagem: tudo até a etapa atual completo, o resto por fazer; a revisão tem sempre o que publicar. */
function primeiraPassagem(atual: number) {
  return Array.from({ length: 10 }, (_, j) => ({
    estado: j === atual ? "atual" : j < atual ? "feito" : j === 9 ? "falta" : "a-fazer",
    faltam: j === 9 ? ["Publicar"] : [],
  }));
}
const chip = (atual: number, analiseFotos: AnaliseFotosChip = "feita", passos = primeiraPassagem(atual)) =>
  chipDaEtapa({ atual, passos, analiseFotos });

test("C1: o texto de cada etapa é o do mockup, com um só visto em ícone", () => {
  const MOCKUP = [
    "Tipo · faltam 9 etapas",
    "Endereço · faltam 8 etapas",
    "Fotos · faltam 7 etapas",
    "Detalhes · faltam 6 etapas",
    "Regras · faltam 5 etapas",
    "Preço · faltam 4 etapas",
    "Disponibilidade · faltam 3 etapas",
    "Título · faltam 2 etapas",
    "Documentos · falta 1 etapa",
  ];
  MOCKUP.forEach((texto, atual) => assert.deepEqual(chip(atual), { icone: "visto", texto }, `etapa ${atual + 1}`));
  // A Etapa 2 do mockup tinha dois vistos ("✓ Tipo · ✓ Endereço"); aprovado: um só, como nas outras oito.
  assert.doesNotMatch(chip(1)!.texto, /✓|Tipo/);
  // A revisão não tem chip (já diz "Falta 1 item para publicar").
  assert.equal(chip(9), null);
});

test("C2: com a análise a correr, relógio e 'Fotos a analisar', sem visto", () => {
  assert.deepEqual(chip(2, "analisando"), { icone: "relogio", texto: "Fotos a analisar · faltam 7 etapas" });
});

test("C3: nunca visto com análise pendente ou falhada, nem com a etapa incompleta", () => {
  for (const a of ["falhou", "pendente"] as const) assert.deepEqual(chip(2, a), { icone: null, texto: "Fotos · faltam 7 etapas" }, a);
  assert.deepEqual(chip(2, "sem_analise"), { icone: "visto", texto: "Fotos · faltam 7 etapas" });
  // A etapa atual com algo por fazer: sem visto.
  const passos = primeiraPassagem(1);
  passos[1] = { estado: "atual", faltam: ["Endereço"] };
  assert.deepEqual(chip(1, "feita", passos), { icone: null, texto: "Endereço · faltam 8 etapas" });
  // Fora das fotos, a análise não mexe no visto.
  assert.equal(chip(0, "analisando")!.icone, "visto");
});

test("C4: a contagem é a das outras etapas que não estão completas", () => {
  // Na Etapa 5, o endereço com pendência e as fotos ainda a analisar contam: 5 à frente + endereço + fotos = 7.
  const passos = primeiraPassagem(4);
  passos[1] = { estado: "falta", faltam: ["Número"] };
  assert.deepEqual(chip(4, "analisando", passos), { icone: "visto", texto: "Regras · faltam 7 etapas" });
  assert.equal(chip(4, "falhou")!.texto, "Regras · faltam 6 etapas");
  assert.equal(chip(4, "feita")!.texto, "Regras · faltam 5 etapas");
  // Voltar a uma etapa com tudo feito à frente: só a revisão falta (singular).
  const tudo = Array.from({ length: 10 }, (_, j) => ({ estado: j === 3 ? "atual" : j === 9 ? "falta" : "feito", faltam: j === 9 ? ["Publicar"] : [] }));
  assert.deepEqual(chip(3, "feita", tudo), { icone: "visto", texto: "Detalhes · falta 1 etapa" });
});

test("C5: a análise 'feita' vem das fotos analisadas; a correr, falhada ou por fazer, não", () => {
  const fotos = ["a", "b", "c", "d", "e", "f", "g", "h"];
  const base = { analisadas: fotos, fotos, editando: false };
  assert.equal(analiseFotosDoChip({ ...base, iaEstado: "parada" }), "feita", "recarregada: as analisadas ficam no rascunho");
  assert.equal(analiseFotosDoChip({ ...base, iaEstado: "feita" }), "feita");
  assert.equal(analiseFotosDoChip({ ...base, iaEstado: "analisando" }), "analisando");
  assert.equal(analiseFotosDoChip({ ...base, iaEstado: "erro" }), "falhou");
  assert.equal(analiseFotosDoChip({ ...base, analisadas: [], iaEstado: "parada" }), "pendente");
  // Fotos novas além da tolerância da análise: por analisar.
  assert.equal(analiseFotosDoChip({ ...base, fotos: [...fotos, "i", "j", "k", "l"], iaEstado: "parada" }), "pendente");
  // Na edição de um anúncio publicado a análise não corre: não há análise por esperar.
  assert.equal(analiseFotosDoChip({ ...base, analisadas: [], iaEstado: "parada", editando: true }), "sem_analise");
});

test("C6: a barra mostra o chip só no celular, com ícone, e a página passa-lhe o estado real", () => {
  const topo = ler("src/components/cadastro-v2/topo-passos.tsx");
  assert.match(topo, /data-testid="v2-topo-chip"/);
  assert.match(topo, /data-icone=/);
  assert.match(topo, /sm:hidden/);
  assert.match(topo, /<Clock\b/);
  const pagina = ler("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx");
  assert.match(pagina, /chip=\{chipDaEtapa\(\{/);
  assert.match(pagina, /analiseFotosDoChip\(\{ iaEstado, analisadas: iaAnalisadas, fotos: fotosUrls, editando: !!editingId \}\)/);
});
