/**
 * ORDEM-DUET-2124 (classe B): a "caução parcelada" sai de todas as superfícies públicas, do assistente e das FAQs.
 * Nenhum código a cobra (E1322 tirou a escolha do fechamento); o que resta é texto que promete o que não existe.
 *
 * P1 — procura global: nenhum texto literal (string) em src/ (fora de testes) nem em public/*.html diz a caução
 *      parcelada ou equivalentes ("parcelada no cartão", "parcelar a caução", "caução em 12x").
 * P2 — o resumo da busca, mesmo com ?garantia=caucao_parcelada na URL (link antigo), não diz "parcelada".
 * P3 — a negociação não tem mais o item (nem atrás de chave): itensDisponiveis e normalizarNegociacao o descartam.
 * P4 — o rótulo histórico de uma garantia gravada como caucao_parcelada diz só "Caução".
 * P5 — a chave morta NEXT_PUBLIC_CAUCAO_PARCELADA_UI e o catálogo GARANTIAS_FAIXA saem.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { FILTROS_PAINEL_VAZIOS, resumoFiltros } from "./busca/painel-filtros.ts";
import { ITENS_NEGOCIAVEIS, itensDisponiveis, normalizarNegociacao } from "./anuncio/negociacao.ts";
import * as faixas from "./faixas.ts";

const RAIZ = join(import.meta.dirname, "..", "..");

/** As variantes do termo, em texto para pessoas (as chaves gravadas, com "_", não casam). */
export const TERMO_PARCELADA = /cau[cç][aã]o\s+parcelad|parcelad[ao]\s+no\s+cart|parcelar\s+a\s+cau|cau[cç][aã]o\s+em\s+\d+\s*x/i;
/** Pista 3 (ORDEM-DUET-2131): o mesmo texto que fale da caução E de parcelas/vezes/cartão (outras palavras, mesma promessa). */
export const CAUCAO_A_PRAZO = (l: string) => /cau[cç][aã]o(?!_)/i.test(l) && /(?<!_)parcel|em\s+(?:at[eé]\s+)?\d+\s*(?:x\b|vezes)|no\s+cart[aã]o|a\s+prazo/i.test(l);

/** ORDEM-DUET-2139: "em partes" (ou "em duas/várias partes", "por partes") na MESMA FRASE que a caução. A frase corta em
 * . ! ? : ; — assim "A devolução pode sair em partes:" do simulador (a devolução, frase sem "caução") não casa. O rótulo
 * "Caução:" não corta: junta-se à frase que introduz ("Caução: …, paga em partes" casa). */
export const CAUCAO_EM_PARTES = (l: string) =>
  l.replace(/\b(cau[cç][aã]o)\s*:\s*/gi, "$1 ").split(/(?<=[.!?:;])\s+/).some((f) => /cau[cç][aã]o(?!_)/i.test(f) && /\b(?:em\s+(?:\w+\s+)?partes|por\s+partes)\b/i.test(f));

/** Textos literais entre aspas, crases ou dentro de JSX (">…<") de um ficheiro. */
function literais(fonte: string): string[] {
  const out: string[] = [];
  for (const m of fonte.matchAll(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`|>[^<>{}]+</g)) out.push(m[0]);
  return out;
}

function arquivos(dir: string, filtro: (f: string) => boolean): string[] {
  const out: string[] = [];
  for (const nome of readdirSync(dir)) {
    const p = join(dir, nome);
    if (statSync(p).isDirectory()) out.push(...arquivos(p, filtro));
    else if (filtro(p)) out.push(p);
  }
  return out;
}

test("P1 — procura global: nenhum texto de src/ nem de public/*.html diz a caução parcelada (ou equivalente)", () => {
  const fontes = [
    ...arquivos(join(RAIZ, "src"), (f) => /\.(tsx?|mjs|json|md)$/.test(f) && !/\.test\.|harness/.test(f)),
    ...arquivos(join(RAIZ, "public"), (f) => /\.html?$/.test(f)),
  ];
  assert.ok(fontes.length > 500, "a procura passou pelos ficheiros");
  const achados: string[] = [];
  for (const f of fontes) {
    for (const l of literais(readFileSync(f, "utf8"))) if (TERMO_PARCELADA.test(l) || CAUCAO_A_PRAZO(l)) achados.push(`${relative(RAIZ, f)}: ${l.slice(0, 90)}`);
  }
  assert.deepEqual(achados, []);
});

test("P1b — a procura morde: cada variante casa, a chave gravada não", () => {
  for (const s of ["Caução parcelada", "caucao parcelada", "parcelada no cartão", "Parcelado no cartão", "parcelar a caução", "caução em 12x"]) {
    assert.match(s, TERMO_PARCELADA, s);
  }
  assert.doesNotMatch("caucao_parcelada", TERMO_PARCELADA);
  for (const s of ["Caução: à vista ou em até 12x no cartão", "caução em 10 vezes", "com parcelamento da caução", "caução parcelável", "Caução dividida em parcelas", "Caução em 6 parcelas", "caução a prazo", "Caução paga no cartão"]) assert.ok(CAUCAO_A_PRAZO(s), s);
  assert.equal(CAUCAO_A_PRAZO("caucao_parcelada"), false, "a chave gravada não casa");
  assert.equal(CAUCAO_A_PRAZO("Caução de até 3 vezes o valor mensal"), false, "o teto da caução não é parcelamento");
  assert.deepEqual(literais(`const a = "Caução parcelada"; <p>Caução parcelada</p>`).filter((l) => TERMO_PARCELADA.test(l)).length, 2);
});

/** Pista 3 (ORDEM-DUET-2143): as fontes e a procura do P7 numa função cada, para a mordida provar o alcance. */
function fontesDoP7(): string[] {
  return [
    ...arquivos(join(RAIZ, "src"), (f) => /\.(tsx?|mjs|json|md)$/.test(f) && !/\.test\.|harness/.test(f)),
    ...arquivos(join(RAIZ, "public"), (f) => /\.html?$/.test(f)),
  ];
}
/** Lê os literais E as linhas cruas: o extrator de literais pode perder o compasso das aspas (aconteceu no faq.ts) e parte
 * a frase em JSX com interpolação ("da caução de {…}, paga em partes, em {…}."). */
function achadosEmPartes(nome: string, fonte: string): string[] {
  const out: string[] = [];
  for (const l of new Set([...literais(fonte), ...fonte.split("\n")])) if (CAUCAO_EM_PARTES(l)) out.push(`${nome}: ${l.trim().slice(0, 90)}`);
  return out;
}

test("P7 — a caução não se diz paga \"em partes\" (ORDEM-DUET-2139): procura global e mordida", () => {
  const fontes = fontesDoP7();
  const achados = fontes.flatMap((f) => achadosEmPartes(relative(RAIZ, f), readFileSync(f, "utf8")));
  assert.deepEqual(achados, []);
  // Pista 3 (ORDEM-DUET-2143): a procura prova o próprio alcance — public/ entra, e as linhas cruas apanham a frase em JSX
  // com interpolação no meio (o extrator de literais parte-a em pedaços sem "caução").
  assert.ok(fontes.some((f) => relative(RAIZ, f) === join("public", "apresentacao.html")), "public/apresentacao.html entra na procura");
  assert.ok(fontes.some((f) => relative(RAIZ, f) === join("src", "lib", "atendimento", "faq.ts")), "src/ entra na procura");
  const jsx = `        da caução de {formatBRL(acerto.caucaoTotal)}, paga em partes, em {dataBR(acerto.dataDevolucao)}.`;
  assert.ok(achadosEmPartes("x.tsx", jsx).length > 0, "JSX com interpolação no meio da frase");
  assert.ok(achadosEmPartes("x.html", `<p>Caução: pago à vista ou em partes (Pix ou boleto).</p>`).length > 0, "HTML");
  for (const s of ["A caução é de 1 mês, paga em partes, no início de cada bloco.", "Caução: paga direto ao proprietário, em partes.", "Caução: 50% do aluguel, no máximo 3 vezes o valor mensal, paga em partes, no início de cada bloco.", "caução em duas partes", "a caução paga por partes"]) assert.ok(CAUCAO_EM_PARTES(s), s);
  assert.equal(CAUCAO_EM_PARTES("Sem parecer no prazo, a caução fica liberada por inteiro. A devolução pode sair em partes: cada parte confirmada gera um termo, e o último encerra a caução."), false, "a devolução em partes, noutra frase, não casa");
  assert.equal(CAUCAO_EM_PARTES("A caução da proposta, para as duas partes."), false, "as partes do contrato não são parcelamento");
  assert.equal(CAUCAO_EM_PARTES("O bloco pode ser pago em partes."), false, "sem caução na frase, não casa");
});

test("P2 — o resumo da busca com ?garantia=caucao_parcelada (link antigo) não diz parcelada", () => {
  const r = resumoFiltros({ ...FILTROS_PAINEL_VAZIOS, garantia: "caucao_parcelada" });
  assert.doesNotMatch(r, /parcelad/i);
  assert.match(r, /Caução/);
});

test("P3 — a negociação não tem mais o item, nem atrás de chave", () => {
  assert.equal(ITENS_NEGOCIAVEIS.some((i) => (i.chave as string) === "caucao_parcelada"), false);
  assert.equal(itensDisponiveis().some((i) => (i.chave as string) === "caucao_parcelada"), false);
  assert.deepEqual(normalizarNegociacao({ aceita: true, itens: ["meses", "caucao_parcelada"], descontos: [] }).itens, ["meses"]);
});

test("P4 — o rótulo histórico de caucao_parcelada diz só Caução", () => {
  assert.equal(faixas.garantiaLabel("caucao_parcelada"), "Caução");
});

test("P5 — a chave morta e o catálogo antigo saem", () => {
  assert.equal("CAUCAO_PARCELADA_UI" in faixas, false);
  assert.equal("GARANTIAS_FAIXA" in faixas, false);
});

test("P6 — a documentação de QA não manda testar a caução parcelada (ORDEM-DUET-2126)", () => {
  // Instruções que ressuscitariam a opção removida: escolher/alternar "Parcelado", "à vista x parcelado", a parcela da caução.
  const instrucao = /(escolh|altern)[^\n]{0,40}parcelad|vista\s+x\s+parcelad|valor da parcela|emissor(a)? do cart|\(parcelado\)/i;
  const docs = ["docs/PASSO-A-PASSO-GO-LIVE.md", "docs/PROMPT-QA-EXECUCAO.md", "docs/QA-Viva-Nomads.csv", "docs/qa-e2e-guide.md"];
  const achados = docs.flatMap((d) => readFileSync(join(RAIZ, d), "utf8").split("\n").filter((l) => instrucao.test(l) || TERMO_PARCELADA.test(l)).map((l) => `${d}: ${l.slice(0, 90)}`));
  assert.deepEqual(achados, []);
  for (const s of ["escolha **à vista** e depois **parcelado**", "alternar \"À vista\" e \"Parcelado\"", "Caução flexível à vista x parcelado"]) assert.match(s, instrucao, s);
});
