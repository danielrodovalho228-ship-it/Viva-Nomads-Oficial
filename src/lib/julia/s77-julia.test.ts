/*
  §77 do coordenador (mockup da Júlia aprovado pelo Daniel, ordem de 19/12): a Júlia entra numa só superfície, a página
  /para-proprietarios, na seção «Fale com a Viva». Fica atrás da JULIA_ATIVA, desligada em produção e ligada na prévia e
  para as contas de teste. O componente da ElevenLabs só carrega quando a pessoa toca, nunca com a página. A folha de
  consentimento vem antes da primeira conversa, e só depois o pedido do microfone. Há três estados novos: microfone
  negado, falha de ligação e fecho. Mockup: docs/mockups/julia-para-proprietarios.html.
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { TEXTOS_JULIA, JULIA_FOLHA_TEXTO } from "./textos.ts";
import { juliaLigadaNoAmbiente, juliaVisivel } from "./chave.ts";
import { ESTADO_INICIAL_JULIA, proximoEstadoJulia, pedeMicrofone, desfechoDoMicrofone, type EstadoJulia } from "./estado.ts";

const ler = (p: string) => readFileSync(p, "utf8");

// ── Textos (fonte única) ──────────────────────────────────────────────────────────────────────────────────────────

test("os textos do mockup aprovado, na fonte única", () => {
  assert.equal(TEXTOS_JULIA.secaoTitulo, "Fale com a Viva");
  assert.equal(TEXTOS_JULIA.botao, "Falar com a Júlia, assistente virtual da Viva");
  assert.equal(TEXTOS_JULIA.botaoDetalhe, "Por voz, na hora, sem esperar a equipe");
  assert.equal(TEXTOS_JULIA.escrever, "Escrever para a Viva");
  assert.equal(TEXTOS_JULIA.selo, "A Júlia é uma assistente virtual, não uma pessoa.");
  assert.equal(TEXTOS_JULIA.folhaTitulo, "Converse por voz com a Júlia");
  assert.equal(TEXTOS_JULIA.comecar, "Começar a conversa");
  assert.equal(TEXTOS_JULIA.prefiroEscrever, "Prefiro escrever");
  assert.equal(TEXTOS_JULIA.encerrar, "Encerrar a conversa");
  assert.equal(TEXTOS_JULIA.tentarDeNovo, "Tentar de novo");
  assert.equal(TEXTOS_JULIA.voltar, "Voltar para a página");
});

test("a folha de consentimento diz que é IA, não pessoa, que grava e transcreve, quem é o fornecedor e liga à Privacidade", () => {
  const inteira = `${JULIA_FOLHA_TEXTO.antes}${JULIA_FOLHA_TEXTO.link}${JULIA_FOLHA_TEXTO.depois}`;
  assert.equal(
    inteira,
    "A Júlia é uma assistente virtual com inteligência artificial, não uma pessoa. Ela tira suas dúvidas sobre anunciar na Viva e, se você quiser, marca uma conversa de 30 minutos com a nossa equipe. A conversa é gravada e transcrita pelo nosso fornecedor de voz, a ElevenLabs, só para atendermos você. Saiba mais na Política de Privacidade.",
  );
  assert.equal(JULIA_FOLHA_TEXTO.link, "Política de Privacidade");
  assert.equal(JULIA_FOLHA_TEXTO.href, "/privacidade");
});

test("microfone negado: diz o que aconteceu, como resolver, e a saída por escrito", () => {
  assert.equal(TEXTOS_JULIA.negadoTitulo, "A Júlia não consegue ouvir você.");
  assert.match(TEXTOS_JULIA.negadoTexto, /^O microfone está desligado para este site\./);
  assert.match(TEXTOS_JULIA.negadoTexto, /escreva para a Viva/);
});

test("falha de ligação: «Verifique sua conexão e tente de novo»", () => {
  assert.equal(TEXTOS_JULIA.falhaTitulo, "A conversa caiu.");
  assert.match(TEXTOS_JULIA.falhaTexto, /^Verifique sua conexão e tente de novo\./);
});

test("o fecho diz que a equipe entra em contato para confirmar, nunca que a conversa «está marcada»", () => {
  assert.equal(TEXTOS_JULIA.fechoTitulo, "Obrigado por conversar com a Júlia");
  assert.match(TEXTOS_JULIA.fechoTexto, /a nossa equipe entra em contato para confirmar o dia e a hora/);
  assert.match(TEXTOS_JULIA.fechoTexto, /só fica marcada depois dessa confirmação/);
  for (const t of Object.values(TEXTOS_JULIA)) assert.doesNotMatch(t, /est[áa] marcad[ao]/i, t);
});

test("os textos da Júlia estão em português do Brasil (o site é PT-BR)", () => {
  const todos = [...Object.values(TEXTOS_JULIA), JULIA_FOLHA_TEXTO.antes, JULIA_FOLHA_TEXTO.depois].join(" ");
  assert.doesNotMatch(todos, /registad|definições|· a conversar/);
});

// ── A sinalização ─────────────────────────────────────────────────────────────────────────────────────────────────

test("JULIA_ATIVA: desligada em produção, ligada na prévia; o valor explícito manda", () => {
  assert.equal(juliaLigadaNoAmbiente({ VERCEL_ENV: "production" }), false);
  assert.equal(juliaLigadaNoAmbiente({ VERCEL_ENV: "preview" }), true);
  assert.equal(juliaLigadaNoAmbiente({}), false, "laboratório e local: desligada");
  assert.equal(juliaLigadaNoAmbiente({ VERCEL_ENV: "production", NEXT_PUBLIC_JULIA_ATIVA: "on" }), true);
  assert.equal(juliaLigadaNoAmbiente({ VERCEL_ENV: "preview", NEXT_PUBLIC_JULIA_ATIVA: "off" }), false);
});

test("a conta de teste vê a Júlia mesmo com a sinalização desligada; a conta real e o visitante não", () => {
  assert.equal(juliaVisivel(false, true), true);
  assert.equal(juliaVisivel(false, false), false);
  assert.equal(juliaVisivel(false, undefined), false);
  assert.equal(juliaVisivel(true, undefined), true);
});

test("a JULIA_ATIVA mora em lib/flags.ts e lê o ambiente pela função pura", () => {
  assert.match(ler("src/lib/flags.ts"), /export const JULIA_ATIVA = juliaLigadaNoAmbiente\(\{ NEXT_PUBLIC_JULIA_ATIVA: process\.env\.NEXT_PUBLIC_JULIA_ATIVA, VERCEL_ENV: process\.env\.VERCEL_ENV \}\);/);
});

// ── Os estados ────────────────────────────────────────────────────────────────────────────────────────────────────

function correr(...eventos: Parameters<typeof proximoEstadoJulia>[1][]): EstadoJulia {
  return eventos.reduce(proximoEstadoJulia, ESTADO_INICIAL_JULIA);
}

test("tocar no botão abre a folha de consentimento; o microfone ainda não é pedido", () => {
  const e = correr({ tipo: "tocar" });
  assert.equal(e.fase, "consentimento");
  assert.equal(pedeMicrofone(e), false);
});

test("só «Começar a conversa» leva ao pedido do microfone", () => {
  const e = correr({ tipo: "tocar" }, { tipo: "comecar" });
  assert.equal(e.fase, "ligando");
  assert.equal(pedeMicrofone(e), true);
  assert.equal(pedeMicrofone(ESTADO_INICIAL_JULIA), false);
});

test("fechar a folha sem consentir volta ao botão, e o próximo toque mostra a folha outra vez", () => {
  const e = correr({ tipo: "tocar" }, { tipo: "fechar" });
  assert.equal(e.fase, "fechado");
  assert.equal(proximoEstadoJulia(e, { tipo: "tocar" }).fase, "consentimento");
});

test("depois de consentir, uma segunda conversa na mesma visita não repete a folha", () => {
  const e = correr({ tipo: "tocar" }, { tipo: "comecar" }, { tipo: "ligou" }, { tipo: "encerrar" }, { tipo: "voltar" }, { tipo: "tocar" });
  assert.equal(e.fase, "ligando");
});

test("microfone negado, falha e fecho", () => {
  assert.equal(correr({ tipo: "tocar" }, { tipo: "comecar" }, { tipo: "microfone-negado" }).fase, "microfone-negado");
  assert.equal(correr({ tipo: "tocar" }, { tipo: "comecar" }, { tipo: "falhou" }).fase, "falha");
  assert.equal(correr({ tipo: "tocar" }, { tipo: "comecar" }, { tipo: "ligou" }).fase, "conversa");
  assert.equal(correr({ tipo: "tocar" }, { tipo: "comecar" }, { tipo: "ligou" }, { tipo: "desligou", motivo: "error" }).fase, "falha");
  assert.equal(correr({ tipo: "tocar" }, { tipo: "comecar" }, { tipo: "ligou" }, { tipo: "desligou", motivo: "agent" }).fase, "fecho");
  assert.equal(correr({ tipo: "tocar" }, { tipo: "comecar" }, { tipo: "ligou" }, { tipo: "encerrar" }).fase, "fecho");
});

test("tentar de novo, depois do microfone negado ou da falha, volta a ligar sem repetir a folha", () => {
  assert.equal(correr({ tipo: "tocar" }, { tipo: "comecar" }, { tipo: "microfone-negado" }, { tipo: "tentar-de-novo" }).fase, "ligando");
  assert.equal(correr({ tipo: "tocar" }, { tipo: "comecar" }, { tipo: "falhou" }, { tipo: "tentar-de-novo" }).fase, "ligando");
});

test("um evento fora de hora não muda o estado (ex.: «ligou» com a folha aberta)", () => {
  const e = correr({ tipo: "tocar" });
  assert.equal(proximoEstadoJulia(e, { tipo: "ligou" }), e);
  assert.equal(proximoEstadoJulia(ESTADO_INICIAL_JULIA, { tipo: "comecar" }), ESTADO_INICIAL_JULIA);
});

test("o erro do pedido do microfone: recusa é «microfone negado»; o resto é falha", () => {
  assert.equal(desfechoDoMicrofone("NotAllowedError"), "microfone-negado");
  assert.equal(desfechoDoMicrofone("SecurityError"), "microfone-negado");
  assert.equal(desfechoDoMicrofone("AbortError"), "falhou");
  assert.equal(desfechoDoMicrofone(undefined), "falhou");
});

// ── O componente e a página ───────────────────────────────────────────────────────────────────────────────────────

const COMPONENTE = "src/components/julia/julia-secao.tsx";
const PAGINA = "src/app/(public)/para-proprietarios/page.tsx";

function ficheiros(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    return statSync(p).isDirectory() ? ficheiros(p) : /\.(ts|tsx)$/.test(n) && !/\.test\.ts$/.test(n) ? [p] : [];
  });
}

test("a ElevenLabs nunca entra por import estático: só o import() do componente, ao tocar", () => {
  const estaticos = ficheiros("src").filter((p) => /^\s*import[^(]*from\s+["']@elevenlabs\//m.test(ler(p)));
  assert.deepEqual(estaticos, []);
  const c = ler(COMPONENTE);
  assert.match(c, /await import\("@elevenlabs\/client"\)/);
  const usos = ficheiros("src").filter((p) => ler(p).includes("@elevenlabs/"));
  assert.deepEqual(usos, [COMPONENTE]);
});

test("o pedido do microfone só acontece na fase «ligando» (depois do consentimento)", () => {
  const c = ler(COMPONENTE);
  // Asserção alterada (cura da mordida da Pista 3 no #4909, 19/12): o getUserMedia mora na dependência injetada da
  // SessaoJulia (src/lib/julia/sessao.ts), e a sessão só liga depois da guarda do consentimento.
  assert.equal((c.match(/getUserMedia\(/g) ?? []).length, 1);
  assert.match(c, /if \(!pedeMicrofone\(estado\)\) return;\s*void sessao\.ligar\(\);/);
});

test("o componente escreve com as constantes, nunca com os textos à mão", () => {
  const c = ler(COMPONENTE);
  for (const t of ["Começar a conversa", "Prefiro escrever", "Encerrar a conversa", "Verifique sua conexão", "Fale com a Viva", "entra em contato"]) {
    assert.ok(!c.includes(t), `texto à mão no componente: ${t}`);
  }
  assert.match(c, /TEXTOS_JULIA\.comecar/);
  assert.match(c, /JULIA_FOLHA_TEXTO\.antes/);
});

test("a página de proprietários põe a seção da Júlia com a sinalização do ambiente; o componente junta a conta de teste", () => {
  const p = ler(PAGINA);
  assert.match(p, /<JuliaSecao ligadaNoAmbiente=\{JULIA_ATIVA\} agenteId=\{process\.env\.NEXT_PUBLIC_JULIA_AGENTE_ID \?\? null\} \/>/);
  const c = ler(COMPONENTE);
  assert.match(c, /juliaVisivel\(ligadaNoAmbiente, user\?\.isTeste\)/);
  assert.match(c, /if \(!visivel\) return null;/);
});

test("«Escrever para a Viva» e «Prefiro escrever» levam ao contato de hoje", () => {
  const c = ler(COMPONENTE);
  assert.match(c, /HREF_FALE_COM_A_VIVA/);
});
