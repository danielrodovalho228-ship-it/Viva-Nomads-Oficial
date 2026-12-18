/*
  E1425 — o Início na primeira carga (rondas de prova das 12h e das 15h de 13/12/2026): a faixa "Não foi possível ler
  agora" aparecia e, 1,5 s depois, a releitura automática (E1093) trazia o painel completo. Duas curas:
   1. Enquanto a releitura automática está a caminho, a faixa de ERRO não aparece: no lugar dela, uma linha calma
      ("A atualizar…"). Se a releitura também falhar (ou já houve uma nos 10 s anteriores), aí sim, a faixa de erro.
   2. Cada leitura falhada deixa UMA linha no registo do servidor com a fonte, o motivo (tempo, sessão ou erro) e o
      tempo desde o início da carga. Antes falhava em silêncio, e a produção não guardava prova nenhuma da causa.
  Roda: node --test src/lib/painel/e1425-inicio-primeira-carga.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { estadoDoAvisoInicio, motivoDaFalhaInicio, linhaDoRegistoSemLeitura, TEXTO_RELENDO_INICIO, INTERVALO_RELEITURA_INICIO_MS } from "./sem-leitura.ts";
import { SessaoNaoConfirmada } from "../supabase/usuario-da-leitura.ts";

const RAIZ = new URL("../../../", import.meta.url);
const fonte = (p: string) => fonteSemComentarios(readFileSync(new URL(p, RAIZ), "utf8"));

test("P1 a primeira falha desta aba: a releitura vai a caminho, a linha é a calma (não a faixa de erro)", () => {
  assert.equal(estadoDoAvisoInicio(null, 1_000_000), "relendo");
  assert.equal(estadoDoAvisoInicio(1_000_000 - INTERVALO_RELEITURA_INICIO_MS, 1_000_000), "relendo");
});

test("P2 a releitura acabou de acontecer e voltou a falhar: a faixa de erro aparece (nunca se esconde a falha)", () => {
  assert.equal(estadoDoAvisoInicio(1_000_000, 1_002_000), "aviso");
  assert.equal(estadoDoAvisoInicio(1_000_000, 1_000_000 + INTERVALO_RELEITURA_INICIO_MS - 1), "aviso");
});

test("P3 a linha calma diz que está a atualizar, sem 'Não foi possível'", () => {
  assert.match(TEXTO_RELENDO_INICIO, /^A atualizar/);
  assert.doesNotMatch(TEXTO_RELENDO_INICIO, /Não foi possível|erro/i);
});

test("P4 o motivo da falha: tempo, sessão ou o nome do erro (nunca a mensagem, que pode trazer dados)", () => {
  assert.equal(motivoDaFalhaInicio(new Error("tempo esgotado")), "tempo");
  assert.equal(motivoDaFalhaInicio(new SessaoNaoConfirmada()), "sessao");
  const e = new TypeError("fetch failed para fulano@exemplo.com");
  assert.equal(motivoDaFalhaInicio(e), "erro:TypeError");
  assert.equal(motivoDaFalhaInicio({ name: "PostgrestError", message: "x" }), "erro:PostgrestError");
  assert.equal(motivoDaFalhaInicio("texto solto"), "erro");
  assert.equal(motivoDaFalhaInicio(null), "erro");
});

test("P5 a linha do registo: prefixo fixo, fonte, motivo e milissegundos inteiros", () => {
  assert.equal(linhaDoRegistoSemLeitura("imoveis", "tempo", 6012.7), "[inicio-sem-leitura] fonte=imoveis motivo=tempo ms=6013");
  assert.equal(linhaDoRegistoSemLeitura("decisoes", "erro:TypeError", 12), "[inicio-sem-leitura] fonte=decisoes motivo=erro:TypeError ms=12");
});

test("P6 o Início regista cada leitura falhada com a fonte, o motivo e o tempo da carga", () => {
  const f = fonte("src/app/(dashboard)/dashboard/inicio-dados.tsx");
  assert.match(f, /const inicioDaCarga = agora\.getTime\(\);/);
  assert.match(
    f,
    /comLimite\(p, LIMITE_LEITURA_INICIO_MS\)\.catch\(\(e: unknown\) => \{\s*semLeitura\.push\(fonte\);\s*console\.warn\(linhaDoRegistoSemLeitura\(fonte, motivoDaFalhaInicio\(e\), Date\.now\(\) - inicioDaCarga\)\);\s*return vazio;/,
  );
});

test("P7 o Início desenha o aviso pelo componente que decide (linha calma ou faixa), uma montagem por carga", () => {
  const f = fonte("src/app/(dashboard)/dashboard/inicio-dados.tsx");
  assert.match(f, /\{semLeitura\.length > 0 && <AvisoSemLeituraInicio key=\{agora\.getTime\(\)\} texto=\{avisoInicioSemLeitura\(semLeitura\) \?\? ""\} \/>\}/);
  assert.doesNotMatch(f, /role="alert" data-testid="inicio-sem-leitura"/, "a faixa não é mais pintada direto pelo servidor");
  assert.doesNotMatch(f, /<RelerInicio \/>/, "a releitura mora no componente do aviso");
});

test("P8 o componente: começa na linha calma, decide pela regra, relê uma vez, e a faixa de erro guarda o testid", () => {
  const c = fonte("src/components/painel/reler-inicio.tsx");
  assert.match(c, /^"use client";/);
  assert.match(c, /export function AvisoSemLeituraInicio\(\{ texto \}: \{ texto: string \}\)/);
  // Asserção alterada (E1425, Dúvida 3 do #4755): a decisão passa por decisaoDaReleitura (a mesma regra, e a aba que
  // não grava a marca vai direto ao aviso). Antes: `return estadoDoAvisoInicio(ultima, Date.now());`.
  assert.match(c, /return decisaoDaReleitura\(\(\) => window\.sessionStorage, Date\.now\(\)\);/);
  assert.match(c, /const \[decisao\] = useState\(\(\) => \(typeof window === "undefined" \? "relendo" : decisaoDestaCarga\(\)\)\);/);
  assert.match(c, /useSyncExternalStore\(semAssinatura, \(\) => decisao, \(\) => "relendo" as const\)/, "o servidor e a hidratação pintam a linha calma");
  assert.match(c, /if \(decisao !== "relendo"\) return;/);
  assert.match(c, /window\.setTimeout\(\(\) => router\.refresh\(\), ESPERA_RELEITURA_INICIO_MS\)/);
  assert.match(c, /window\.clearTimeout\(t\)/);
  assert.match(c, /role="alert" data-testid="inicio-sem-leitura"/);
  assert.match(c, /role="status" data-testid="inicio-relendo"/);
  assert.match(c, /\{TEXTO_RELENDO_INICIO\}/);
});
