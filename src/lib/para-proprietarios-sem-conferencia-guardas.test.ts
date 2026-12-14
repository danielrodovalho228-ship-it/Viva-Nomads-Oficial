/*
  Trava de /para-proprietarios sem «conferência» no sentido da vistoria (Gerente, 14/12/2026, ronda de prova das 09h:
  "/para-proprietarios ainda diz «depois da conferência do imóvel»"). Regra do Daniel de 13/12/2026 (CLAUDE.md): a
  inspeção de entrada e de saída do imóvel chama-se «vistoria» em todo o lado.
  Esta página não tem nenhum dos outros sentidos da palavra (documentos, código de conferência, fiscal, cidade). Por isso
  a trava é inteira: nada do que a página mostra diz «conferência», em nenhuma grafia.
  Lê o que a página mostra por três caminhos:
    • a página e os componentes que ela desenha, sem os comentários;
    • os módulos de texto que ela importa, inteiros;
    • as constantes de texto importadas, pelo valor (o que vai para a tela).
  A página mostrada, também em produção, tem a e2e t9463 (prova ao vivo do E805).
  Roda: node --test src/lib/para-proprietarios-sem-conferencia-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { AVISO_APROVACAO, PUBLICAMOS_PARA_VOCE_TEXTO } from "./ajuda-publicacao/ajuda.ts";
import { CAUCAO_FRASE, CAUCAO_REGRA_PUBLICA } from "./faixas.ts";
import { REGRA_CAUCAO } from "./caucao-regra.ts";
import { INTRO_ESCADA_TAXAS, TAXA_MAIOR_TEXTO, TAXA_MENOR_TEXTO, escadaTaxasItens } from "./cobranca/regra.ts";
import { TEXTO_CARTEIRAS } from "../config/planos.ts";
import { BOTAO_SIMULADOR_PUBLICO, NOTA_SIMULADOR_NA_CONTA, TEASER_SIMULADOR } from "./simulador-na-conta.ts";

const CONFERENCIA = /confer[êe]ncia/i;
const ler = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), "utf8");

// A página e o que ela desenha (o texto está no JSX: lê-se sem os comentários, que podem contar a história).
const TELAS = [
  "src/app/(public)/para-proprietarios/page.tsx",
  "src/components/institucional/banner-topo.tsx",
  "src/components/institucional/foto-cartao.tsx",
  "src/components/institucional/cartoes-valor-proprietarios.tsx",
  "src/components/institucional/foto-so-no-computador.tsx",
  "src/components/precos/comparativo-precos.tsx",
  "src/components/ilustracoes/ilustracao-viva.tsx",
];
// Os módulos de onde vêm os textos da página (inteiros: nenhum deles fala de conferência em sentido nenhum).
const MODULOS = [
  "src/lib/faixas.ts",
  "src/lib/caucao-regra.ts",
  "src/lib/ajuda-publicacao/ajuda.ts",
  "src/lib/simulador-na-conta.ts",
  "src/lib/cartoes-secao.ts",
  "src/lib/seo/estruturados.ts",
  "src/lib/precos-pagina.ts",
  "src/config/compare-precos.ts",
  "src/config/planos.ts",
  "src/config/plano-gestor-publico.ts",
];

test("/para-proprietarios: a página e os componentes que ela desenha não dizem «conferência»", () => {
  for (const p of TELAS) {
    const achado = fonteSemComentarios(ler(p)).match(new RegExp(`.{0,60}${CONFERENCIA.source}.{0,40}`, "i"));
    assert.equal(achado, null, `${p}: «${achado?.[0]}» (a vistoria do imóvel diz-se «vistoria»)`);
  }
});

test("/para-proprietarios: os módulos de texto que a página importa não dizem «conferência»", () => {
  for (const p of MODULOS) {
    const achado = ler(p).match(new RegExp(`.{0,60}${CONFERENCIA.source}.{0,40}`, "i"));
    assert.equal(achado, null, `${p}: «${achado?.[0]}»`);
  }
});

test("/para-proprietarios: os textos mostrados não dizem «conferência», e a vistoria de saída diz-se «vistoria»", () => {
  const mostrados = [
    AVISO_APROVACAO,
    PUBLICAMOS_PARA_VOCE_TEXTO,
    CAUCAO_FRASE,
    CAUCAO_REGRA_PUBLICA,
    REGRA_CAUCAO,
    INTRO_ESCADA_TAXAS,
    TAXA_MAIOR_TEXTO,
    TAXA_MENOR_TEXTO,
    ...escadaTaxasItens(),
    TEXTO_CARTEIRAS,
    BOTAO_SIMULADOR_PUBLICO,
    NOTA_SIMULADOR_NA_CONTA,
    TEASER_SIMULADOR,
  ];
  for (const t of mostrados) assert.doesNotMatch(String(t), CONFERENCIA, t);
  assert.doesNotMatch(AVISO_APROVACAO, /depois da confer[êe]ncia do im[óo]vel/i);
  assert.match(CAUCAO_REGRA_PUBLICA, /depois da vistoria de saída\.$/);
});
