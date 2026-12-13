/*
  Check-in, tela 1 (mockup checkin-checkout-completo, "A sua chegada"; ordem do Gerente de 12/12/2026, modelo actual
  Option B). Só o que faltava na página da estadia:
   - os botões Waze e Google Maps, do mesmo endereço exato (só com as duas assinaturas, como já era);
   - o bloco "Ao chegar": o prazo da conferência de entrada (a fonte única, as 48 horas) e a entrada para ela.
  Nada se inventa: sem endereço exato, nenhum botão; sem prazo, nenhum bloco.
  Roda: node --test src/lib/estadia/chegada-tela1.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { register } from "node:module";
import { aoChegar, botoesDeNavegacao, TITULO_AO_CHEGAR, ROTULO_IR_CONFERENCIA } from "./chegada.ts";
import { JANELA_ENTRADA_HORAS } from "../conferencia.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const MAPA = "https://www.google.com/maps/search/?api=1&query=Rua%20das%20Palmeiras%2C%201234%2C%20Tibery%2C%20Uberl%C3%A2ndia%2C%20MG%2C%20Brasil";
const ID = "8b1f0c2e-1d2a-4c3b-9e8f-0a1b2c3d4e5f";

test("os dois botões saem do mesmo endereço: o Google Maps é o link de sempre; o Waze navega para a mesma busca", () => {
  const b = botoesDeNavegacao(MAPA);
  assert.deepEqual(b.map((x) => x.rotulo), ["Waze", "Google Maps"]);
  assert.equal(b[1].href, MAPA, "o Google Maps não muda");
  assert.equal(b[0].href, "https://waze.com/ul?q=Rua%20das%20Palmeiras%2C%201234%2C%20Tibery%2C%20Uberl%C3%A2ndia%2C%20MG%2C%20Brasil&navigate=yes");
});

test("sem busca no link do mapa, nenhum botão (nunca um Waze para lugar nenhum)", () => {
  assert.deepEqual(botoesDeNavegacao(""), []);
  assert.deepEqual(botoesDeNavegacao("https://www.google.com/maps/search/?api=1"), []);
  assert.deepEqual(botoesDeNavegacao("não é um endereço"), []);
  assert.deepEqual(botoesDeNavegacao("https://www.google.com/maps/search/?api=1&query=%20%20"), [], "busca só com espaços");
});

const BASE = { papel: "inquilino" as const, assinadoPorAmbos: true, status: "ativo", contratoId: ID, prazoEntradaEm: "2026-12-12T17:00:00.000Z" };
const ANTES = new Date("2026-12-10T12:00:00Z");

test("Ao chegar: o prazo da fonte única (48 horas) e a entrada pela abertura da conferência (tela 2)", () => {
  // Asserção alterada (CK-22, decisão do Daniel de 13/12/2026): "conferência" passa a "vistoria" no texto visível.
  const b = aoChegar(BASE, ANTES);
  assert.ok(b);
  assert.equal(TITULO_AO_CHEGAR, "Ao chegar");
  assert.equal(JANELA_ENTRADA_HORAS, 48);
  assert.equal(b.texto, "Faça a vistoria de entrada em até 48 horas depois da entrada (até 12/12 às 14:00, horário de Brasília). É ela que registra como o imóvel estava quando você entrou.");
  assert.equal(b.href, `/dashboard/estadia/${ID}/conferencia/entrada`, "tela 2: pela abertura");
  assert.equal(ROTULO_IR_CONFERENCIA, "Ir para a vistoria de entrada");
});

test("Ao chegar só aparece a quem chega, com o contrato assinado pelos dois e em andamento, até ao fim do prazo", () => {
  assert.equal(aoChegar({ ...BASE, papel: "proprietario" }, ANTES), null, "o dono não chega à casa");
  assert.equal(aoChegar({ ...BASE, assinadoPorAmbos: false }, ANTES), null, "sem as duas assinaturas não há conferência");
  for (const status of ["concluido", "cancelado", "encerrado_sem_renovacao", "rascunho"]) assert.equal(aoChegar({ ...BASE, status }, ANTES), null, status);
  assert.equal(aoChegar({ ...BASE, prazoEntradaEm: null }, ANTES), null, "sem prazo, nenhum prazo inventado");
  assert.equal(aoChegar({ ...BASE, prazoEntradaEm: "lixo" }, ANTES), null);
  assert.ok(aoChegar(BASE, new Date("2026-12-12T17:00:00.000Z")), "no instante do prazo ainda vale");
  assert.equal(aoChegar(BASE, new Date("2026-12-12T17:00:01.000Z")), null, "depois do prazo, o bloco sai");
});

// As peças REAIS, desenhadas (o harness do cadastro troca só o next/link e os ícones).
register("../../components/cadastro-v2/render-harness/loader.mjs", import.meta.url);
const { createElement: h } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { AoChegar, BotoesNavegacao } = await import("../../components/estadia/ao-chegar.tsx");

test("desenhado: os dois botões abrem noutra aba; o Google Maps guarda o testid de sempre (t304)", () => {
  const html = renderToStaticMarkup(h(BotoesNavegacao, { mapa: MAPA }));
  assert.match(html, /<a [^>]*href="https:\/\/waze\.com\/ul\?q=[^"]+&amp;navigate=yes"[^>]*target="_blank"[^>]*rel="noopener noreferrer"[^>]*data-testid="estadia-abrir-waze"[^>]*>[\s\S]*?Waze<\/a>/);
  assert.match(html, /<a [^>]*href="https:\/\/www\.google\.com\/maps\/search\/[^"]+"[^>]*target="_blank"[^>]*data-testid="estadia-abrir-mapa"[^>]*>[\s\S]*?Google Maps<\/a>/);
  assert.equal(renderToStaticMarkup(h(BotoesNavegacao, { mapa: "" })), "", "sem endereço, nada");
});

test("desenhado: o bloco Ao chegar com o título, o prazo e a entrada (secundário: o primário da tela é a Mensagem)", () => {
  const html = renderToStaticMarkup(h(AoChegar, { bloco: aoChegar(BASE, ANTES)! }));
  assert.match(html, /data-testid="estadia-ao-chegar"/);
  assert.match(html, />Ao chegar</);
  assert.match(html, /até 12\/12 às 14:00, horário de Brasília/);
  // Asserção alterada (CK-22, decisão do Daniel de 13/12/2026): "conferência" passa a "vistoria" no texto visível.
  assert.match(html, /<a [^>]*href="\/dashboard\/estadia\/8b1f0c2e-1d2a-4c3b-9e8f-0a1b2c3d4e5f\/conferencia\/entrada"[^>]*data-testid="estadia-ir-conferencia"[^>]*>Ir para a vistoria de entrada<\/a>/);
  assert.match(fonteSemComentarios(ler("src/components/estadia/ao-chegar.tsx")), /<ButtonLink href=\{bloco\.href\} variant="secondary" size="md"/);
});

test("a página da estadia liga as peças: os botões no Local (com o endereço exato) e o bloco com os dados do servidor", () => {
  const local = fonteSemComentarios(ler("src/components/estadia/local-estadia.tsx"));
  assert.match(local, /<BotoesNavegacao mapa=\{local\.endereco\.mapa\} \/>/);
  assert.doesNotMatch(local, />\s*Abrir no mapa\s*</, "o Google Maps substitui o link solto (sem redundância)");
  const pagina = fonteSemComentarios(ler("src/app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx"));
  assert.match(pagina, /aoChegar\(\{ papel: e\.papel, assinadoPorAmbos: e\.assinadoPorAmbos, status: e\.status, contratoId: e\.id, prazoEntradaEm: e\.periodo\.prazoEntradaEm \?\? null \}, new Date\(\)\)/);
  assert.match(pagina, /\{chegada && <AoChegar bloco=\{chegada\} \/>\}/);
  // Logo depois da linha do tempo, onde a etapa "Conferência de entrada" já está.
  assert.ok(pagina.indexOf("<AoChegar") > pagina.indexOf("<LinhaDoTempoEstadia"));
  assert.ok(pagina.indexOf("<AoChegar") < pagina.indexOf("Calendário da estadia"));
});
