/*
  H18 (auditoria Hallmark das páginas públicas, 05/12; julgamento do Gerente, sem mockup — as duas secções são
  posteriores ao mockup publico-proprietarios):
  - "Do anúncio às chaves, em 3 passos" eram 3 colunas iguais em caixas (foto, número, título, texto). Passam a uma
    LINHA NUMERADA SEM CAIXAS: os números ligados por um traço (horizontal no computador, vertical no celular), com o
    título e o texto de cada passo.
  - "Como o modelo de média duração reduz seus custos" eram 4 cartões de altura igual, com grandes vazios (o da caução
    é longo). O da caução passa a uma faixa larga à parte; os outros três ficam numa fileira com altura natural. O texto
    da caução não muda: só muda de sítio.
  Roda: node --test src/lib/estilo/h18-passos-e-custos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const pagina = fonteSemComentarios(readFileSync(new URL("../../app/(public)/para-proprietarios/page.tsx", import.meta.url), "utf8"));
const secao = (testid: string) => {
  const i = pagina.indexOf(`data-testid="${testid}"`);
  assert.ok(i > 0, `falta ${testid}`);
  return pagina.slice(i, pagina.indexOf("</section>", i));
};

test('"3 passos": uma linha numerada sem caixas (sem borda, fundo de cartão nem foto em cada passo)', () => {
  const fluxo = secao("proprietarios-fluxo");
  assert.match(fluxo, /Do anúncio às chaves, em 3 passos/);
  const lista = fluxo.slice(fluxo.indexOf("<ol"), fluxo.indexOf("</ol>"));
  assert.match(lista, /<ol className="[^"]*"[^>]*data-testid="proprietarios-passos-linha"/);
  assert.doesNotMatch(lista, /\bborder\b(?!-)|border-line|bg-white|<BrandImage|overflow-hidden rounded-xl/, "um passo voltou a ser caixa");
  // Asserção alterada (E1370, decisão do Daniel de 09/12; mockup amostras-ilustracoes-viva.html): o círculo numerado e o
  // traço que ligava os números dão lugar ao desenho da Viva de cada passo; o número passa para o título ("1. …"). Continua
  // sem caixas.
  assert.doesNotMatch(lista, /data-testid="proprietarios-passos-traco"/);
  assert.match(lista, /<IlustracaoViva nome=\{p\.ilustracao\}/);
  assert.match(lista, /\{i \+ 1\}\. \{p\.t\}/);
  // J2/J6/J7 (mordida da Pista 3, 05/12): os três passos presos à letra, na ordem — o título e o texto de cada um (o 3.º
  // com a regra da caução da fonte única) — e o desenho: o título é {p.t} num h3, o texto é {p.d} num p.
  // Asserção alterada (E1370): cada passo leva também o nome do seu desenho (ilustracao), depois do texto.
  const passos = [...fluxo.matchAll(/\{ t: "([^"]+)", d: (?:"([^"]+)"|`([^`]+)`), ilustracao: "[a-z]+" as const \}/g)].map((m) => [m[1], m[2] ?? m[3]]);
  assert.deepEqual(passos, [
    // Asserção alterada (fecho do C3 pelo coordenador, 08/12): o passo 1 deixa de mencionar o selo.
    ["Anuncie de graça", "Fotos, valor e regras da casa."],
    ["Converse e escolha", "Os interessados falam com você pela plataforma; telefone e e-mail nunca são trocados."],
    // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): a caução é paga dentro da Viva, que a guarda durante a estadia.
    ["Feche com contrato", "Contrato digital de 30 a 180 dias, caução de ${REGRA_CAUCAO} paga dentro da Viva, que a guarda durante a estadia, e o valor mensal direto na sua conta."],
  ]);
  // Asserção alterada (E1370): o título leva o número do passo.
  assert.match(lista, /<h3 className="font-title text-lg font-semibold text-ink">\{i \+ 1\}\. \{p\.t\}<\/h3>/);
  assert.match(lista, /<p className="mt-2 text-sm leading-relaxed text-muted">\{p\.d\}<\/p>/);
  assert.equal((lista.match(/<h3\b/g) ?? []).length, 1, "um só título por passo (o do map)");
});

test("custos: três cartões numa fileira com altura natural; a caução numa faixa larga à parte, com o texto igual", () => {
  const custos = pagina.slice(pagina.indexOf("Como o modelo de média duração reduz seus custos"), pagina.indexOf("O que oferecemos"));
  const fileira = custos.slice(custos.indexOf('data-testid="proprietarios-custos-fileira"'), custos.indexOf('<Benefit id="caucao"'));
  assert.match(custos, /<div className="mt-12 grid items-start gap-6 md:grid-cols-3" data-testid="proprietarios-custos-fileira">/);
  assert.deepEqual([...fileira.matchAll(/<Benefit id="(\w+)"/g)].map((m) => m[1]), ["custos", "ocupacao", "contrato"]);
  // A caução fica fora da fileira, larga.
  assert.ok(custos.indexOf('<Benefit id="caucao"') > custos.indexOf("</div>", custos.indexOf('data-testid="proprietarios-custos-fileira"')));
  assert.match(custos, /<Benefit id="caucao" largo title="Caução" text=\{`Caução documentada\. \$\{CAUCAO_FRASE\} \$\{CAUCAO_REGRA_PUBLICA\} A plataforma organiza e documenta; não é a garantidora\.`\} \/>/);
  // O cartão largo põe a foto ao lado do texto a partir do tablet.
  const benefit = pagina.slice(pagina.indexOf("function Benefit("));
  assert.match(benefit, /largo \? "flex flex-col overflow-hidden rounded-xl border border-sage-200 bg-white md:flex-row"/);
  assert.match(benefit, /largo \? "md:w-2\/5 md:shrink-0"/);
});
