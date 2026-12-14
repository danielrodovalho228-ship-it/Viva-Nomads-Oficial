/*
  E1486 peça 4 — o avaliador com a candidatura em análise (status "solicitado"), conforme a secção 3 do mockup
  mockups-onboarding-passos-seguintes.html: "Candidatura enviada.", o que acontece a seguir em 4 passos (o 1.º feito, o
  2.º em curso) e "Voltar ao início". SEM prazo (Gerente, 14/12): não há regra de prazo no credenciamento, a tela não
  promete tempo. O bloco só aparece no status "solicitado".
  Roda: node --test --experimental-strip-types src/lib/vistoria/e1486-candidatura-em-analise.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { CANDIDATURA_EM_ANALISE, PASSOS_CANDIDATURA, estadoDosPassosDaCandidatura } from "./candidatura-em-analise.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));

test("CA-1 os textos do mockup, sem prazo nenhum", () => {
  assert.equal(CANDIDATURA_EM_ANALISE.titulo, "Candidatura enviada.");
  assert.equal(CANDIDATURA_EM_ANALISE.texto, "A sua candidatura está em análise. A resposta chega pelo e-mail e por aqui.");
  assert.equal(CANDIDATURA_EM_ANALISE.voltar, "Voltar ao início");
  assert.equal(CANDIDATURA_EM_ANALISE.hrefVoltar, "/dashboard");
  const tudo = JSON.stringify({ CANDIDATURA_EM_ANALISE, PASSOS_CANDIDATURA });
  assert.doesNotMatch(tudo, /dias? úte|\bdias?\b|\bhoras?\b|semana|exemplo|até \d|em \d/i, "nenhuma promessa de tempo");
});

test("CA-2 os 4 passos, na ordem do mockup", () => {
  assert.deepEqual(
    PASSOS_CANDIDATURA.map((p) => p.titulo),
    ["Candidatura enviada", "Análise da Viva", "Avaliação de teste", "Painel liberado"],
  );
  assert.equal(PASSOS_CANDIDATURA[0].apoio, "Recebemos os seus dados e os da sua empresa.");
  assert.equal(PASSOS_CANDIDATURA[1].apoio, "Conferimos o CNPJ e a sua área de atendimento.");
  assert.equal(PASSOS_CANDIDATURA[3].apoio, "Aprovado, você entra no painel do avaliador e recebe pedidos.");
});

test("CA-3 em análise: o 1.º feito, o 2.º em curso, o resto por vir", () => {
  assert.deepEqual(estadoDosPassosDaCandidatura("solicitado"), ["feito", "atual", "por_vir", "por_vir"]);
});

test("CA-4 a tela: o bloco só no status solicitado, antes do painel do credenciamento", () => {
  const p = ler("src/app/(dashboard)/dashboard/parceiro/avaliacao/page.tsx");
  assert.match(p, /\{cred\.status === "solicitado" && <CandidaturaEmAnalise \/>\}/);
  const i = p.indexOf("<CandidaturaEmAnalise />");
  assert.ok(i > 0 && i < p.indexOf('data-testid="credenciamento-situacao"'), "o bloco vem primeiro");
  const c = ler("src/components/avaliadores/candidatura-em-analise.tsx");
  assert.match(c, /data-testid="candidatura-em-analise"/);
  assert.match(c, /estadoDosPassosDaCandidatura\("solicitado"\)/);
  assert.match(c, /PASSOS_CANDIDATURA\.map/);
  assert.match(c, /data-estado=\{estados\[i\]\}/);
  assert.match(c, /<ButtonLink href=\{CANDIDATURA_EM_ANALISE\.hrefVoltar\} variant="secondary"/, "um só botão, secundário");
  assert.doesNotMatch(c, /variant="primary"|<Button\b(?![A-Za-z])/);
});
