/*
  Caução: a verdade de hoje em todo o lado (decisão do coordenador, ronda do Gerente de 14/12; substitui a frase única
  "Guardada na Viva" das ferramentas). Uma constante só: a frase pública regulada CAUCAO_FRASE (lib/faixas.ts, fonte
  E776 reexportada por config/textos-regulados.ts) — "paga direto ao proprietário, a Viva não recebe nem segura esse
  dinheiro". Os mockups com "Guardada na Viva" ficam como a versão DEPOIS da transformação do dinheiro; as telas
  construídas mostram a de hoje.
   1. A trava: com a flag da transformação desligada (TRANSFORMACAO_DINHEIRO_ATIVA), nenhum texto construído (src/,
      sem testes e sem comentários) diz "Guardada na Viva", que a Viva "retém" ou que "guarda a caução". As negações
      ("não retém", "nunca recebe nem retém", "não recebe nem guarda a caução") são a verdade de hoje e passam.
   2. As superfícies das ferramentas leem a constante: o cartão Garantia locatícia do índice, o "Como funciona a
      caução" de /dashboard/garantias, a regra "Onde fica" da tela 17, o aviso da tela 16 (CX-3) e a nota do fim de
      Todas as ferramentas (CX-4). Das notas saem as menções que ainda não existem: a poupança da caução e o parceiro.
  Roda: node --test src/lib/caucao-verdade-de-hoje.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { CAUCAO_FRASE } from "./faixas.ts";
import { TRANSFORMACAO_DINHEIRO_ATIVA } from "./flags.ts";
import { REGRAS_CAUCAO_VISIVEIS } from "./ferramentas/garantia-tela.ts";

/** "Guardada na Viva" em qualquer forma; "retém" e "guarda a caução" só quando não vêm negados. */
const SEMPRE = /guardad[ao]s? na viva/gi;
const SE_AFIRMA = /\bret[ée]m\b|\bguarda a cau[çc][ãa]o\b/gi;
const NEGADO = /\b(?:não|nunca|nem)\b[^.;:!?]{0,30}$/i;

function textosDaTransformacao(fonte: string): string[] {
  const achados: string[] = [];
  for (const m of fonte.matchAll(SEMPRE)) achados.push(m[0]);
  for (const m of fonte.matchAll(SE_AFIRMA)) if (!NEGADO.test(fonte.slice(Math.max(0, m.index! - 40), m.index))) achados.push(m[0]);
  return achados;
}

function construidos(dir: string): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    if (n === "node_modules" || n.startsWith(".")) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...construidos(p));
    else if (/\.(ts|tsx|mts)$/.test(n) && !/\.(test|spec)\.(ts|tsx|mts)$/.test(n)) out.push(p);
  }
  return out;
}

test("T1 (trava): com a transformação desligada, nenhum texto construído diz que a Viva guarda ou retém a caução", { skip: TRANSFORMACAO_DINHEIRO_ATIVA }, () => {
  const fora: string[] = [];
  for (const f of construidos("src")) {
    const achados = textosDaTransformacao(fonteSemComentarios(readFileSync(f, "utf8")));
    if (achados.length) fora.push(`${f}: ${achados.join(", ")}`);
  }
  assert.deepEqual(fora, []);
});

test("T1b: a trava sabe o que é a versão depois da transformação e o que é a verdade de hoje", () => {
  assert.deepEqual(textosDaTransformacao("Onde fica: Guardada na Viva."), ["Guardada na Viva"]);
  assert.deepEqual(textosDaTransformacao("R$ 4.100 guardados na Viva"), ["guardados na Viva"]);
  assert.deepEqual(textosDaTransformacao("A Viva retém a caução até a saída."), ["retém"]);
  assert.deepEqual(textosDaTransformacao("A plataforma guarda a caução."), ["guarda a caução"]);
  assert.deepEqual(textosDaTransformacao("A plataforma não retém valores."), []);
  assert.deepEqual(textosDaTransformacao("nunca recebe nem retém o valor"), []);
  assert.deepEqual(textosDaTransformacao("A Viva Nomads não recebe nem guarda a caução."), []);
  assert.deepEqual(textosDaTransformacao("Não é fiadora. A Viva retém a caução."), ["retém"], "a negação de outra frase não vale");
});

test("T2: a flag da transformação do dinheiro existe, desligada por padrão, e está na lista das chaves", () => {
  const flags = readFileSync("src/lib/flags.ts", "utf8");
  assert.match(flags, /export const TRANSFORMACAO_DINHEIRO_ATIVA = process\.env\.NEXT_PUBLIC_TRANSFORMACAO_DINHEIRO === "on";/);
  assert.match(readFileSync("src/config/chaves-ambiente.ts", "utf8"), /nome: "TRANSFORMACAO_DINHEIRO_ATIVA"[^}]*variavel: "NEXT_PUBLIC_TRANSFORMACAO_DINHEIRO"/);
});

test("T3: a constante é a frase pública regulada, e a tela 17 diz onde fica por ela", () => {
  assert.equal(CAUCAO_FRASE, "Caução de até 3 vezes o valor mensal, paga direto ao proprietário — a Viva não recebe nem segura esse dinheiro.");
  assert.equal(REGRAS_CAUCAO_VISIVEIS.find((r) => r.rotulo === "Onde fica")?.valor, CAUCAO_FRASE);
});

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const D = "src/app/(dashboard)/dashboard/";

test("T4: o cartão do índice, o acordeão das Garantias e o aviso da tela 16 (CX-3) leem a constante", () => {
  const indice = ler(`${D}ferramentas/page.tsx`);
  assert.match(indice, /const CAUCAO_DA_GARANTIA = CAUCAO_FRASE;/);
  const garantias = ler(`${D}garantias/garantias-client.tsx`);
  const acordeao = garantias.slice(garantias.indexOf('data-testid="caucao-como-funciona"'), garantias.indexOf("</details>"));
  assert.match(acordeao, /<li>\{CAUCAO_FRASE\}<\/li>/);
  assert.doesNotMatch(garantias, /nunca fica com a plataforma|paga direto a você/);
  const contratos = ler(`${D}contratos/contratos-client.tsx`);
  assert.match(contratos, /<Lock [^>]*\/>\s*<span>\{REGRA_PAGAMENTO\} \{CAUCAO_FRASE\}<\/span>/);
});

test("T5: a nota do fim de Todas as ferramentas (CX-4) lê a constante, sem a poupança da caução nem o parceiro", () => {
  const indice = ler(`${D}ferramentas/page.tsx`);
  const nota = indice.slice(indice.indexOf("<strong>calcula, conecta e documenta</strong>"), indice.indexOf("</span>", indice.indexOf("calcula, conecta e documenta")));
  assert.match(nota, /<\/strong> — o valor mensal vai direto ao proprietário\. \{CAUCAO_FRASE\}\s*$/);
  assert.doesNotMatch(nota, /poupança|parceiro|seguros|retém/);
});
