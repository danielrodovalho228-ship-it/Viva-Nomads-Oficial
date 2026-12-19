/*
  Segurança F3a — o código que não chega: pedir outro, as outras portas e o bloqueio temporário dito com o tempo.
  Sem limitador novo (cerca 3): o tempo vem da janela do limitador que já existe (JANELA_ENVIOS_S) ou do próprio
  Supabase ("after N seconds").
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  ESPERA_REENVIO_S,
  JANELA_ENVIOS_S,
  MSG_MUITOS_ENVIOS,
  ehEsperaDeEnvio,
  mensagemEnvioCodigo,
  msgEsperaEnvios,
  passosCodigoNaoChega,
  textoTempoEspera,
  TITULO_CODIGO_NAO_CHEGA,
} from "./codigo-acesso.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("CN-1 o tempo em palavras: segundos, minutos e horas", () => {
  assert.equal(textoTempoEspera(1), "1 segundo");
  assert.equal(textoTempoEspera(42), "42 segundos");
  assert.equal(textoTempoEspera(59.2), "1 minuto");
  assert.equal(textoTempoEspera(60), "1 minuto");
  assert.equal(textoTempoEspera(61), "2 minutos");
  assert.equal(textoTempoEspera(600), "10 minutos");
  assert.equal(textoTempoEspera(3600), "1 hora");
  assert.equal(textoTempoEspera(7200), "2 horas");
  assert.equal(textoTempoEspera(0), "1 segundo");
});

test("CN-2 o bloqueio do limitador da casa diz o tempo: até a janela inteira (1 hora)", () => {
  assert.equal(JANELA_ENVIOS_S, 3600);
  assert.equal(MSG_MUITOS_ENVIOS, "Muitos pedidos de código. Por segurança, novos pedidos ficam parados por até 1 hora. Depois disso, peça de novo.");
  assert.equal(msgEsperaEnvios(42), "Muitos pedidos de código. Por segurança, novos pedidos ficam parados por 42 segundos. Depois disso, peça de novo.");
  assert.equal(ehEsperaDeEnvio(MSG_MUITOS_ENVIOS), true);
  assert.equal(ehEsperaDeEnvio(msgEsperaEnvios(42)), true);
  assert.equal(ehEsperaDeEnvio("Não foi possível enviar o código agora."), false);
});

test("CN-3 o limite do Supabase: com o tempo dito por ele, o tempo exato; sem, a janela inteira", () => {
  assert.equal(mensagemEnvioCodigo("For security purposes, you can only request this after 42 seconds."), msgEsperaEnvios(42));
  assert.equal(mensagemEnvioCodigo("For security purposes, you can only request this after 1 second."), msgEsperaEnvios(1));
  assert.equal(mensagemEnvioCodigo("email rate limit exceeded"), MSG_MUITOS_ENVIOS);
  // A resposta neutra segue: conta inexistente não aparece.
  assert.equal(mensagemEnvioCodigo("User not found"), null);
});

test("CN-4 as rotas tratam qualquer espera como 429", () => {
  const rota = ler("src/app/api/auth/codigo/route.ts");
  assert.match(rota, /status: ehEsperaDeEnvio\(msg\) \? 429 :/);
  assert.doesNotMatch(rota, /msg === MSG_MUITOS_ENVIOS/);
});

test("CN-5 O código não chegou?: spam, o e-mail certo, pedir outro, a senha e a Viva", () => {
  assert.equal(TITULO_CODIGO_NAO_CHEGA, "O código não chegou?");
  const p = passosCodigoNaoChega("ana@exemplo.com");
  assert.equal(p.length, 4);
  assert.match(p[0], /spam/);
  assert.match(p[1], /ana@exemplo\.com/);
  assert.match(p[1], /"Usar outro e-mail"/);
  assert.match(p[2], new RegExp(`Espere ${ESPERA_REENVIO_S} segundos e toque em "Reenviar código"`));
  assert.match(p[2], /Só vale o último código/);
  assert.match(p[3], /"Entrar com senha"/);
  // Nenhum passo promete link nem pede o código a ninguém.
  for (const linha of p) assert.doesNotMatch(linha, /link|mande o código|envie o código/i);
});

test("CN-6 a tela do código mostra o bloco, com o caminho para a Viva", () => {
  const t = ler("src/components/auth/login-por-codigo.tsx");
  assert.match(t, /data-testid="codigo-nao-chega"/);
  // Na mesma linha de "Usar outro e-mail" (não acrescenta altura: t2264), aberto só por toque.
  assert.match(t, /<div className="grid grid-cols-2 gap-2">\s*<button[\s\S]*?Usar outro e-mail\s*<\/button>\s*<button[\s\S]*?data-testid="codigo-nao-chega-abrir"[\s\S]*?\{TITULO_CODIGO_NAO_CHEGA\}\s*<\/button>\s*<\/div>/);
  assert.match(t, /\{naoChegou && \(/);
  assert.match(t, /useState\(false\);/);
  assert.match(t, /passosCodigoNaoChega\(email\.trim\(\)\)\.map/);
  assert.match(t, /href=\{HREF_FALE_COM_A_VIVA\}[\s\S]{0,120}data-testid="codigo-nao-chega-fale"/);
});
