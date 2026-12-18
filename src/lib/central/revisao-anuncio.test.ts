/*
  Central da equipe, fatia 1b (mockup central-equipe-sequencia-completa, tela 2, aprovado pelo Daniel em 12/12/2026): a
  revisão de anúncios. "Quem enviou para revisão espera aqui. Aprovar põe o anúncio no ar. Devolver diz o motivo, e o dono
  corrige e reenvia." Aqui: o tempo de espera ("há 4 horas"), o envio ("hoje às 5h40"), o estado que o dono vê no anúncio
  dele, o documento na ficha, a linha da fila ("há 2 horas · documento por rever") e o motivo obrigatório de devolver.
  Roda: node --test src/lib/central/revisao-anuncio.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  ESTADOS_REVISAO,
  MSG_ENVIADO_PARA_REVISAO,
  documentoNaRevisao,
  enviadoQuando,
  esperaHa,
  estadoDoDono,
  fraseDoFeito,
  linhaDaFila,
  validarDevolucao,
} from "./revisao-anuncio.ts";
import { readFileSync } from "node:fs";
import { ACOES_REGISTO } from "./registo-acoes.ts";

// 12/12/2026 9h40 em Brasília (12h40 UTC).
const AGORA = new Date("2026-12-12T12:40:00Z");
const menos = (min: number) => new Date(AGORA.getTime() - min * 60_000).toISOString();

test("os estados da revisão: à espera, aprovado, devolvido", () => {
  assert.deepEqual([...ESTADOS_REVISAO], ["aguardando", "aprovado", "devolvido"]);
});

test("há quanto tempo espera: minutos, horas, dias (singular e plural)", () => {
  assert.equal(esperaHa(menos(0), AGORA), "agora mesmo");
  assert.equal(esperaHa(menos(1), AGORA), "há 1 minuto");
  assert.equal(esperaHa(menos(40), AGORA), "há 40 minutos");
  assert.equal(esperaHa(menos(60), AGORA), "há 1 hora");
  assert.equal(esperaHa(menos(4 * 60 + 59), AGORA), "há 4 horas");
  assert.equal(esperaHa(menos(24 * 60), AGORA), "há 1 dia");
  assert.equal(esperaHa(menos(3 * 24 * 60), AGORA), "há 3 dias");
  // Relógio adiantado no envio não vira "há -2 minutos".
  assert.equal(esperaHa(new Date(AGORA.getTime() + 120_000).toISOString(), AGORA), "agora mesmo");
});

test("quando foi enviado: 'hoje às 5h40', 'ontem às 17h20', '3 de novembro às 9h12'", () => {
  assert.equal(enviadoQuando("2026-12-12T08:40:00Z", AGORA), "hoje às 5h40");
  assert.equal(enviadoQuando("2026-12-11T20:20:00Z", AGORA), "ontem às 17h20");
  assert.equal(enviadoQuando("2026-11-03T12:12:00Z", AGORA), "3 de novembro às 9h12");
  assert.equal(enviadoQuando("2025-12-11T12:12:00Z", AGORA), "11 de dezembro de 2025 às 9h12");
});

test("o que o dono vê: enviado para revisão; devolvido com o motivo; aprovado ou sem revisão, nada a mais", () => {
  assert.deepEqual(estadoDoDono({ estado: "aguardando", motivo: null }), {
    rotulo: "Enviado para revisão",
    texto: "A equipe da Viva confere o anúncio. Ele vai ao ar com a aprovação, e enquanto isso não entra na busca.",
    motivo: null,
  });
  assert.deepEqual(estadoDoDono({ estado: "devolvido", motivo: "As fotos da cozinha estão escuras." }), {
    rotulo: "Devolvido pela Viva",
    texto: "Corrija o que a equipe pediu e publique de novo: o anúncio volta para a revisão.",
    motivo: "As fotos da cozinha estão escuras.",
  });
  assert.equal(estadoDoDono({ estado: "aprovado", motivo: null }), null);
  assert.equal(estadoDoDono(null), null);
  assert.equal(estadoDoDono({ estado: "outro", motivo: null }), null);
  assert.match(MSG_ENVIADO_PARA_REVISAO, /^Enviado para revisão\./);
});

test("o documento na ficha da revisão", () => {
  assert.equal(documentoNaRevisao("approved"), "aprovado");
  assert.equal(documentoNaRevisao("pending"), "por rever");
  assert.equal(documentoNaRevisao("rejected"), "recusado");
  assert.equal(documentoNaRevisao("none"), "não enviado");
  assert.equal(documentoNaRevisao(null), "não enviado");
});

test("a linha da fila: há quanto espera, e o documento por rever quando não está aprovado", () => {
  assert.equal(linhaDaFila({ enviadoEm: menos(120), documento: "pending" }, AGORA), "há 2 horas · documento por rever");
  assert.equal(linhaDaFila({ enviadoEm: menos(40), documento: "approved" }, AGORA), "há 40 minutos");
  assert.equal(linhaDaFila({ enviadoEm: menos(40), documento: "rejected" }, AGORA), "há 40 minutos · documento recusado");
  assert.equal(linhaDaFila({ enviadoEm: menos(40), documento: "none" }, AGORA), "há 40 minutos · documento não enviado");
});

test("devolver sem motivo não é possível: o motivo segue as regras do registo", () => {
  assert.equal(ACOES_REGISTO.anuncio_devolvido.exigeMotivo, true);
  assert.deepEqual(validarDevolucao(""), { ok: false, erro: "Escreva o motivo: o dono precisa de saber o que corrigir." });
  assert.deepEqual(validarDevolucao("   "), { ok: false, erro: "Escreva o motivo: o dono precisa de saber o que corrigir." });
  assert.deepEqual(validarDevolucao("ok"), { ok: false, erro: "O motivo precisa de pelo menos 3 letras." });
  assert.deepEqual(validarDevolucao("x".repeat(501)), { ok: false, erro: "O motivo cabe em 500 caracteres." });
  // As fronteiras (Pista 3, #4617, U8/U9): 3 letras e 500 caracteres ainda valem.
  assert.deepEqual(validarDevolucao(" abc "), { ok: true, motivo: "abc" });
  assert.deepEqual(validarDevolucao("x".repeat(500)), { ok: true, motivo: "x".repeat(500) });
  assert.deepEqual(validarDevolucao("  As fotos da cozinha estão escuras. "), { ok: true, motivo: "As fotos da cozinha estão escuras." });
});

test("a confirmação da decisão sobrevive à fila que anda: vem do endereço, não da ficha que sai", () => {
  // A ficha decidida sai da fila e a página abre a próxima (ou "Nenhum anúncio aguardando"); a frase tem de ficar.
  assert.equal(fraseDoFeito("aprovado"), "Aprovado: o anúncio está no ar.");
  assert.equal(fraseDoFeito("devolvido"), "Devolvido: o dono vê o motivo no anúncio dele.");
  assert.equal(fraseDoFeito(undefined), null);
  assert.equal(fraseDoFeito("qualquer"), null);
  assert.equal(fraseDoFeito(["aprovado", "devolvido"]), null, "um valor só");
  const raiz = new URL("../../app/(dashboard)/admin/revisao-anuncios/", import.meta.url);
  const decisao = readFileSync(new URL("decisao-revisao.tsx", raiz), "utf8");
  assert.match(decisao, /router\.replace\("\/admin\/revisao-anuncios\?feito=aprovado"\)/);
  assert.match(decisao, /router\.replace\("\/admin\/revisao-anuncios\?feito=devolvido"\)/);
  assert.doesNotMatch(decisao, /revisao-feito/, "a frase não mora dentro da ficha, que a fila troca");
  const pagina = readFileSync(new URL("page.tsx", raiz), "utf8");
  assert.match(pagina, /fraseDoFeito\(/);
  assert.match(pagina, /data-testid="revisao-feito"/);
  assert.ok(pagina.indexOf('data-testid="revisao-feito"') < pagina.indexOf('data-testid="revisao-sem-leitura"'), "acima da fila, vazia ou não");
});
