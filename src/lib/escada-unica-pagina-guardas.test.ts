/*
  Trava da escada ÚNICA em /para-proprietarios. Palavra do Daniel (14/12/2026, pelo Gerente): a escada fica 12, 10, 8 e 6
  por número de imóveis. A página lê a constante única da escada aprovada e nenhum outro bloco mostra outra escada.
  Origem: a ronda de prova das 12h leu uma escada por valor de contrato (7%, 6% e 5%).
  A constante única: FAIXAS_COMISSAO_PADRAO (src/lib/cobranca/regra.ts). A página só a mostra por escadaTaxasItens(),
  e o "de 12% a 6%" da frase vem de TAXA_MAIOR_TEXTO/TAXA_MENOR_TEXTO, feitos da mesma constante.
  O que esta trava fixa:
    • a escada mostrada é a aprovada, escrita aqui à mão;
    • a página desenha a escada uma vez só, por escadaTaxasItens() e sem argumento (lê a constante, não outra lista);
    • a página e os componentes dela não escrevem percentagem nenhuma à mão;
    • nenhum texto da página nem dos módulos de onde ela lê põe taxa por valor de contrato;
    • nenhum texto da página mostra 7% ou 5% (as taxas da escada concorrente que não existem na aprovada).
  A página mostrada, também em produção, tem a e2e t9462 (prova ao vivo do E805), com a asserção negativa equivalente.
  Roda: node --test src/lib/escada-unica-pagina-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { FAIXAS_COMISSAO_PADRAO, INTRO_ESCADA_TAXAS, TAXA_MAIOR_TEXTO, TAXA_MENOR_TEXTO, escadaTaxasItens } from "./cobranca/regra.ts";
import { TEXTO_CARTEIRAS } from "../config/planos.ts";
import { COMPARE_RODAPE, DIFERENCIAIS_VIVA, EXEMPLO_TAXA_VIVA } from "../config/compare-precos.ts";
import { AVISO_APROVACAO, PUBLICAMOS_PARA_VOCE_TEXTO } from "./ajuda-publicacao/ajuda.ts";
import { BOTAO_SIMULADOR_PUBLICO, NOTA_SIMULADOR_NA_CONTA, TEASER_SIMULADOR } from "./simulador-na-conta.ts";
import { CAUCAO_FRASE, CAUCAO_REGRA_PUBLICA } from "./faixas.ts";

const ESCADA_APROVADA = ["1–2 imóveis: 12%", "3–5 imóveis: 10%", "6–15 imóveis: 8%", "16–19 imóveis: 6%"];
// Uma taxa posta por valor de contrato: "contratos até R$ 10 mil: 7%", "valor do contrato acima de R$ 20.000 — 6%"…
const POR_VALOR_DE_CONTRATO =
  /(?:R\$\s?\d|valor (?:total )?d[oe] contrato|contratos? (?:de )?(?:até|acima|a partir|entre|maiores|menores))[^\n%]{0,80}?\d+(?:,\d+)?\s*%/i;
const TAXA_CONCORRENTE = /(?<![\d,])[75](?:,\d+)?\s*%/;
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");
const PAGINA = "src/app/(public)/para-proprietarios/page.tsx";
const COMPONENTES = [
  "src/components/precos/comparativo-precos.tsx",
  "src/components/institucional/banner-topo.tsx",
  "src/components/institucional/foto-cartao.tsx",
  "src/components/institucional/cartoes-valor-proprietarios.tsx",
  "src/components/institucional/foto-so-no-computador.tsx",
];

test("a escada da página é a aprovada (12, 10, 8 e 6 por imóveis) e sai da constante única", () => {
  assert.deepEqual(escadaTaxasItens(), ESCADA_APROVADA);
  assert.deepEqual(escadaTaxasItens(FAIXAS_COMISSAO_PADRAO), ESCADA_APROVADA);
  assert.equal(TAXA_MAIOR_TEXTO, "12%");
  assert.equal(TAXA_MENOR_TEXTO, "6%");
});

test("/para-proprietarios desenha a escada uma vez só, por escadaTaxasItens() sem outra lista", () => {
  const p = fonteSemComentarios(ler(PAGINA));
  assert.equal((p.match(/escadaTaxasItens\(/g) ?? []).length, 1, "uma escada só na página");
  assert.match(p, /\{escadaTaxasItens\(\)\.map\(/, "sem argumento: lê FAIXAS_COMISSAO_PADRAO");
  // Nenhuma outra forma da escada nem outra lista de faixas na página.
  assert.doesNotMatch(p, /escadaTaxasCurta|escadaTaxasTexto|FRASE_ESCADA_TAXAS|rotuloFaixaTaxa|FAIXAS_[A-Z_]+|faixasVigentes/);
  for (const c of COMPONENTES) {
    assert.doesNotMatch(fonteSemComentarios(ler(c)), /escadaTaxas|FRASE_ESCADA_TAXAS|rotuloFaixaTaxa|FAIXAS_[A-Z_]+|faixasVigentes/, c);
  }
});

test("/para-proprietarios e os componentes dela não escrevem percentagem à mão", () => {
  for (const f of [PAGINA, ...COMPONENTES]) {
    const achado = fonteSemComentarios(ler(f)).match(/.{0,50}\d+(?:,\d+)?\s*%.{0,30}/);
    assert.equal(achado, null, `${f}: «${achado?.[0]}» (as percentagens vêm das constantes)`);
  }
});

test("nenhum texto da página põe taxa por valor de contrato, nem 7% ou 5%", () => {
  const mostrados = [
    INTRO_ESCADA_TAXAS,
    ...escadaTaxasItens(),
    TEXTO_CARTEIRAS,
    EXEMPLO_TAXA_VIVA.texto,
    EXEMPLO_TAXA_VIVA.pct,
    COMPARE_RODAPE,
    ...DIFERENCIAIS_VIVA.map(String),
    AVISO_APROVACAO,
    PUBLICAMOS_PARA_VOCE_TEXTO,
    BOTAO_SIMULADOR_PUBLICO,
    NOTA_SIMULADOR_NA_CONTA,
    TEASER_SIMULADOR,
    CAUCAO_FRASE,
    CAUCAO_REGRA_PUBLICA,
  ];
  for (const t of mostrados) {
    assert.doesNotMatch(String(t), POR_VALOR_DE_CONTRATO, String(t));
    assert.doesNotMatch(String(t), TAXA_CONCORRENTE, String(t));
  }
  for (const f of [PAGINA, ...COMPONENTES]) assert.doesNotMatch(fonteSemComentarios(ler(f)), POR_VALOR_DE_CONTRATO, f);
});
