/*
  Guarda: qualquer exemplo público que diga "Com N imóveis … X%" tem de bater com a escada aprovada
  (faixaPorImoveisAtivos: 1–2 = 12%, 3–5 = 10%, 6–15 = 8%, 16–19 = 6%).
  Origem: correcção do Gerente de 13/12/2026, ronda de prova das 09h em /para-proprietarios, que leu
  "Com 2 imóveis a taxa cai para 8%". Com 2 imóveis a taxa é 12%; 8% é a faixa dos 6 aos 15.
  A frase não está no código de hoje nem em nenhuma deployment de produção de 13/12 (ver o PR): esta guarda
  impede que ela, ou outra parecida, entre numa superfície pública.
  Roda: node --test src/lib/exemplo-taxa-escada-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { faixaPorImoveisAtivos, pctTexto } from "./cobranca/regra.ts";
import { FAQ } from "./atendimento/faq.ts";
import { GUIAS, textoDoGuia } from "./guias/guias.ts";
import { llmsTxt, llmsFullTxt } from "./seo/llms.ts";
import { perguntasCidade } from "./seo/anuncio-cidade.ts";
import { EXEMPLO_TAXA_VIVA, COMPARE_ALUGUEL, COMPARE_MESES } from "../config/compare-precos.ts";
import { comissaoSobreContrato } from "./cobranca/regra.ts";

const RAIZ = new URL("../../", import.meta.url).pathname;

/** "Com 2 imóveis a taxa cai para 8%", "com 3 imóveis ativos, 10%"… → [{ n, pct }]. Só número de imóveis exato (não faixas "1–2"). */
function exemplosComImoveis(texto: string): { n: number; pct: string; trecho: string }[] {
  const re = /\bcom\s+(\d+)\s+im[óo]ve(?:l|is)\b(?![^.%]{0,15}?\bou mais\b)([^.%\n]{0,60}?)(\d+(?:,\d+)?)\s?%/gi;
  const achados: { n: number; pct: string; trecho: string }[] = [];
  for (const m of texto.matchAll(re)) achados.push({ n: Number(m[1]), pct: `${m[3]}%`, trecho: m[0] });
  return achados;
}

function arquivos(dir: string): string[] {
  const fora = /node_modules|\.next|\.test\.|\/tests?\//;
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (fora.test(p)) continue;
    if (statSync(p).isDirectory()) out.push(...arquivos(p));
    else if (/\.(tsx?|html|md|json)$/.test(nome)) out.push(p);
  }
  return out;
}

test("o detector apanha a frase da ronda e deixa passar a escada certa", () => {
  const errada = "Com 2 imóveis a taxa cai para 8% do valor mensal × os meses do período.";
  assert.deepEqual(exemplosComImoveis(errada).map(({ n, pct }) => ({ n, pct })), [{ n: 2, pct: "8%" }]);
  assert.notEqual(pctTexto(faixaPorImoveisAtivos(2).taxa), "8%");
  for (const certa of ["Com 2 imóveis a taxa é 12%.", "Com 6 imóveis a taxa cai para 8%.", "Com 16 imóveis, 6%."]) {
    for (const { n, pct } of exemplosComImoveis(certa)) assert.equal(pct, pctTexto(faixaPorImoveisAtivos(n).taxa), certa);
  }
});

test("superfícies públicas (src/app/(public), componentes, config, lib, public/): todo 'Com N imóveis … X%' bate com a escada", () => {
  const raizes = ["src/app/(public)", "src/components", "src/config", "src/lib", "public"].map((r) => join(RAIZ, r));
  const erros: string[] = [];
  for (const f of raizes.flatMap(arquivos)) {
    for (const { n, pct, trecho } of exemplosComImoveis(readFileSync(f, "utf8"))) {
      const certo = pctTexto(faixaPorImoveisAtivos(n).taxa);
      if (pct !== certo) erros.push(`${f.replace(RAIZ, "")}: "${trecho}" — com ${n} imóveis a taxa é ${certo}`);
    }
  }
  assert.deepEqual(erros, []);
});

test("textos montados (FAQ, guias, cidades, llms.txt) também batem com a escada", () => {
  const textos = [
    ...FAQ.map((p) => p.resposta),
    ...GUIAS.map((g) => textoDoGuia(g)),
    ...perguntasCidade("Uberlândia").map((p) => p.resposta),
    llmsTxt("https://x"),
    llmsFullTxt("https://x"),
  ];
  for (const t of textos) {
    for (const { n, pct, trecho } of exemplosComImoveis(t)) assert.equal(pct, pctTexto(faixaPorImoveisAtivos(n).taxa), trecho);
  }
});

test("/para-proprietarios: o exemplo em reais do Compare é o de 1 imóvel, 12%, R$ 4.320 × 3 = R$ 1.555,20", () => {
  assert.equal(EXEMPLO_TAXA_VIVA.pct, "12%");
  assert.equal(EXEMPLO_TAXA_VIVA.pct, pctTexto(faixaPorImoveisAtivos(1).taxa));
  assert.equal(EXEMPLO_TAXA_VIVA.valor, comissaoSobreContrato(COMPARE_ALUGUEL, COMPARE_MESES, 0.12));
  assert.equal(EXEMPLO_TAXA_VIVA.valor, 1555.2);
  assert.match(EXEMPLO_TAXA_VIVA.texto, /^R\$\s1\.555,20 de taxa de serviço/);
});
