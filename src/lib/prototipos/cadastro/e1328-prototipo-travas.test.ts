/*
  E1328 (Cadastro v2, etapa A) — as travas do protótipo das telas do cadastro (ordem do coordenador, 04/12):
  1. a rota dá 404 em produção (flag de ambiente: emProducaoVercel → notFound);
  2. nenhum estilo inline nem cor fora dos tokens nos ficheiros do protótipo (e as réguas da casa: sombra, raio, espaço,
     peso, gradiente; sem transition-all);
  3. nenhum ícone dentro de quadrado usado como cartão de tema;
  4. as capturas existem para todas as etapas e estados (390×844 e 1440×900; o Passo 5 nas suas três partes);
  e o W-3 nos dados de ensaio: nada nasce decidido (preço, disponibilidade, quem opera); W-2: a lista da revisão é a soma
  das listas das etapas.
  Roda: node --test src/lib/prototipos/cadastro/e1328-prototipo-travas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../../fonte-sem-comentarios.ts";
import { violacoesEstilo } from "../../estilo/regras-estilo.ts";
import { emProducaoVercel } from "../../test-guard.ts";
import { ESTADOS, PASTA_CAPTURAS, capturasDoPrototipo, pendenciasDoEnsaio, rascunhoDoEstado, totalDePendencias } from "./fixtures.ts";

const RAIZ = new URL("../../../../", import.meta.url).pathname;
const PAGINA = "src/app/laboratorio/prototipos/cadastro/[etapa]/page.tsx";
const COMPONENTES = "src/components/cadastro-v2";
const DADOS = "src/lib/prototipos/cadastro";

function ficheirosDoPrototipo(): string[] {
  const lista = (d: string): string[] =>
    readdirSync(join(RAIZ, d)).flatMap((n) => {
      const p = `${d}/${n}`;
      if (statSync(join(RAIZ, p)).isDirectory()) return lista(p);
      return /\.tsx?$/.test(n) && !/\.test\.ts$/.test(n) ? [p] : [];
    });
  return [PAGINA, ...lista(COMPONENTES), ...lista(DADOS)];
}
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

test("1. a rota do protótipo dá 404 em produção (a flag de ambiente, logo no início da página)", () => {
  const s = ler(PAGINA);
  const corpo = s.slice(s.indexOf("export default async function"));
  assert.match(corpo.slice(0, 400), /if \(emProducaoVercel\(\)\) notFound\(\);/);
  assert.match(s, /robots: \{ index: false, follow: false \}/);
  const antes = process.env.VERCEL_ENV;
  try {
    process.env.VERCEL_ENV = "production";
    assert.equal(emProducaoVercel(), true);
    process.env.VERCEL_ENV = "preview";
    assert.equal(emProducaoVercel(), false);
  } finally {
    if (antes === undefined) delete process.env.VERCEL_ENV;
    else process.env.VERCEL_ENV = antes;
  }
});

/** Cores permitidas: os tokens do tema (globals.css) e os tons de estado que a casa já usa (aviso âmbar, erro vermelho). */
const css = readFileSync(join(RAIZ, "src/app/globals.css"), "utf8");
const TOKENS = new Set([...css.matchAll(/--color-([a-z0-9-]+)\s*:/g)].map((m) => m[1]));
const ESTADO_DA_CASA = new Set(["white", "transparent", "current", "inherit", "amber-50", "amber-200", "amber-300", "amber-800", "amber-900", "red-50", "red-200", "red-700"]);
const PREFIXO_COR = "(?:bg|text|border(?:-[trblxy])?|ring(?:-offset)?|outline|divide|fill|stroke|decoration|placeholder|accent|caret)";
const CLASSE_COR = new RegExp(`(?<![\\w-])(?:[a-z-]+:)*${PREFIXO_COR}-([a-z]+(?:-\\d{2,3})?)(?:\\/\\d+)?(?![\\w-])`, "g");
const NAO_COR = /^(xs|sm|base|lg|xl|\d?xl|left|right|center|justify|start|end|wrap|nowrap|balance|pretty|ellipsis|clip|none|solid|dashed|dotted|double|hidden|collapse|separate|inset|cover|contain|auto|fixed|local|scroll|repeat|x|y|t|r|b|l|s|e|opacity|offset|spacing|origin|clip|no|top|bottom)$/;

test("2. nenhum estilo inline nem cor fora dos tokens nos ficheiros do protótipo; as réguas da casa valem", () => {
  const achados: string[] = [];
  for (const f of ficheirosDoPrototipo()) {
    const s = fonteSemComentarios(ler(f));
    if (/\bstyle=\{/.test(s)) achados.push(`${f}: style inline`);
    for (const m of s.matchAll(/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|\boklch\(/g)) achados.push(`${f}: cor à mão ${m[0]}`);
    for (const m of s.matchAll(/\b[a-z-]+-\[(?:#|rgb|hsl|color)/g)) achados.push(`${f}: cor arbitrária ${m[0]}`);
    if (/\btransition-all\b/.test(s)) achados.push(`${f}: transition-all`);
    if (/\b(?:bg|text|from|via|to)-gradient|\bbg-linear-|\bbg-radial-/.test(s)) achados.push(`${f}: gradiente`);
    for (const m of s.matchAll(CLASSE_COR)) {
      const cor = m[1];
      if (NAO_COR.test(cor) || /^\d/.test(cor)) continue;
      if (!TOKENS.has(cor) && !ESTADO_DA_CASA.has(cor)) achados.push(`${f}: cor fora dos tokens ${m[0]}`);
    }
    for (const v of violacoesEstilo(s)) achados.push(`${f}:${v.linha} régua ${v.tipo} ${v.classe}`);
  }
  assert.deepEqual(achados, []);
});

/** Um quadrado/círculo com fundo e tamanho fixo que só embrulha um ícone (o "cartão de tema" proibido). */
const ICONE_EM_QUADRADO =
  /<(?:span|div)\b[^>]*className=["{`][^"`}]*(?=[^"`}]*(?<![\w-])(?:size-\d+|h-\d+\b[^"`}]*(?<![\w-])w-\d+|w-\d+\b[^"`}]*(?<![\w-])h-\d+))(?=[^"`}]*\brounded)(?=[^"`}]*\bbg-)[^"`}]*["}`][^>]*>\s*<[A-Z]\w*\b/g;

test("3. nenhum ícone dentro de quadrado usado como cartão de tema", () => {
  const achados: string[] = [];
  for (const f of ficheirosDoPrototipo()) for (const m of fonteSemComentarios(ler(f)).matchAll(ICONE_EM_QUADRADO)) achados.push(`${f}: ${m[0].slice(0, 80)}`);
  assert.deepEqual(achados, []);
});

test("3. o detector apanha o ícone em quadrado e deixa passar o ícone solto e a foto", () => {
  const ruim = `<span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sage-100"><Wifi className="h-5 w-5" /></span>`;
  const solto = `<p className="flex gap-2"><Wifi className="h-4 w-4" /> Wi-Fi</p>`;
  const foto = `<span className="relative h-16 w-16 overflow-hidden rounded-lg bg-surface-2"><img src="/a.webp" alt="" /></span>`;
  assert.equal([...ruim.matchAll(ICONE_EM_QUADRADO)].length, 1);
  assert.equal([...solto.matchAll(ICONE_EM_QUADRADO)].length, 0);
  assert.equal([...foto.matchAll(ICONE_EM_QUADRADO)].length, 0);
  // "min-h-8 min-w-8" (alvo mínimo de uma pílula) não é um quadrado de tamanho fixo.
  assert.equal([...`<span className="inline-flex min-h-8 min-w-8 rounded-full bg-forest"><Check /></span>`.matchAll(ICONE_EM_QUADRADO)].length, 0);
});

test("4. as capturas existem para todas as etapas e estados (390 e 1440; o Passo 5 nas três partes)", () => {
  const esperadas = capturasDoPrototipo().map((c) => c.arquivo);
  // + a escolha do tipo da cama aberta (5.1, meio preenchido; coordenador 06/12: o sistema não escolhe o tipo).
  assert.equal(esperadas.length, (9 * 4 + 3 * 4) * 2 + 2);
  const escolha = capturasDoPrototipo().filter((c) => c.arquivo.startsWith("passo-05-1-escolha-"));
  assert.deepEqual(escolha.map((c) => [c.arquivo, c.rota]), [
    ["passo-05-1-escolha-meio-390.png", "/laboratorio/prototipos/cadastro/5?estado=meio&parte=1&escolha=1"],
    ["passo-05-1-escolha-meio-1440.png", "/laboratorio/prototipos/cadastro/5?estado=meio&parte=1&escolha=1"],
  ]);
  assert.equal(new Set(esperadas).size, esperadas.length);
  const faltam = esperadas.filter((n) => !existsSync(join(RAIZ, PASTA_CAPTURAS, n)));
  assert.deepEqual(faltam, []);
});

test("W-3 nos dados de ensaio: preço, disponibilidade e quem opera nascem vazios em todos os estados sem resposta", () => {
  const vazio = rascunhoDoEstado("vazio");
  assert.equal(vazio.preco, null);
  assert.equal(vazio.disponivel, null);
  assert.equal(vazio.operacao, null);
  assert.deepEqual(vazio.padraoMinimo, []);
  assert.deepEqual(vazio.extras, []);
  assert.deepEqual(Object.values(vazio.regras), [null, null, null, null, null]);
  for (const e of ESTADOS) assert.equal(rascunhoDoEstado(e).operacao, null, e);
});

test("W-2 nos dados de ensaio: o estado com pendências tem pendências; a revisão é a soma das etapas", () => {
  const p = pendenciasDoEnsaio(rascunhoDoEstado("pendencias"));
  assert.ok(totalDePendencias(p) > 0);
  assert.deepEqual(Object.keys(p).map(Number).sort((a, b) => a - b), [2, 5, 9, 10]);
  // MUDANÇA DECLARADA (E1328, decisão do coordenador de 06/12): a frase vem da função única, com o mínimo da constante.
  assert.equal(p[2][0], "Mais 3 fotos (mínimo 8)");
});

test("W-1 (coordenador, 06/12): a internet e a privacidade contam no que falta do Passo 5, com os rótulos da prontidão real", () => {
  const meio = pendenciasDoEnsaio(rascunhoDoEstado("meio"))[5] ?? [];
  // MUDANÇA DECLARADA (E1328, decisão de 06/12): o rótulo inteiro da prontidão real (com o detalhe dentro).
  assert.ok(meio.includes("Velocidade da internet (em Mbps, ao lado do padrão mínimo)"), "a internet por responder conta");
  assert.ok(meio.includes("Declaração de privacidade (sem câmeras dentro do imóvel)"), "a privacidade por declarar conta");
  const quase = pendenciasDoEnsaio(rascunhoDoEstado("pendencias"))[5] ?? [];
  assert.ok(!quase.some((t) => t.startsWith("Velocidade da internet")) && !quase.includes("Declaração de privacidade (sem câmeras dentro do imóvel)"), "respondidas, não contam");
});

// E1328 (decisão do coordenador de 06/12): a lista do protótipo É a da função única — por estado, o que
// pendenciasDoEnsaio devolve é exatamente o que pendenciasParaPublicar devolve dos fatos do ensaio, com o documento e o
// aceite no Passo 10 enquanto faltam.
import { fatosDoEnsaio } from "./fixtures.ts";
import { pendenciasParaPublicar } from "../../anuncio/pendencias-para-publicar.ts";
import { prontidaoAnuncio } from "../../anuncio/prontidao.ts";
test("decisão de 06/12: o protótipo desenha o que a função única devolve (documento e aceite incluídos)", () => {
  for (const e of ESTADOS) {
    const r = rascunhoDoEstado(e);
    const real = pendenciasParaPublicar(prontidaoAnuncio(fatosDoEnsaio(r)));
    // Asserção alterada (E1436 fatia 1, 11/12): as frases são as da função única; o número do passo é o do protótipo (a ordem do real mudou).
    const doProto = Object.values(pendenciasDoEnsaio(r)).flat().sort();
    assert.deepEqual(doProto, real.etapas.flatMap((x) => x.faltam).sort(), e);
    assert.equal(totalDePendencias(pendenciasDoEnsaio(r)), real.total, e);
  }
  const p10 = pendenciasDoEnsaio(rascunhoDoEstado("pendencias"))[10];
  assert.ok(p10.includes("Documento do imóvel aprovado (ainda não enviado)"), p10.join(" | "));
  assert.ok(p10.includes("Aceite do termo da IA"), p10.join(" | "));
  const r = { ...rascunhoDoEstado("pendencias"), documento: "approved" as const, aceiteIa: true };
  assert.ok(!(pendenciasDoEnsaio(r)[10] ?? []).some((t) => /^Documento|^Aceite/.test(t)), "resolvidos, saem");
});
