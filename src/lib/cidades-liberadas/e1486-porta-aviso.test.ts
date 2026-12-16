/*
  E1486 peça 2 (14/12): a porta do aviso de cidade (ConviteCidade) igual ao mockup "Onboarding: os estados novos do
  percurso", telas 1A (a porta), 1B (o aviso confirmado) e 1C (a mesma porta na busca do computador).
   C1  os textos do mockup, palavra por palavra, numa fonte só.
   C2  o rótulo da cidade do aviso é "Cidade, UF" (o exemplo do mockup: "Patrocínio, MG").
   C3  a volta à busca: com uma cidade atendida, o nome dela (busca já filtrada); com outra quantidade, as atendidas.
   C4  o componente desenha a porta (campo + Avise-me) e o estado confirmado (Ver imóveis + Mudar a cidade do aviso).
   C5  a leitura pública devolve também as cidades atendidas (é delas que a volta à busca precisa).
  Roda: node --test src/lib/cidades-liberadas/e1486-porta-aviso.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TEXTOS_PORTA_AVISO, rotuloCidadeAviso, voltaAteAtendida } from "./porta-aviso.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8"));

test("C1: os textos da porta e da confirmação são os do mockup", () => {
  assert.deepEqual(TEXTOS_PORTA_AVISO, {
    titulo: "Não encontrou a sua cidade?",
    texto: "Diga qual é e a Viva avisa você quando chegar lá. Sem compromisso.",
    exemplo: "Ex.: Patrocínio, MG",
    acao: "Avise-me",
    confirmado: "Combinado. Fica guardado.",
    quandoChegar: "Quando a Viva chegar a",
    primeirosASaber: ", você é dos primeiros a saber, pelo e-mail e pelo sino.",
    mudar: "Mudar a cidade do aviso",
  });
});

test("C2: o rótulo da cidade do aviso é 'Cidade, UF'", () => {
  assert.equal(rotuloCidadeAviso({ cidade: "Patrocínio", uf: "MG" }), "Patrocínio, MG");
  assert.equal(rotuloCidadeAviso({ cidade: " Goiânia ", uf: "go" }), "Goiânia, GO");
  assert.equal(rotuloCidadeAviso({ cidade: "Goiânia", uf: "" }), "Goiânia");
});

test("C3: a volta à busca nomeia a cidade atendida quando é uma só", () => {
  assert.deepEqual(voltaAteAtendida([{ cidade: "Uberlândia", uf: "MG" }]), {
    frase: "Entretanto, veja o que já há em Uberlândia.",
    acao: "Ver imóveis em Uberlândia",
    href: "/buscar?cidade=Uberl%C3%A2ndia",
  });
  const varias = { frase: "Entretanto, veja o que já há nas cidades atendidas.", acao: "Ver imóveis nas cidades atendidas", href: "/buscar" };
  assert.deepEqual(voltaAteAtendida([{ cidade: "Uberlândia", uf: "MG" }, { cidade: "Uberaba", uf: "MG" }]), varias);
  assert.deepEqual(voltaAteAtendida([]), varias);
  assert.deepEqual(voltaAteAtendida(null), varias);
});

test("C4: o componente desenha a porta e o estado confirmado", () => {
  const c = ler("src/components/cidades/convite-cidade.tsx");
  assert.match(c, /TEXTOS_PORTA_AVISO/);
  assert.match(c, /placeholder=\{T\.exemplo\}/);
  for (const id of ["convite-cidade", "convite-cidade-campo", "convite-cidade-botao", "convite-cidade-confirmado", "convite-cidade-ver", "convite-cidade-mudar"]) {
    assert.ok(c.includes(`data-testid="${id}"`), id);
  }
  assert.match(c, /\{T\.titulo\}/);
  assert.match(c, /\{T\.acao\}/);
  assert.match(c, /\{T\.confirmado\}/);
  assert.match(c, /\{T\.mudar\}/);
  assert.match(c, /<IlustracaoViva nome="busca"/);
  assert.doesNotMatch(c, /Avisem-me quando abrir|Entrar para deixar meu interesse|mensagemCidadeNaoLiberada/);
  // Visitante: o Avise-me leva a entrar e volta para a mesma tela (nada se grava sem sessão).
  assert.match(c, /if \(!logado\) \{\s*window\.location\.assign\(`\/auth\?redirect=\$\{encodeURIComponent\(window\.location\.pathname \+ window\.location\.search\)\}`\);\s*return;/);
  // Sem <form> próprio: no pedido de moradia a porta mora dentro do formulário do pedido.
  assert.doesNotMatch(c, /<form/);
  // "Mudar a cidade do aviso" devolve à porta, com o campo editável.
  assert.match(c, /onClick=\{\(\) => \{\s*setConfirmado\(null\);/);
});

test("C5: a leitura pública devolve as cidades atendidas", () => {
  const a = ler("src/lib/cidades-liberadas/actions.ts");
  assert.match(a, /Promise<\{ liberada: boolean; atendidas: CidadeAtendida\[\] \}>/);
  assert.match(a, /atendidas: lista\.filter\(\(c\) => c\.liberada\)\.map\(\(c\) => \(\{ cidade: c\.cidade, uf: c\.uf \}\)\)/);
});
