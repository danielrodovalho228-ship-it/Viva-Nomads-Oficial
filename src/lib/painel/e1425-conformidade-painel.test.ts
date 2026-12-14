/*
  E1425 — conformidade do Painel do proprietário (o Início do dono) com o mockup validado pelo coordenador a 11/12/2026
  (painel-proprietario.html, Canal dos Muses). Só as diferenças PEQUENAS, curadas aqui; a nova forma da tela (cartão do
  dinheiro em destaque, lista única de pendências com contagens, chamados por prazo, "Os teus imóveis", duas colunas no
  computador) é da Code 4 depois do reset de 16/12, e os números novos são da Code 2 — ficam listados no PR.
   1. A ordem do mockup: o dinheiro, depois "O que está pendente", depois "Próximos 30 dias".
   2. O título do bloco das pendências é o do mockup: "O que está pendente".
   3. Os nomes dos grupos são os do mockup: "Documentos do imóvel por aprovar", "Mensagens por responder",
      "Anúncios pausados"; e o documento sem aprovado diz o que o mockup diz (sem ele, não há avisos de pedidos —
      o contador de pedidos só conta imóvel com documento aprovado, lib/pedidos/contador.ts).
   4. Nos próximos 30 dias, "Visitas marcadas" (o nome do mockup; só entram as confirmadas).
  Roda: node --test src/lib/painel/e1425-conformidade-painel.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { GRUPOS_PENDENCIAS, DOCUMENTO_EM_ANALISE } from "./pendencias-dono.ts";
import { GRUPOS_PROXIMOS } from "./proximos-30-dias.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));

test("1. a ordem do mockup: dinheiro, o que está pendente, próximos 30 dias", () => {
  const s = ler("components/painel/inicio-dono.tsx");
  const dinheiro = s.indexOf("<CartaoDinheiro ");
  const pendencias = s.indexOf("<PendenciasDono ");
  const proximos = s.indexOf("<ProximosTrintaDias ");
  assert.ok(dinheiro > -1 && pendencias > -1 && proximos > -1);
  assert.ok(dinheiro < pendencias && pendencias < proximos, `ordem: dinheiro ${dinheiro}, pendências ${pendencias}, próximos ${proximos}`);
});

test("2. o bloco das pendências chama-se 'O que está pendente'", () => {
  const s = ler("components/painel/pendencias-dono.tsx");
  assert.match(s, /O que está pendente\s*<\/h2>/);
  assert.doesNotMatch(s, />\s*Pendências\s*</);
});

test("3. os grupos com os nomes do mockup, e o documento sem aprovado diz que não há avisos de pedidos", () => {
  assert.deepEqual(
    GRUPOS_PENDENCIAS.map((g) => g.titulo),
    ["Documentos do imóvel por aprovar", "Mensagens por responder", "Anúncios pausados"],
  );
  assert.equal(GRUPOS_PENDENCIAS[0].vazio, "Nenhum documento do imóvel por aprovar.");
  assert.match(DOCUMENTO_EM_ANALISE, /não recebe avisos de pedidos/);
  assert.match(DOCUMENTO_EM_ANALISE, /A Viva está conferindo o documento/);
});

test("4. nos próximos 30 dias, 'Visitas marcadas'", () => {
  assert.equal(GRUPOS_PROXIMOS.find((g) => g.id === "visitas")?.titulo, "Visitas marcadas");
});
