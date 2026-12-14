/*
  Trava da escada aprovada da taxa (Gerente, 14/12/2026: a ronda das 22h leu em /para-proprietarios uma tabela granular
  que NÃO é a aprovada — "1 imóvel 12%, 2 a 3 a 11%, 4 a 6 a 10%, 7 a 10 a 9%, 11 a 14 a 8%, 15 a 19 a 7%, 20+ negociada").
  A escada aprovada, escrita aqui à mão (nunca lida da própria regra): 1 a 2 imóveis 12%, 3 a 5 10%, 6 a 15 8%,
  16 a 19 6%, 20 ou mais negociada. A trava fixa as quatro faixas nas três fontes que as guardam:
    • a regra (FAIXAS_COMISSAO_PADRAO), que a página, a frase única e o prompt da Viva leem;
    • a tabela faixas_comissao, pela última migração que a reescreve (0344), que o servidor lê na cobrança;
    • a linha das carteiras: a partir de 20 imóveis, sem taxa publicada.
  A página inteira, mostrada, tem a e2e t9462 (que roda também em produção, na prova ao vivo do E805).
  Roda: node --test src/lib/escada-taxa-exata-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { FAIXAS_COMISSAO_PADRAO, escadaTaxasItens, escadaTaxasTexto } from "./cobranca/regra.ts";
import { TEXTO_CARTEIRAS } from "../config/planos.ts";
import { FRASE_ESCADA_TAXAS } from "../config/textos-regulados.ts";

const APROVADA = [
  { minImoveis: 1, maxImoveis: 2, taxa: 0.12 },
  { minImoveis: 3, maxImoveis: 5, taxa: 0.1 },
  { minImoveis: 6, maxImoveis: 15, taxa: 0.08 },
  { minImoveis: 16, maxImoveis: null, taxa: 0.06 },
];
const ITENS = ["1–2 imóveis: 12%", "3–5 imóveis: 10%", "6–15 imóveis: 8%", "16–19 imóveis: 6%"];

test("1. a regra é a escada aprovada: quatro faixas exactas, e a linha mostrada de cada uma", () => {
  assert.deepEqual(FAIXAS_COMISSAO_PADRAO, APROVADA);
  assert.deepEqual(escadaTaxasItens(), ITENS);
  assert.equal(escadaTaxasTexto(), ITENS.join(" · "));
  assert.ok(FRASE_ESCADA_TAXAS.includes(ITENS.join(" · ")));
  assert.doesNotMatch(FRASE_ESCADA_TAXAS, /(?<![\d,])(?:11|9|7)\s*%/);
});

test("2. a partir de 20 imóveis a condição é negociada: a linha das carteiras, sem taxa", () => {
  assert.equal(TEXTO_CARTEIRAS, "Carteira a partir de 20 imóveis ou administradora de imóveis: fale com a Viva.");
  assert.doesNotMatch(TEXTO_CARTEIRAS, /%/);
});

test("3. a tabela faixas_comissao: a última migração que a reescreve grava as mesmas quatro faixas", () => {
  const migracoes = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort();
  const queGravam = migracoes.filter((f) => /insert into public\.faixas_comissao/i.test(readFileSync(`supabase/migrations/${f}`, "utf8")));
  const ultima = queGravam.at(-1)!;
  assert.equal(ultima, "0344_escada_sem_gestor_078.sql", "nenhuma migração depois da 0344 regrava as faixas");
  const sql = readFileSync(`supabase/migrations/${ultima}`, "utf8");
  const linhas = [...sql.matchAll(/\((\d+),\s*(\d+|null),\s*(0?\.\d+)\)/g)].map(([, a, b, t]) => ({
    minImoveis: Number(a),
    maxImoveis: b === "null" ? null : Number(b),
    taxa: Number(t),
  }));
  assert.deepEqual(linhas, APROVADA);
});
