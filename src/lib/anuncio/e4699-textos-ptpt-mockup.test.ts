/*
  #4699 — os textos em pt-PT da fatia central, conferidos texto a texto contra o mockup aprovado
  e1436-cadastro-completo (celular e desktop, aprovados pelo Daniel em 11/12). A Pista 3 não os conseguiu confirmar
  (o mockup não está no repositório); a Code 1 conferiu-os a 14/12 e fixa-os aqui, citados LETRA A LETRA do mockup.
  Estas formas (a + infinitivo, o pronome depois do verbo, "revista") são do texto aprovado e ficam como estão:
  o mockup manda. Um texto que mude aqui sem o mockup mudar é divergência.
   T1  Etapa 3 · "Análise das fotos. 7 de 8 lidas. Estamos a terminar a última. Você pode continuar: …"
   T2  Etapa 3 · "Um vídeo curto, até 1 minuto, a percorrer o imóvel, filmado no imóvel. …"
   T3  Etapa 4 · "O nível conquista-se, e vale o da área mais fraca. Hoje o seu anúncio está em Essencial, por causa da área de trabalho."
   T4  Etapa 4 · "Cada item conta com a sua declaração e a prova: … revista pela Viva, …"
   T5  Etapas 1–10 · "Guardado automaticamente"
  Roda: node --test src/lib/anuncio/e4699-textos-ptpt-mockup.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { GUARDADO_AUTOMATICAMENTE, textoAnaliseFotos } from "./cadastro-e1436.ts";
import { resumoDoNivelPasso4 } from "../niveis/resumo-passo4.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8"));
/** O texto como a pessoa o lê: sem as quebras de linha do JSX nem os {" "} entre pedaços. */
const plano = (s: string) => s.replace(/\{" "\}/g, " ").replace(/\s+/g, " ");

// Citações do mockup (texto aprovado, sem alteração).
const MOCKUP = {
  analise:
    "Análise das fotos. 7 de 8 lidas. Estamos a terminar a última. Você pode continuar: a análise segue em segundo plano e avisa aqui quando acabar.",
  video:
    "Um vídeo curto, até 1 minuto, a percorrer o imóvel, filmado no imóvel. Aparece no anúncio depois das fotos e ajuda o morador a confiar no que vê.",
  nivel:
    "O nível conquista-se, e vale o da área mais fraca. Hoje o seu anúncio está em Essencial, por causa da área de trabalho.",
  prova:
    "Cada item conta com a sua declaração e a prova: a foto tirada no imóvel pelo celular e revista pela Viva, ou a medição da internet feita no imóvel. O morador confere tudo na entrada. O que não confere deixa de contar até ser corrigido.",
  guardado: "Guardado automaticamente",
} as const;

const FOTOS = plano(ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-fotos.tsx"));
const NIVEL = plano(ler("src/components/niveis/nivel-cadastro.tsx"));

test("T1: a análise das fotos é a do mockup (7 de 8, a última a terminar)", () => {
  assert.match(FOTOS, />Análise das fotos\.</, "o título 'Análise das fotos.' da Etapa 3");
  assert.equal(`Análise das fotos. ${textoAnaliseFotos(7, 8)}`, MOCKUP.analise);
});

test("T2: o vídeo do imóvel tem o texto do mockup", () => {
  assert.ok(FOTOS.includes(MOCKUP.video), "o texto do vídeo, letra a letra");
});

test("T3: o nível conquista-se — a frase fixa e o porquê, com o exemplo do mockup", () => {
  const { frase } = resumoDoNivelPasso4({
    nivel: "essencial",
    proximo: "conforto",
    porArea: {
      sono: "premium", clima: "conforto", banho: "conforto", cozinha: "premium", sala: "conforto",
      trabalho: "essencial", internet: "conforto", lavanderia: "conforto", ruido: "conforto",
    },
    falta: [],
  });
  const fixa = "O nível conquista-se, e vale o da área mais fraca.";
  assert.ok(NIVEL.includes(fixa), "a frase fixa no bloco do nível");
  assert.equal(`${fixa} ${frase}`, MOCKUP.nivel);
});

test("T4: a prova de cada item — 'revista pela Viva', como no mockup", () => {
  assert.ok(NIVEL.includes(MOCKUP.prova), "o parágrafo da prova, letra a letra");
});

test("T5: 'Guardado automaticamente' é o texto do mockup", () => {
  assert.equal(GUARDADO_AUTOMATICAMENTE, MOCKUP.guardado);
});
