/*
  Superfície 4 (página do anúncio), pacote C do Gerente (06/12) — travas por achado:
   • H16 (pessoas): "Até N pessoas" aparece UMA vez — na linha-síntese do topo (Prompt 41). Sai das "Regras da estadia"
     (linha "Moradores") e do "Bom saber > Regras da casa".
   • V-A (Lótus L-384): no anúncio de exemplo, o painel do preço não mostra o "Falar com a Viva" nem a frase do chat com o
     proprietário — o aviso do cartão do proprietário fica e explica; nos anúncios reais nada muda.
  Roda: node --test src/components/property/s4-fornada-pagina.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("../cadastro-v2/render-harness/loader.mjs", import.meta.url);

const { StayRules } = await import("./stay-rules.tsx");
const { BomSaber } = await import("./bom-saber.tsx");
const PAGINA = readFileSync(new URL("../../app/(public)/imoveis/[id]/property-detail.tsx", import.meta.url), "utf8");
const DONO = readFileSync(new URL("./owner-card.tsx", import.meta.url), "utf8");

type C = (p: Record<string, unknown>) => JSX.Element;
const imovel = (x: Record<string, unknown>) => ({ id: "t", title: "T", city: "Uberlândia", state: "MG", photos: [], amenities: [], ...x });
const desenhar = (C: unknown, x: Record<string, unknown>) => renderToStaticMarkup(h(C as C, { property: imovel(x) }));

test("H16 (a): as Regras da estadia já não repetem a capacidade (sem a linha Moradores)", () => {
  const html = desenhar(StayRules, { maxGuests: 5, childrenAllowed: true });
  assert.doesNotMatch(html, /Moradores|Até 5 pessoas/);
  // Asserção alterada (E1454 fatia 1, 12/12): no bloco único o valor vem com rótulo curto ("Crianças: Aceita"), como no mockup.
  assert.match(html, /Crianças<\/span><span[^>]*>Aceita</); // o resto da secção continua
});

// Asserção alterada (E1454 fatia 1, 12/12): as regras da casa saíram do Bom saber (vivem só em "Regras da estadia"). A capacidade
// continua sem se repetir em nenhum dos dois; as outras regras ficam, agora no bloco único.
test("H16 (b): nem o Bom saber nem as Regras da estadia repetem a capacidade; as outras regras ficam", () => {
  const bom = desenhar(BomSaber, { maxGuests: 5, petsAllowed: false });
  assert.doesNotMatch(bom, /regra-casa-|Até 5 pessoas/i);
  const regras = desenhar(StayRules, { maxGuests: 5, petsAllowed: false });
  assert.doesNotMatch(regras, /regra-casa-pessoas|Até 5 pessoas/i);
  assert.match(regras, /data-testid="regra-casa-pets"/);
});

test("H16 (c): só com a capacidade definida, o Bom saber não a mostra nem cai no 'Sem regras informadas ainda'", () => {
  const html = desenhar(BomSaber, { maxGuests: 5 });
  assert.doesNotMatch(html, /até 5 pessoas|Sem regras informadas ainda|bom-saber-regras/i);
  assert.match(html, /data-testid="bom-saber-caucao"/);
});

test("H16 (d): a ocorrência que fica é a da linha-síntese do topo — uma só na página", () => {
  assert.equal((PAGINA.match(/`Até \$\{property\.maxGuests\}/g) ?? []).length, 1);
  assert.match(PAGINA, /const sintese = \[\s*property\.maxGuests != null \? `Até \$\{property\.maxGuests\}/);
});

test("V-A (a): o Falar com a Viva e a frase do chat só existem fora do exemplo", () => {
  assert.equal((PAGINA.match(/contatoViva\.href/g) ?? []).length, 1);
  assert.equal((PAGINA.match(/\{FRASE_CONVERSA_CHAT\}/g) ?? []).length, 1);
  assert.match(PAGINA, /\{!exemplo && \(\s*<>\s*<a[^>]*?href=\{contatoViva\.href\}[\s\S]*?\{FRASE_CONVERSA_CHAT\}\s*<\/p>\s*<\/>\s*\)\}/);
});

test("V-A (b): o aviso do exemplo fica no cartão do proprietário", () => {
  assert.match(DONO, /\{exemplo && \(\s*<p role="status" data-testid="mensagem-demo"[^>]*>\s*Este é um anúncio de exemplo: aqui não há botão de mensagem\./);
});

// ── H16 (data) + L-382 — decisão do Gerente (07/12): a data fica UMA vez, no cartão do preço, com o rótulo dos cartões. ──
const CARTAO = readFileSync(new URL("./price-card.tsx", import.meta.url), "utf8");
const CALENDARIO = readFileSync(new URL("./availability-calendar.tsx", import.meta.url), "utf8");
const { PriceCard } = await import("./price-card.tsx");
const { fonteSemComentarios } = await import("../../lib/fonte-sem-comentarios.ts");
const desenharCartao = (x: Record<string, unknown>, disponivelDesde: string | null = null) =>
  renderToStaticMarkup(h(PriceCard as unknown as C, { property: imovel({ monthlyPrice: 3000, minPeriodDays: 30, ...x }), actions: null, disponivelDesde }));

test("L-382 (a): o cartão do preço diz \"Livre a partir de\" com a data (o rótulo dos cartões da busca)", () => {
  const html = desenharCartao({ availableFrom: "2027-03-10" }, "2027-03-10");
  assert.match(html, /data-testid="preco-livre"[^>]*>(?:<[^>]+>)*[^<]*Livre a partir de 10\/03\/2027/);
  assert.doesNotMatch(html, /Disponível a partir de|Disponível agora/);
});

test("L-382 (b): sem data declarada, o cartão não inventa a linha", () => {
  assert.doesNotMatch(desenharCartao({}), /preco-livre|Livre a partir de|Livre agora/);
});

test("L-382 (c): o \"já livre\" do cartão usa o rótulo dos cartões (Livre agora)", () => {
  assert.match(CARTAO, /\? `Livre a partir de \$\{availableFrom\}` : "Livre agora"/);
});

test("H16 (data, e): a secção Disponibilidade já não repete a data de entrada", () => {
  const jsx = fonteSemComentarios(CALENDARIO);
  assert.doesNotMatch(jsx, /a partir de|data-testid="disponivel-a-partir"/i);
  assert.match(jsx, /Estadia de\{" "\}/); // o resto da frase da secção continua
  // Pista 3 (ORDEM-DUET-2157, S8): sem o "a partir de" à frente, o fim da janela diz-se inteiro — "Livre até {data}." —
  // e não fica um "até {data}" solto.
  assert.match(jsx, /\{until && \(\s*<>\s*Livre até <strong>\{brDate\(until\)\}<\/strong>\.\{" "\}\s*<\/>\s*\)\}/);
});

test("H16 (data, f): o topo (sinais de confiança) já não mostra a disponibilidade", () => {
  assert.match(PAGINA, /sinaisDeConfianca\(property, hojeEmBrasilia\(\)\)\s*\.filter\(\(s\) => s\.tipo !== "disponibilidade"\)/);
});

// ── H16 (data, barra fixa) — decisão do Gerente (07/12): a barra do celular fica só com o preço e o botão de ação. ──
const { barraFixaImovel } = await import("../../lib/barra-fixa-imovel.ts");

test("H16 (data, g): a página não passa a data à barra fixa — a barra fica sem status de disponibilidade", () => {
  const chamada = PAGINA.match(/barra=\{barraFixaImovel\(\{[^}]*\}\)\}/)?.[0] ?? "";
  assert.ok(chamada, "a página monta a barra com barraFixaImovel");
  assert.doesNotMatch(chamada, /availableFrom|disponivelDesde/);
  const barra = barraFixaImovel({ monthlyPrice: 3000, totalMensal: 3270, meses: 1, textoDoTotal: "R$ 3.270/mês", exemplo: false, candidatouSe: false } as never);
  assert.equal(barra.status, null);
});
