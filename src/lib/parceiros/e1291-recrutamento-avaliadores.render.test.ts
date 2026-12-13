/*
  E1291 (ESPEC-E1291 v5) — prova de RENDERIZAÇÃO da página REAL de /parceiros/avaliadores, com a leitura REAL da tabela
  (tabelaPublicaDePrecos) sobre um banco falso (e1291-harness/loader.mjs): linhas escolhidas, tabela vazia ou leitura a
  falhar. O estado sem tabela não existe no laboratório (D-B): prova-se aqui.
   • R1  h1 único, a frase de hoje (P1) letra a letra, o botão do topo cheio
   • R5  com tabela: os 3 valores da tabela (não os do mockup), os 3 rótulos da main, o título P2 e a frase do E686
   • R6  sem tabela (vazia, leitura a falhar, sem cliente admin): sem recrutamento-precos, o resto da página fica
   • R10 um só botão cheio dentro de recrutamento-avaliador; o da faixa é inverse
   • Z1  a linha do escudo não aparece fora de recrutamento-requisitos
   • Z2  a linha futura não aparece; a mais nova ganha à antiga
   • Z3  o botão da faixa leva ao mesmo destino que o do topo
   • Z4  "Uberlandia" → "Uberlândia"; a cidade fora do mapa não aparece e deixa a linha de diagnóstico
   • Y1  o caso misto (a cidade fora do mapa semeada primeiro, no mesmo render que Uberlandia)
  Roda: node --test src/lib/parceiros/e1291-recrutamento-avaliadores.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { reaisCurtos } from "../vistoria/vitrine-avaliadores.ts";
import { FRASE_DONO_PAGA_AVALIACAO } from "../vistoria/regras.ts";

register("./e1291-harness/loader.mjs", import.meta.url);
const { default: Pagina } = await import("../../app/(public)/parceiros/avaliadores/page.tsx");

type Banco = { linhas?: unknown[]; erro?: string; tabela?: string; colunas?: string };
const g = globalThis as { __E1291_BANCO?: Banco };
const PASSADO = "2026-01-01T00:00:00Z";
const FUTURO = "2099-01-01T00:00:00Z";
const l = (cidade: string, porte: string, valor: number, vigente_desde = PASSADO) => ({ cidade, porte, valor, inclui_texto: null, vigente_desde, retorno_dias: null, retorno_percentual: null });

async function render(banco: Banco | undefined) {
  g.__E1291_BANCO = banco;
  const avisos: string[] = [];
  const original = console.warn;
  console.warn = (...a: unknown[]) => void avisos.push(a.map(String).join(" "));
  try {
    const html = renderToStaticMarkup(await Pagina());
    return { html, avisos };
  } finally {
    console.warn = original;
    g.__E1291_BANCO = undefined;
  }
}

/** O HTML do elemento com o data-testid dado (o primeiro), contando as aberturas e os fechos da mesma etiqueta. */
function bloco(html: string, testid: string): string | null {
  const i = html.indexOf(`data-testid="${testid}"`);
  if (i < 0) return null;
  const ini = html.lastIndexOf("<", i);
  const tag = html.slice(ini + 1).match(/^\w+/)![0];
  const re = new RegExp(`<${tag}\\b|</${tag}>`, "g");
  re.lastIndex = ini;
  let n = 0;
  for (let m; (m = re.exec(html)); ) {
    n += m[0].startsWith("</") ? -1 : 1;
    if (n === 0) return html.slice(ini, re.lastIndex);
  }
  return null;
}
const conta = (s: string, sub: string) => s.split(sub).length - 1;
const UBERLANDIA = [l("Uberlandia", "estudio", 180), l("Uberlandia", "q1_2", 280), l("Uberlandia", "q3_mais", 380)];

test("R1: um h1 só, a frase de hoje letra a letra e o botão do topo cheio para o pedido", async () => {
  const { html } = await render({ linhas: UBERLANDIA });
  assert.equal(conta(html, "<h1"), 1);
  const topo = bloco(html, "topo-avaliadores")!;
  assert.match(topo, /<h1[^>]*>Seja avaliador credenciado<\/h1>/);
  assert.ok(
    topo.includes("A Viva Nomads está montando a rede de avaliadores credenciados que fazem a avaliação do imóvel antes do anúncio ganhar o selo “vistoriado”. Se você avalia imóveis, peça o credenciamento."),
    "a frase do topo (P1 recusada: fica a de hoje)",
  );
  assert.match(topo, /<a href="\/dashboard\/parceiro\/avaliacao"[^>]*data-cta="primary"[^>]*data-testid="pedir-credenciamento"|<a href="\/dashboard\/parceiro\/avaliacao"[^>]*data-testid="pedir-credenciamento"[^>]*data-cta="primary"/);
});

test("R5: com tabela, os 3 valores da tabela, os 3 rótulos da main, o título P2 com Uberlândia e a frase do E686", async () => {
  const { html, avisos } = await render({ linhas: UBERLANDIA });
  const precos = bloco(html, "recrutamento-precos");
  assert.ok(precos, "a secção aparece");
  assert.match(precos, /data-cidade="uberlandia"/);
  assert.ok(precos.includes(">Valores de referência em Uberlândia<"));
  assert.equal(conta(precos, "data-porte="), 3);
  for (const [porte, rotulo, valor] of [["estudio", "Estúdio", 180], ["q1_2", "1–2 quartos", 280], ["q3_mais", "3+ quartos", 380]] as const) {
    const linha = precos.match(new RegExp(`<[^>]*data-porte="${porte}"[^>]*>[\\s\\S]*?</li>`))?.[0] ?? "";
    assert.ok(linha.includes(rotulo), rotulo);
    assert.ok(linha.includes(reaisCurtos(valor)), `${porte}: ${reaisCurtos(valor)}`);
  }
  assert.doesNotMatch(precos, /R\$\s*(?:150|250|350)\b/, "não os do mockup");
  assert.ok(precos.includes("Você define o seu valor e o seu prazo"));
  assert.deepEqual(avisos, []);
});

test("R5: a leitura vai à tabela vistoria_precos com o select de sempre", async () => {
  const banco: Banco = { linhas: UBERLANDIA };
  g.__E1291_BANCO = banco;
  await Pagina();
  g.__E1291_BANCO = undefined;
  assert.equal(banco.tabela, "vistoria_precos");
  assert.equal(banco.colunas, "cidade, porte, valor, inclui_texto, vigente_desde, retorno_dias, retorno_percentual");
});

for (const [caso, banco] of [["tabela vazia", { linhas: [] }], ["leitura a falhar", { erro: "falhou" }], ["sem cliente admin", undefined]] as const) {
  test(`R6: ${caso} — sem recrutamento-precos, e o resto da página fica`, async () => {
    const { html } = await render(banco as Banco | undefined);
    assert.equal(bloco(html, "recrutamento-precos"), null);
    assert.doesNotMatch(html, /Valores de referência/);
    for (const t of ["topo-avaliadores", "recrutamento-como", "recrutamento-requisitos", "recrutamento-pagamento", "recrutamento-faixa", "pedir-credenciamento", "pedir-credenciamento-faixa"]) {
      assert.ok(bloco(html, t), t);
    }
  });
}

test("R10 + Z3: um só botão cheio dentro da página; o da faixa é inverse e leva ao mesmo destino que o do topo", async () => {
  const { html } = await render({ linhas: UBERLANDIA });
  const pagina = bloco(html, "recrutamento-avaliador")!;
  assert.equal(conta(pagina, 'data-cta="primary"'), 1);
  const faixa = bloco(html, "recrutamento-faixa")!;
  assert.ok(faixa.includes("Faça parte da rede de avaliadores da Viva"), "título P5");
  assert.ok(faixa.includes("Um só pedido"));
  const botao = faixa.match(/<a [^>]*data-testid="pedir-credenciamento-faixa"[^>]*>/)?.[0] ?? "";
  assert.match(botao, /href="\/dashboard\/parceiro\/avaliacao"/);
  assert.match(botao, /bg-white text-forest/, "inverse");
  assert.match(botao, /data-cta=""/);
  const topo = pagina.match(/<a [^>]*data-testid="pedir-credenciamento"[^>]*>/)?.[0] ?? "";
  assert.equal(topo.match(/href="([^"]+)"/)?.[1], botao.match(/href="([^"]+)"/)?.[1]);
  assert.equal(conta(pagina, 'data-testid="pedir-credenciamento"'), 1, "o testid do topo só no topo (t314)");
});

test("Z1: a linha do escudo não aparece fora de recrutamento-requisitos; dentro, o requisito fica", async () => {
  const { html } = await render({ linhas: UBERLANDIA });
  const req = bloco(html, "recrutamento-requisitos")!;
  // Asserção alterada (varredura pública de 12/12/2026, ordem do Daniel: a verificação de identidade está em preparação e não funciona para contas reais): o requisito diz o estado real.
  assert.ok(req.includes("Identidade verificada na Viva, quando a verificação estiver disponível (está em preparação)."));
  assert.equal(conta(html.replace(req, ""), "Identidade verificada"), 0);
});

test("Z2: a linha futura não aparece; no porte com duas linhas, só a mais nova", async () => {
  const { html } = await render({
    linhas: [l("Uberlandia", "estudio", 170, "2026-01-01T00:00:00Z"), l("Uberlandia", "estudio", 190, "2026-06-01T00:00:00Z"), l("Uberlandia", "q1_2", 290), l("Uberlandia", "q3_mais", 999, FUTURO)],
  });
  const precos = bloco(html, "recrutamento-precos")!;
  assert.ok(precos.includes(reaisCurtos(190)));
  assert.ok(!precos.includes(reaisCurtos(170)), "a antiga não aparece");
  assert.ok(!precos.includes(reaisCurtos(999)), "a futura não aparece");
  assert.equal(conta(precos, "data-porte="), 2);
});

test("Z4: semeia 'Uberlandia' (como na produção) e o ecrã diz 'Uberlândia', sem nenhum 'Uberlandia'", async () => {
  const { html } = await render({ linhas: UBERLANDIA });
  assert.ok(html.includes("Valores de referência em Uberlândia"));
  assert.doesNotMatch(html, /Uberlandia/);
});

test("Z4: só uma cidade fora do mapa — sem quadro, sem o nome gravado, e a linha de diagnóstico uma vez", async () => {
  const { html, avisos } = await render({ linhas: [l("Cidade Fora Do Mapa", "estudio", 123)] });
  assert.equal(bloco(html, "recrutamento-precos"), null);
  assert.doesNotMatch(html, /Cidade Fora Do Mapa/);
  assert.equal(avisos.length, 1);
  assert.ok(avisos[0].startsWith("[E1291] "), avisos[0]);
  assert.ok(avisos[0].includes("Cidade Fora Do Mapa"));
});

test("Y1: caso misto — a cidade fora do mapa (semeada primeiro) não aparece, Uberlândia aparece, e só ela deixa o diagnóstico", async () => {
  const { html, avisos } = await render({ linhas: [l("Cidade Fora Do Mapa", "estudio", 123), l("Cidade Fora Do Mapa", "q1_2", 124), ...UBERLANDIA] });
  const precos = bloco(html, "recrutamento-precos");
  assert.ok(precos, "a secção aparece");
  assert.equal(conta(precos, "data-cidade="), 1);
  assert.ok(precos.includes("Valores de referência em Uberlândia"));
  assert.ok(precos.includes(reaisCurtos(280)));
  assert.doesNotMatch(html, /Cidade Fora Do Mapa/);
  assert.ok(!html.includes(reaisCurtos(123)) && !html.includes(reaisCurtos(124)), "nem os valores da outra cidade");
  assert.equal(avisos.length, 1);
  assert.ok(avisos[0].startsWith("[E1291] ") && avisos[0].includes("Cidade Fora Do Mapa"));
});

test("E686/t314: recrutamento-pagamento sem R$, com o texto de hoje", async () => {
  const { html } = await render({ linhas: UBERLANDIA });
  const pag = bloco(html, "recrutamento-pagamento")!;
  assert.doesNotMatch(pag, /R\$\s*\d/);
  assert.ok(pag.includes(`Você define o seu valor e o seu prazo em cada pedido; a tabela da Viva para a cidade e o porte do imóvel é só uma referência. ${FRASE_DONO_PAGA_AVALIACAO}`));
});
