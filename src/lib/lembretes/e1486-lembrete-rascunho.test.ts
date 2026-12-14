/*
  E1486 peça 3 — o lembrete único do rascunho (mockup aprovado, secção 2): UM e-mail, 24 horas depois de o rascunho ficar
  parado (desde a última gravação), com o texto do mockup, o cartão do rascunho com as etapas que faltam, o botão
  "Continuar o anúncio" para o passo exato, a nota de lembrete único e o link "Não receber este lembrete".
  Roda: node --test src/lib/lembretes/e1486-lembrete-rascunho.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  HORAS_LEMBRETE_RASCUNHO,
  TEXTOS_LEMBRETE_RASCUNHO,
  etapasQueFaltam,
  htmlLembreteRascunho,
  lembreteRascunhoDevido,
  linhaEtapasQueFaltam,
  textoLembreteRascunho,
} from "./lembrete-rascunho.ts";
import { TEMPLATES } from "../notifications/eventos-email.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../../../${rel}`, import.meta.url), "utf8"));

test("R1: os textos do mockup, tal e qual", () => {
  assert.deepEqual(TEXTOS_LEMBRETE_RASCUNHO, {
    assunto: "O seu anúncio ficou a meio",
    texto: "Você começou um anúncio na Viva e parou antes de publicar. Está tudo guardado como deixou: é só continuar de onde parou.",
    cta: "Continuar o anúncio",
    unico: "Este é o único lembrete deste rascunho. Se já não quer anunciar, ignore: o rascunho fica guardado na sua conta.",
    naoReceber: "Não receber este lembrete",
  });
  const t = TEMPLATES.anuncio_incompleto;
  assert.equal(t.subject, TEXTOS_LEMBRETE_RASCUNHO.assunto);
  assert.equal(t.body("Paulo"), TEXTOS_LEMBRETE_RASCUNHO.texto);
  assert.equal(t.cta, TEXTOS_LEMBRETE_RASCUNHO.cta);
});

test("R2: 24 horas depois da última gravação, nem um minuto antes", () => {
  assert.equal(HORAS_LEMBRETE_RASCUNHO, 24);
  assert.equal(lembreteRascunhoDevido("2026-12-10T13:00:00Z", new Date("2026-12-11T12:59:00Z")), false);
  assert.equal(lembreteRascunhoDevido("2026-12-10T13:00:00Z", new Date("2026-12-11T13:00:00Z")), true);
  assert.equal(lembreteRascunhoDevido("2026-12-01T13:00:00Z", new Date("2026-12-11T13:00:00Z")), true);
  assert.equal(lembreteRascunhoDevido("nao-e-data", new Date("2026-12-11T13:00:00Z")), false);
});

test("R3: as etapas que faltam, pela ordem do assistente, e a revisão no fim", () => {
  const pend = { etapas: [{ n: 1, faltam: [] }, { n: 2, faltam: ["a primeira foto"] }, { n: 3, faltam: [] }, { n: 8, faltam: ["o valor", "a garantia"] }] };
  assert.deepEqual(etapasQueFaltam(pend), ["fotos", "preço", "revisão"]);
  assert.equal(linhaEtapasQueFaltam(etapasQueFaltam(pend)), "Faltam 3 etapas para publicar: fotos, preço e revisão.");
  assert.deepEqual(etapasQueFaltam({ etapas: [] }), ["revisão"]);
  assert.equal(linhaEtapasQueFaltam(["revisão"]), "Falta 1 etapa para publicar: revisão.");
  assert.equal(linhaEtapasQueFaltam(["fotos", "revisão"]), "Faltam 2 etapas para publicar: fotos e revisão.");
});

test("R4: o cartão, o botão, a nota e o link, na ordem do mockup; o título do dono vai escapado", () => {
  const html = htmlLembreteRascunho({ siteUrl: "https://vivanomads.com.br", titulo: "Studio <b>x</b>", linha: "Faltam 2 etapas para publicar: fotos e revisão.", href: "/dashboard/imoveis/novo?draft=d1&etapa=2", outros: "" });
  const i = (s: string) => html.indexOf(s);
  assert.ok(i("Studio &lt;b&gt;x&lt;/b&gt;") >= 0, "título escapado");
  assert.ok(!html.includes("<b>x</b>"));
  const ordem = ["Faltam 2 etapas para publicar: fotos e revisão.", 'href="https://vivanomads.com.br/dashboard/imoveis/novo?draft=d1&etapa=2"', "Continuar o anúncio", TEXTOS_LEMBRETE_RASCUNHO.unico, 'href="https://vivanomads.com.br/dashboard/notificacoes"', "Não receber este lembrete"];
  for (let k = 0; k < ordem.length; k++) assert.ok(i(ordem[k]) > (k ? i(ordem[k - 1]) : -1), `ordem: ${ordem[k]}`);
  const txt = textoLembreteRascunho({ siteUrl: "https://vivanomads.com.br", titulo: "", linha: "Falta 1 etapa para publicar: revisão.", href: "/x", outros: "Você também tem 1 rascunho parado: Apto." });
  assert.equal(txt, "Rascunho sem título\nFalta 1 etapa para publicar: revisão.\nVocê também tem 1 rascunho parado: Apto.\n\nContinuar o anúncio: https://vivanomads.com.br/x\n\nEste é o único lembrete deste rascunho. Se já não quer anunciar, ignore: o rascunho fica guardado na sua conta.\nNão receber este lembrete: https://vivanomads.com.br/dashboard/notificacoes");
});

test("R5: o cron conta da última gravação (updated_at) e manda o cartão do mockup, sem o assunto antigo", () => {
  const cron = ler("src/app/api/cron/automacoes/route.ts");
  assert.match(cron, /\.select\("id, owner_id, title, created_at, updated_at"\)/);
  assert.match(cron, /lembreteRascunhoDevido\(\(p\.updated_at \?\? p\.created_at\) as string, agoraRascunho\)/);
  assert.match(cron, /detailsHtml: htmlLembreteRascunho\(/);
  assert.match(cron, /detalhe: textoLembreteRascunho\(/);
  assert.doesNotMatch(cron, /textoRascunho\(|ctaLabel: lista\?\.proximo|avisoAnuncioIncompleto/);
  // A chave por rascunho continua a mesma: um rascunho já avisado não recebe um segundo e-mail.
  assert.match(cron, /chaveEnvio\("anuncio_incompleto", p\.id as string, p\.owner_id as string, "3"\)/);
});
