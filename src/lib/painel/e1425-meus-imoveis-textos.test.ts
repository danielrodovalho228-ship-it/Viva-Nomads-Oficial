/*
  E1425, destinos do menu, telas 6 e 7 (mockup menu-destinos-celular): a cura de conformidade dos textos. Decisão do
  Gerente (13/12/2026), os quatro pontos e a data:
    (1) o título da tela 7 é "Meus imóveis", como no mockup;
    (2) o rascunho nomeia o passo que falta em vez de contar itens ("Falta o passo das fotos…"), na tela 7 e na tela 6;
    (3) o botão da tela 7 é "Anunciar uma casa";
    (4) a língua é o português do Brasil: o conteúdo do mockup, sem o português de Portugal ("Escolha a casa que você quer editar.");
    e a data: "Livre a partir de" mostra o ano.
  Mudança de regra declarada: o E1331 dizia que o cartão do rascunho dizia QUANTO falta, nunca O QUE. Pela decisão do
  Gerente, nas telas 6 e 7 passa a dizer o passo (a etapa do assistente), nunca os itens soltos. A prévia do cadastro
  (textoFaltamItens) fica como está: não é tela 6 nem 7.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { oQueFaltaNoRascunho, textoPassoQueFalta, textoFaltamItens } from "../anuncio/cartao-rascunho.ts";
import { ETAPAS_ASSISTENTE } from "../anuncio/assistente-dez-etapas.ts";
import type { PendenciasParaPublicar } from "../anuncio/pendencias-para-publicar.ts";
import { linhasDaEscolha, TEXTO_ESCOLHER_CASA, type CasaDoDono } from "../menu-unico/escolher-casa.ts";
import { tituloDaTelaApp } from "../nav-mobile.ts";
import { abasDoPapelPainel } from "../../config/abas-painel.ts";
import { linhaDaOcupacao } from "./ocupacao-meus-imoveis.ts";
import { linhaDaPausaNoCartao } from "../anuncio/pausa.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");
const TELA7 = "src/app/(dashboard)/dashboard/imoveis/imoveis-client.tsx";
const TELA6 = "src/app/(dashboard)/dashboard/imoveis/editar/page.tsx";

/** As pendências com itens só nas etapas dadas (ids do assistente). */
function pend(...comFalta: string[]): Pick<PendenciasParaPublicar, "etapas" | "total" | "primeiraEtapa"> {
  const etapas = ETAPAS_ASSISTENTE.map((e) => ({ n: e.n, id: e.id, titulo: e.titulo, faltam: comFalta.includes(e.id) ? ["um item"] : [] }));
  const total = etapas.reduce((n, e) => n + e.faltam.length, 0);
  return { etapas, total, primeiraEtapa: etapas.find((e) => e.faltam.length > 0)?.n ?? null };
}

test("MI-1 o rascunho nomeia o passo que falta (o primeiro, onde o Continuar leva), para cada um dos dez passos", () => {
  // Asserção alterada (junção da main na pilha E1436, 14/12): as 10 etapas do E1436, com os títulos delas (as comodidades
  // juntam-se aos detalhes; entra "Documentos e confiança"). A regra é a mesma: o título exato do passo.
  const esperado: Record<string, string> = {
    tipo: "falta o passo do tipo do imóvel",
    endereco: "falta o passo do endereço",
    fotos: "falta o passo das fotos",
    detalhes: "falta o passo dos detalhes e comodidades",
    regras: "falta o passo das regras da casa",
    preco: "falta o passo do preço e custos",
    disponibilidade: "falta o passo da disponibilidade",
    descricao: "falta o passo do título e descrição",
    documentos: "falta o passo dos documentos e confiança",
    revisao: "falta o passo Revise e publique",
  };
  assert.equal(ETAPAS_ASSISTENTE.length, 10);
  for (const e of ETAPAS_ASSISTENTE) assert.equal(oQueFaltaNoRascunho(pend(e.id)), esperado[e.id], e.id);
  // Decisão do Gerente (13/12/2026, dúvida 4): o nome é o título exato do passo no assistente, palavra por palavra.
  for (const e of ETAPAS_ASSISTENTE) assert.ok(oQueFaltaNoRascunho(pend(e.id)).toLowerCase().endsWith(` ${e.titulo.toLowerCase()}`), `${e.id}: "${e.titulo}"`);
});

test("MI-2 mais de um passo: nomeia o primeiro e diz quantos passos mais (nunca a contagem de itens)", () => {
  assert.equal(oQueFaltaNoRascunho(pend("fotos", "preco")), "faltam o passo das fotos e mais 1 passo");
  assert.equal(oQueFaltaNoRascunho(pend("preco", "fotos", "regras")), "faltam o passo das fotos e mais 2 passos");
  // Vários itens no mesmo passo continuam a ser um passo.
  const p = pend("fotos");
  // Asserção alterada (junção da main na pilha E1436, 14/12): o passo das fotos procurado pelo id (no E1436 é o 3.º).
  p.etapas.find((e) => e.id === "fotos")!.faltam.push("outro item", "mais um");
  assert.equal(oQueFaltaNoRascunho(p), "falta o passo das fotos");
  assert.equal(oQueFaltaNoRascunho(pend()), "pronto para publicar");
});

test("MI-3 tela 7: a frase do cartão do rascunho, com o fim do mockup em português do Brasil", () => {
  assert.equal(textoPassoQueFalta(pend("fotos")), "Falta o passo das fotos para publicar.");
  assert.equal(textoPassoQueFalta(pend("fotos", "preco")), "Faltam o passo das fotos e mais 1 passo para publicar.");
  assert.equal(textoPassoQueFalta(pend()), "Pronto para publicar.");
  for (const n of [1, 2, 7]) assert.doesNotMatch(textoPassoQueFalta(pend("fotos")), new RegExp(`\\b${n} ite`));
  // A prévia do cadastro (fora das telas 6 e 7) segue com a contagem.
  assert.equal(textoFaltamItens(2), "Faltam 2 itens para publicar");
});

test("MI-4 tela 7: o título 'Anúncios' (E1488), o botão 'Anunciar uma casa' e o passo no cartão do rascunho", () => {
  const f = fonteSemComentarios(ler(TELA7));
  // ASSERÇÃO ALTERADA (E1488, decisão do coordenador de 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
  assert.match(f, /<PageTitle\s+title="Anúncios"/);
  assert.doesNotMatch(f, /title="Meus imóveis"/);
  assert.match(f, /<Plus className="h-4 w-4" \/> Anunciar uma casa/);
  assert.doesNotMatch(f, /Novo anúncio/);
  assert.match(f, /data-testid="cartao-faltam">\s*\{textoPassoQueFalta\(pend\)\}/);
  assert.doesNotMatch(f, /textoFaltamItens/);
  // O topo do aplicativo diz o mesmo nome, só na tela 7; as outras rotas de anúncios ficam com os seus títulos.
  assert.equal(tituloDaTelaApp("/dashboard/imoveis"), "Anúncios");
  assert.equal(tituloDaTelaApp("/dashboard/imoveis/"), "Anúncios");
  assert.equal(tituloDaTelaApp("/dashboard/imoveis/editar"), "Editar anúncio");
  assert.equal(tituloDaTelaApp("/dashboard/imoveis/abc/editar"), "Editar anúncio");
  assert.equal(tituloDaTelaApp("/dashboard/imoveis/novo"), "Anunciar imóvel");
  // A casca passa as abas do papel (dashboard-shell → MenuUnicoDaCasca): a faixa, o único título à vista no celular,
  // diz "Meus imóveis" nessa rota. Asserção alterada (E1425, a aba do dono chama-se "Meus imóveis", decisão do Gerente de 13/12/2026): a aba também.
  const abasDono = abasDoPapelPainel("proprietario");
  assert.equal(tituloDaTelaApp("/dashboard/imoveis", abasDono), "Anúncios");
  assert.equal(tituloDaTelaApp("/dashboard/leads", abasDono), "Interessados");
  assert.equal(abasDono.find((a) => a.href === "/dashboard/imoveis")?.rotulo, "Anúncios");
});

test("MI-5 tela 6: o texto em português do Brasil e o rascunho com o passo que falta", () => {
  assert.equal(TEXTO_ESCOLHER_CASA, "Escolha a casa que você quer editar.");
  const base = { city: null, neighborhood: null, bedrooms: null, mensal: null, foto: null, continuar: "/x" };
  const [r, s] = linhasDaEscolha([
    { ...base, id: "r", title: "Casa em Santa Mônica", status: "draft", falta: oQueFaltaNoRascunho(pend("fotos")) },
    { ...base, id: "s", title: "Outra", status: "draft", falta: null },
  ] as CasaDoDono[]);
  assert.equal(r.apoio, "Rascunho · falta o passo das fotos");
  assert.equal(s.apoio, "Rascunho");
  const f = fonteSemComentarios(ler(TELA6));
  assert.match(f, /falta: pend \? oQueFaltaNoRascunho\(pend\) : null/);
});

// Já era assim na produção (o rótulo partilhado com a busca, rotuloLivreNoCartao); a decisão tranca-o aqui.
test("MI-6 tela 7: 'Livre a partir de' mostra o ano, como 'Ocupada até'", () => {
  const hoje = new Date("2026-12-13T15:00:00Z");
  const linha = linhaDaOcupacao({ availableFrom: "2026-01-01", minPeriodDays: 30 }, [{ inicio: "2026-11-01", fim: "2027-02-08", tipo: "ocupado" }], hoje);
  assert.equal(linha, "Ocupada até 08/02/2027. Livre a partir de 09/02/2027.");
});

test("MI-7 tela 7: 'anúncio parado por você' só no anúncio que o dono pausou (a pausa da Viva não é dele)", () => {
  assert.equal(linhaDaPausaNoCartao("paused", "dono"), "anúncio parado por você");
  for (const m of ["admin", "conforto", "camera", "avaliacao", "conta", null]) assert.equal(linhaDaPausaNoCartao("paused", m), null, String(m));
  assert.equal(linhaDaPausaNoCartao("active", "dono"), null);
  assert.equal(linhaDaPausaNoCartao("draft", null), null);
  const f = fonteSemComentarios(ler(TELA7));
  assert.match(f, /const pausaDoDono = linhaDaPausaNoCartao\(p\.status, pausas\[p\.id\] \?\? null\);/);
  assert.match(f, /\{pausaDoDono && \(\s*<p className="mt-1 text-sm text-muted" data-testid="cartao-pausado-por-voce">\s*\{pausaDoDono\}\s*<\/p>/);
});

test("MI-8 a aba do dono e os 'voltar' das subpáginas do anúncio dizem o nome da aba, 'Anúncios' (E1488, coordenador, 14/12)", () => {
  const abasDono = abasDoPapelPainel("proprietario");
  // ASSERÇÃO ALTERADA (E1488, decisão do coordenador de 14/12: a 2.ª aba do dono chama-se "Anúncios"; "Meus imóveis" só no grupo do menu)
  assert.deepEqual(abasDono.map((a) => a.rotulo), ["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"]);
  // A exceção da tela 7 (#4738) saiu: o título vem da aba, como em todas as telas de aba (E1421).
  assert.doesNotMatch(ler("src/lib/nav-mobile.ts"), /TITULO_DA_TELA_SOBRE_A_ABA/);
  assert.equal(tituloDaTelaApp("/dashboard/imoveis/abc/desempenho"), "Anúncios");
  for (const sub of ["parceiros", "desempenho", "nivel", "cartao", "conforto"]) {
    const f = fonteSemComentarios(ler(`src/app/(dashboard)/dashboard/imoveis/[id]/${sub}/page.tsx`));
    assert.match(f, /<Link href="\/dashboard\/imoveis"[^>]*>\s*<ArrowLeft className="h-4 w-4" \/> Anúncios\s*<\/Link>/, sub);
  }
});

// MI-9 (Pista 3, mordida do #4741, 14/12/2026): "Meus imóveis" na barra de baixo pede 80 px a 390 (coluna de 76), 73 a 360
// (coluna de 72) e 67 a 320 (coluna de 64), medido no Chromium com o CSS do site e a Inter da casa; cortava. A t2390 e a t643
// pedem os nomes inteiros, sem descer de 11 px (regra 75). Cura: o rótulo pode partir no espaço ("Meus / imóveis"), com linha
// de 12 px e sem intervalo (ícone 24 + 2 × 12 = os mesmos 48 px: a barra fica nos 61 px de --altura-abas, nada fixo por cima é
// tapado), e o conteúdo de cada aba encosta em cima, para os ícones ficarem alinhados.
test("MI-9 o rótulo da barra de baixo pode partir no espaço, nunca cortar; os ícones ficam alinhados em cima", () => {
  const pecas = fonteSemComentarios(ler("src/components/menu-unico/pecas.tsx"));
  // Asserção alterada (seguimento da casca, SEQ-11, 16/12; regra 75 mantida): o rótulo é de 11 px em todas as larguras,
  // lido de casca-estilo.ts (antes 12 px a 390 e 11 abaixo); continua a poder partir no espaço (text-balance, linha de 12),
  // sem nowrap, e a aba encosta em cima. A mesma força: as classes exatas do rótulo e da aba.
  assert.match(pecas, /<span className=\{cn\("block max-w-full text-center text-balance leading-3 max-\[359px\]:tracking-tighter", ESTILO_CASCA\.abaRotulo\)\} data-rotulo>/);
  assert.match(ler("src/lib/menu-unico/casca-estilo.ts"), /abaRotulo: "text-\[11px\]"/);
  assert.doesNotMatch(pecas, /whitespace-nowrap[^"]*" data-rotulo/, "nowrap cortava 'Meus imóveis'");
  assert.doesNotMatch(pecas, /nowrap[^\n]*data-rotulo/, "nowrap cortava 'Meus imóveis'");
  assert.match(pecas, /"relative flex min-h-12 flex-col items-center justify-start", t\.atual/);
  assert.match(ler("src/app/globals.css"), /--altura-abas: 3\.8125rem;/, "a barra continua com 61 px");
  const t2390 = ler("tests/e2e/specs/t2390-e1404-conta-selo-admin.spec.ts");
  assert.match(t2390, /toHaveText\(\["Início", "Anúncios", "Interessados", "Contratos", "Mensagens"\]\)/);
});
