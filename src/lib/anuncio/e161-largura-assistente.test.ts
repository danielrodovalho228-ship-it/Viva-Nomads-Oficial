/*
  E161: o assistente de cadastro usa a régua da página do imóvel (largura total responsiva, desde o #666), em todos os
  passos, no computador e no celular; a prévia lateral tem a largura do cartão lateral do anúncio, e "Ver no tamanho
  real" mostra o anúncio com as peças da própria página do imóvel.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(p, "utf8");
const IMOVEL = ler("src/app/(public)/imoveis/[id]/property-detail.tsx");
const MOLDURA = ler("src/components/layout/moldura-assistente.tsx");
const NOVO = ler("src/app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const REAL = ler("src/app/(dashboard)/dashboard/imoveis/novo/previa-tamanho-real.tsx");
const classesDe = (src: string, marca: string) => (src.split("\n").find((l) => l.includes(marca)) ?? "").match(/className="([^"]+)"/)?.[1].split(/\s+/) ?? [];

test("E161: a moldura do assistente tem a mesma largura máxima e as mesmas margens da página do imóvel", () => {
  const imovel = classesDe(IMOVEL, 'data-testid="imovel-largura-total"');
  const assistente = classesDe(MOLDURA, 'data-testid="assistente-largura"');
  for (const c of ["mx-auto", "w-full", "max-w-[1536px]", "px-4", "sm:px-8"]) {
    assert.ok(imovel.includes(c), `página do imóvel: ${c}`);
    assert.ok(assistente.includes(c), `assistente: ${c}`);
  }
  // Asserção alterada (cadastro v2 lote 1, 11/12): o topo do site usa o contentor do protótipo aprovado (max-w-6xl,
  // components/cadastro-v2/moldura.tsx); a coluna estreita antiga continua proibida no CONTEÚDO (o main da moldura).
  assert.ok(!assistente.includes("max-w-6xl"), "sem a coluna estreita antiga no conteúdo");
  // Pista 3 (mordida ao #4534): a coluna estreita só pode morar no topo. Um max-w-6xl à volta do {children}, dentro do
  // <main>, voltava a estreitar o conteúdo (a Qualificação) e passava pela asserção acima, que só lê a linha do <main>.
  const estreitas = MOLDURA.split("\n").filter((l) => /\bmax-w-6xl\b/.test(l) && !/^\s*(\/\/|\{\/\*|\*)/.test(l));
  assert.equal(estreitas.length, 1, `max-w-6xl só numa linha da moldura (tem: ${estreitas.map((l) => l.trim()).join(" | ")})`);
  const topo = MOLDURA.slice(MOLDURA.indexOf("<header"), MOLDURA.indexOf("</header>"));
  assert.ok(topo.includes(estreitas[0].trim()), "e essa linha é o contentor do topo, dentro do <header>");
});

// E1328 (Cadastro v2, etapa C), mudança declarada: os passos do assistente seguem a régua das capturas aprovadas do
// protótipo (max-w-6xl: 68 rem de conteúdo + 22 rem de prévia), não mais a da página do imóvel. O conteúdo da moldura e a
// Qualificação seguem na régua de 1536 px; o topo do site ("Precisa de ajuda?"/"Sair") passou ao contentor do protótipo
// (cadastro v2, lote 1, 11/12).
test("E161: a grade da página do imóvel segue; o assistente usa a régua das capturas aprovadas (E1328)", () => {
  const grade = /lg:grid-cols-\[minmax\(0,1fr\)_22rem\] xl:grid-cols-\[minmax\(0,1fr\)_26rem\] xl:gap-12/;
  assert.match(IMOVEL, grade);
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): a grade com a prévia lateral vale também na revisão (a captura
  // aprovada a 1440 mostra a prévia ao lado da Revisão).
  assert.match(NOVO, /className="mx-auto max-w-\[68rem\] py-8 lg:grid lg:grid-cols-\[minmax\(0,1fr\)_22rem\] lg:gap-12"/);
});

test("E161: 'Ver no tamanho real' usa a galeria e o cartão de preço da página do imóvel, na mesma régua", () => {
  assert.match(REAL, /<PropertyGallery photos=\{imovel\.photos\}/);
  assert.match(REAL, /<PriceCard\b/);
  assert.match(REAL, /className="mx-auto w-full max-w-\[1536px\] px-4 py-8 sm:px-8" data-testid="previa-real-largura"/);
  // E242: no cartão da prévia, embaixo da foto.
  assert.match(NOVO, /tamanhoReal=\{<BotaoTamanhoReal imovel=\{previewProperty\} className="mt-2" \/>\}/);
  // E1328 (etapa C), mudança declarada: no celular o botão vai dentro da folha do "Ver prévia" (na prévia).
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): também na revisão — a prévia lateral volta (computador) e o "Ver
  // prévia" fica em todos os passos (celular); sai o botão do fim do passo e o do cartão da Revisão.
  assert.match(NOVO, /<div className="mt-6 lg:hidden" data-testid="previa-ver-passo">\s*<VerPrevia>\{previa\}<\/VerPrevia>/);
});

test("E161: o rodapé do fluxo alinha com a régua de 1536 px (96rem), não com a moldura antiga (72rem)", () => {
  const css = ler("src/app/globals.css");
  assert.match(css, /\.vn-rodape-fluxo \[data-rodape-linha\] \{\s*padding-inline: max\(2rem, calc\(\(100% - 96rem\) \/ 2 \+ 2rem\)\);/);
  assert.doesNotMatch(css, /100% - 72rem/);
});

test("E161: a faixa da direita do flutuante (CONTA-A C4) não vale no assistente, que não tem o flutuante", () => {
  const css = ler("src/app/globals.css");
  assert.match(css, /html:not\(\[data-app\]\) \[data-painel-main\]:not\(\[data-testid="assistente-largura"\]\) \{\s*padding-right: 5rem;/);
  assert.match(MOLDURA, /data-painel-main[^>]*data-testid="assistente-largura"/);
});

test("E161: o botão do tamanho real aparece uma vez no passo (sem bloco duplicado)", () => {
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10): o único lugar é a prévia (a lateral ou a folha do "Ver prévia").
  assert.equal((NOVO.match(/<BotaoTamanhoReal\b/g) ?? []).length, 1);
  assert.doesNotMatch(NOVO, /previa-tamanho-real-passo/);
  assert.doesNotMatch(ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx"), /tamanhoReal|BotaoTamanhoReal/);
});

test("E161: o tamanho real abre no document.body (portal), por cima do topo e do rodapé do assistente", () => {
  assert.match(REAL, /createPortal\(/);
  assert.match(REAL, /document\.body,/);
});
