/*
  E1390 (busca à FF; decisão do Daniel, 10/12): a barra de busca da /buscar e as duas folhas de filtros.
    - Barra: cartão branco com a sombra da casa; seta de voltar; a cidade em negrito; a linha "Adicionar datas • Até R$ X";
      o ícone de filtros à direita.
    - Linha de controles: "Quartos e banheiros ▾", "Pets" com interruptor e o botão redondo da busca guardada.
    - Folha "Filtros": caixas rápidas (Contas incluídas, Aceita pets) e as seções em sanfona, NESTA ordem — Preço, Tipo de
      imóvel, Quartos e banheiros, Comodidades, Acessibilidade, Só na Viva, Ordenar —, fechadas ao abrir; rodapé
      "Mostrar N imóveis" (cheio) e "Limpar tudo" (contorno).
    - Folha "Quartos e banheiros": Studio, 1+ a 5+; Banheiros 1+ a 5+; "Número exato"; "Limpar" por grupo; "Aplicar".
    - Enquadramento de largura cheia no celular: a barra, a linha de controles e a foto do cartão ocupam a largura toda do
      conteúdo (só as margens pequenas); nada de coluna estreita centrada.
    - Nenhum filtro atual sai nem muda de nome: só muda de lugar.
  Roda: node --test src/components/busca/e1390-busca-folhas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));
const BARRA = ler("src/components/busca/barra-pilulas.tsx");
const FOLHA = ler("src/components/busca/painel-filtros-celular.tsx");
const QUARTOS = ler("src/components/busca/folha-quartos.tsx");
const FOLHA_BUSCA = ler("src/components/busca/folha-busca.tsx");
const SALVAR = ler("src/components/busca/salvar-busca.tsx");
const BUSCA = ler("src/app/(public)/buscar/search-client.tsx");

/** O trecho do JSX do elemento com este data-testid (da abertura da tag até o fim da linha seguinte). */
function tag(fonte: string, testId: string): string {
  const i = fonte.indexOf(`data-testid="${testId}"`);
  assert.ok(i >= 0, `falta data-testid="${testId}"`);
  const ini = fonte.lastIndexOf("<", i);
  return fonte.slice(ini, fonte.indexOf(">", i) + 1);
}

test("B1: a barra é um cartão branco de largura cheia com a sombra da casa", () => {
  const t = tag(BARRA, "barra-busca");
  for (const c of ["w-full", "bg-white", "rounded-xl", "shadow-flutuante"]) assert.match(t, new RegExp(`\\b${c}\\b`), `barra sem ${c}`);
});

// Asserção alterada (E1397, 11/12): o resumo à FF é "Adicionar datas · Adicionar orçamento" (o "·" no lugar do "•").
test("B2: seta de voltar, cidade em negrito, linha 'Adicionar datas · Adicionar orçamento' e ícone de filtros à direita", () => {
  assert.match(tag(BARRA, "barra-voltar"), /aria-label="Voltar"/);
  assert.match(BARRA, /<ArrowLeft\b/);
  assert.match(tag(BARRA, "barra-local"), /font-semibold/);
  assert.match(BARRA, /"Adicionar datas"/);
  assert.match(BARRA, / · \$\{preco \?\? "Adicionar orçamento"\}/);
  const filtros = tag(BARRA, "pilula-mais");
  assert.match(filtros, /aria-label=/);
  assert.match(BARRA, /<SlidersHorizontal\b/);
  // a ordem na barra: voltar → cidade/resumo → filtros.
  const iv = BARRA.indexOf('data-testid="barra-voltar"');
  const il = BARRA.indexOf('data-testid="barra-local"');
  const im = BARRA.indexOf('data-testid="pilula-mais"');
  assert.ok(iv < il && il < im, "ordem da barra: voltar, cidade, filtros");
});

// Asserção alterada (E1397, 11/12): as datas, a estadia e os moradores moram na folha "Buscar" (FolhaBusca), que a barra abre.
test("B3: as datas moram na folha que a linha de resumo abre (entrada, flexíveis, estadia e moradores)", () => {
  for (const id of ["pilula-datas-entrada", "pilula-datas-flexiveis", "pilula-datas-estadia-", "pilula-datas-moradores"]) assert.ok(FOLHA_BUSCA.includes(id), `falta ${id}`);
  assert.match(BARRA, /<FolhaBusca\b/);
});

// Asserção alterada (E1397, 11/12): o painel no fluxo virou a folha "Buscar" (por cima, na BottomSheet) — a página não rola
// ao fechar, e a BottomSheet devolve o foco a quem a abriu (E734); a folha fecha pelo X, pelo Esc ou pelo "Buscar".
test("B4: fechar a folha devolve o foco à barra; o nome do botão Filtros concorda (1 ligado)", () => {
  assert.match(FOLHA_BUSCA, /<BottomSheet\b[\s\S]*?onClose=\{onFechar\}/);
  assert.match(ler("src/components/ui/bottom-sheet.tsx"), /abridor\.focus\(\)/);
  assert.doesNotMatch(BARRA, /\$\{p\.nMaisFiltros\} ligados\)`/, "\"1 ligados\" não concorda");
  assert.match(BARRA, /nMaisFiltros === 1 \? "ligado" : "ligados"/);
});

test("C1: a linha de controles — Quartos e banheiros ▾, Pets com interruptor e o botão redondo da busca guardada", () => {
  const linha = tag(BARRA, "linha-controles");
  assert.match(linha, /\bw-full\b/);
  const q = tag(BARRA, "pilula-quartos");
  assert.match(q, /\bflex-1\b/, "Quartos e banheiros estica para a linha ocupar a largura toda");
  assert.match(BARRA, /"Quartos e banheiros"/);
  assert.match(BARRA, /<ChevronDown\b/);
  assert.match(tag(BARRA, "pilula-pets"), /role="switch"/);
  assert.match(tag(BARRA, "pilula-pets"), /aria-checked=/);
  assert.match(BARRA, /<SalvarBusca\b[^>]*redondo/);
  // o botão redondo: coração com lupa, alvo de 44 px.
  assert.match(SALVAR, /redondo/);
  assert.match(SALVAR, /rounded-full/);
  assert.match(SALVAR, /<Search\b/);
  assert.match(SALVAR, /h-11 w-11/);
  assert.match(SALVAR, /"salvar-busca-redondo"/);
  const ordem = ['data-testid="pilula-quartos"', 'data-testid="pilula-pets"', "<SalvarBusca"].map((id) => BARRA.indexOf(id));
  assert.ok(ordem.every((i) => i >= 0) && ordem[0] < ordem[1] && ordem[1] < ordem[2], "ordem: Quartos, Pets, busca guardada");
});

test("C2: Preço, Tipo, Nível e Ordenar saem da barra (moram na folha 'Filtros')", () => {
  for (const id of ['pilula("tipo")', 'pilula("preco")', 'pilula("nivel")', 'pilula("ordenar")']) assert.ok(!BARRA.includes(id), `${id} ainda na barra`);
});

const SECOES = ["Preço", "Tipo de imóvel", "Quartos e banheiros", "Comodidades", "Acessibilidade", "Só na Viva", "Ordenar"];

test("F1: a folha 'Filtros' — caixas rápidas e as sete seções em sanfona, nesta ordem", () => {
  const pos = SECOES.map((s) => FOLHA.search(new RegExp(`<Secao\\b[^>]*titulo="${s}"`)));
  pos.forEach((p, i) => assert.ok(p >= 0, `falta a seção ${SECOES[i]}`));
  for (let i = 1; i < pos.length; i++) assert.ok(pos[i - 1] < pos[i], `${SECOES[i - 1]} antes de ${SECOES[i]}`);
  // Asserção alterada (Pista 3, ORDEM-DUET-2302): as caixas rápidas passaram a morar num <Grupo> (a linha do cinza do
  // E1384); o data-testid vem pelo testId do Grupo.
  const caixas = FOLHA.indexOf('testId="caixas-rapidas"');
  assert.ok(caixas >= 0 && caixas < pos[0], "caixas rápidas antes das seções");
  assert.ok(FOLHA.indexOf('testId="faceta-contas"') > caixas && FOLHA.indexOf('testId="faceta-pets"') > caixas);
});

test("F2: as seções nascem fechadas e abrem uma a uma (aria-expanded)", () => {
  assert.match(FOLHA, /aria-expanded=\{aberta\}/);
  assert.match(FOLHA, /useState<Set<string>>\(\(\) => new Set\(\)\)/, "nenhuma seção aberta ao abrir a folha");
});

test("F3: nenhum filtro atual sai — cada um tem seu lugar na folha ou na barra", () => {
  const naFolha = [
    "faceta-preco-", "faceta-tipo-", "faceta-quartos-", "faceta-banheiros-", "faceta-studio", "faceta-exato",
    "faceta-comodidade-", "faceta-home-office", "faceta-so-medida", "faceta-internet-", "faceta-silencioso",
    "faceta-acessibilidade-", "faceta-nivel-", "faceta-nota", "faceta-selo-preco-justo", "faceta-negocia", "faceta-pronto",
    "faceta-gestor", "faceta-garantia-", "faceta-ordem-", "faceta-contas", "faceta-pets", "faceta-porte-",
  ];
  // Quartos, Banheiros, Studio e "Número exato" vêm das barras compartilhadas (folha-quartos.tsx), usadas na folha.
  for (const id of naFolha) assert.ok(FOLHA.includes(id) || (QUARTOS.includes(id) && FOLHA.includes("<BarrasQuartosBanheiros")), `filtro sumiu da folha: ${id}`);
});

test("F4: Comodidades em caixas de marcar, duas colunas; a linha das opções em cinza continua", () => {
  assert.match(FOLHA, /grid-cols-2/);
  assert.match(FOLHA, /type="checkbox"/);
  assert.match(FOLHA, /<ExplicacaoCinza\b/);
});

test("F5: rodapé — 'Mostrar N imóveis' cheio (primário) e 'Limpar tudo' de contorno", () => {
  assert.match(tag(FOLHA, "limpar-tudo") + FOLHA.slice(FOLHA.indexOf('data-testid="limpar-tudo"'), FOLHA.indexOf('data-testid="limpar-tudo"') + 200), /variant: "secondary"/);
  assert.match(FOLHA, /rotuloMostrar\(n\)/);
  assert.match(FOLHA, />\s*Limpar tudo\s*</);
});

test("F6: Só na Viva — Nível e as caixas Emite nota fiscal, Preço justo e Aceita negociação", () => {
  const i = FOLHA.indexOf('titulo="Só na Viva"');
  const fim = FOLHA.indexOf('titulo="Ordenar"');
  const corpo = FOLHA.slice(i, fim);
  for (const id of ["faceta-nivel-", "faceta-nota", "faceta-selo-preco-justo", "faceta-negocia"]) assert.ok(corpo.includes(id), `${id} fora de Só na Viva`);
});

test("Q1: a folha 'Quartos e banheiros' — Studio, 1+…5+, Banheiros 1+…5+, Número exato, Limpar por grupo, Aplicar", () => {
  assert.match(QUARTOS, /testId="folha-quartos"/);
  assert.match(QUARTOS, /"Studio"/);
  assert.match(QUARTOS, /OPCOES_QUARTOS/);
  assert.match(QUARTOS, /OPCOES_BANHEIROS/);
  // Asserção alterada (M9, 11/12): o "Número exato" passou a dizer o número escolhido — "Exatamente {n}".
  assert.match(QUARTOS, /Exatamente \{n\}/);
  assert.match(QUARTOS, /data-testid=\{`limpar-\$\{nome\}`\}/);
  assert.match(QUARTOS, /nome="quartos"/);
  assert.match(QUARTOS, /nome="banheiros"/);
  assert.match(QUARTOS, /limpar \?/, "o Limpar por grupo só na folha dedicada");
  assert.match(QUARTOS, /data-testid="aplicar-quartos"/);
  assert.match(QUARTOS, />\s*Aplicar\s*</);
  // barras segmentadas: um grupo de rádio por linha.
  assert.match(QUARTOS, /role="radiogroup"/);
});

test("Q2: a mesma barra segmentada serve as duas folhas (um componente só)", () => {
  assert.match(FOLHA, /<BarrasQuartosBanheiros\b/);
  assert.match(QUARTOS, /export function BarrasQuartosBanheiros\b/);
});

test("L1: largura cheia no celular — a faixa de cima não estreita nem centra abaixo do lg", () => {
  const topo = BUSCA.slice(BUSCA.indexOf('data-testid="busca-topo-fixo"'), BUSCA.indexOf("<BarraPilulas"));
  assert.ok(!/(^|\s)(max-w-(?!none)|mx-auto)/.test(topo.replace(/\blg:[^\s"]+/g, "")), "faixa de cima estreita/centrada no celular");
  assert.match(BUSCA, /<FolhaQuartos\b/);
});

// Pista 3 (ORDEM-DUET-2302), conformidade com os mockups aprovados (Canal: MOCKUP-E1390-sequencia-aprovada.html, passos
// 2 e 4, e MOCKUP-E1390-filtros-aprovado.html): "Número exato" mora LOGO ABAIXO da barra de Quartos; na folha dedicada,
// os Banheiros têm o seu próprio "Número exato" abaixo da barra deles; "Limpar" por grupo nas DUAS folhas; as barras
// segmentadas são pílulas (border-radius 999px no mockup).
test("Q3: 'Número exato' abaixo de cada barra (o dos Banheiros só na folha dedicada); Limpar nas duas; barra em pílula", () => {
  const iQ = QUARTOS.indexOf('nome="quartos"');
  const iEQ = QUARTOS.indexOf('testId="faceta-exato"');
  const iB = QUARTOS.indexOf('nome="banheiros"');
  const iEB = QUARTOS.indexOf('testId="faceta-exato-banheiros"');
  assert.ok(iQ > 0 && iEQ > iQ && iB > iEQ && iEB > iB, `ordem: barra Quartos → Número exato → barra Banheiros → Número exato (${iQ}, ${iEQ}, ${iB}, ${iEB})`);
  // Asserção alterada (E1412/M9, 11/12): o "exato" dos Banheiros está nas duas folhas e só aparece com um número escolhido.
  assert.match(QUARTOS, /\{nBanheiros > 0 && \(/, "o 'exato' dos Banheiros aparece com um número escolhido, nas duas folhas");
  assert.doesNotMatch(QUARTOS, /exatoBanheiros = false \}/, "nada de prop que o esconda na folha Filtros");
  assert.match(QUARTOS, /<BarrasQuartosBanheiros r=\{r\} contar=\{contar\} muda=\{[^}]*\}[^/]*limpar \/>/);
  assert.match(FOLHA, /<BarrasQuartosBanheiros r=\{rascunho\} contar=\{contar\} muda=\{[^}]*\}\)+\} limpar \/>/);
  assert.match(QUARTOS, /role="radiogroup"[^>]*className="flex w-full overflow-hidden rounded-full border border-line"/);
});
