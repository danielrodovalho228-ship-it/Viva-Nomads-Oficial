// E1418, conformidade com o mockup pedido-moradia-sequencia-completa (ramo mockups, 135ee7f8, aprovado a 12/12/2026).
// Fecha as diferenças da Pista 4 (ronda 8, #4647 e #4670): telas 1 a 5 no celular e a tela 8.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { NOTA_O_QUE_VEEM, rotuloSaida } from "./passos-pedido.ts";
import { TEXTO_GERIR_PEDIDO, publicadoCurto } from "./vida-pedido.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const PAGINA = "src/app/(public)/pedidos/novo/page.tsx";

test("C1: a saída diz a data por extenso e os meses (tela 2: «10 de abril de 2027 · 4 meses»)", () => {
  assert.equal(rotuloSaida("2026-12-10", 4), "10 de abril de 2027 · 4 meses");
  assert.equal(rotuloSaida("2026-12-10", 1), "10 de janeiro de 2027 · 1 mês");
  // Sem a entrada ainda não há data: fica só a duração.
  assert.equal(rotuloSaida("", 4), "4 meses");
  assert.equal(rotuloSaida("", 1), "1 mês");
});

test("C2: sem herói — a faixa verde com foto sai do pedido (o mockup abre no «← Voltar» e no título)", () => {
  const d = ler(PAGINA);
  assert.doesNotMatch(d, /Deixe os imóveis virem até você/);
  assert.doesNotMatch(d, /data-testid="pedido-lateral"/);
  assert.doesNotMatch(d, /pedido-lateral\.webp/);
});

test("C3: o começo também tem «← Voltar» (tela 1)", () => {
  const d = ler(PAGINA);
  assert.match(d, /data-testid="pedido-voltar-comeco"/);
});

test("C4: passo 1 — os campos são cartões com o rótulo dentro (Cidade, Entrada, Saída) e o orçamento também", () => {
  const d = ler(PAGINA);
  for (const r of ["Cidade", "Entrada", "Saída", "Até quanto por mês, tudo incluído"]) {
    assert.match(d, new RegExp(`<CartaoCampo rotulo="${r}"`), r);
  }
  // O rótulo fica dentro do cartão, em maiúsculas pequenas (.field .fl do mockup; sem espaçamento, pela regra da casa).
  assert.match(d, /const ROTULO_NO_CARTAO = "block text-\[11\.5px\] font-semibold uppercase text-muted"/);
});

test("C5: passo 1 — sai o «Por quanto tempo»; a duração escolhe-se na Saída; os bairros vão para «Mais detalhes»", () => {
  const d = ler(PAGINA);
  assert.doesNotMatch(d, /Por quanto tempo/);
  assert.match(d, /rotuloSaida\(dataInicio, m\)/);
  const passo1 = d.slice(d.indexOf("{passo === 1 && ("), d.indexOf("{passo === 2 && ("));
  assert.doesNotMatch(passo1, /pedido-bairro"/, "os bairros saem do passo 1");
  // A validade (E370) fica no passo 1: a Pista 4 não a apontou e é regra própria.
  assert.match(passo1, /data-testid="pedido-validade"/);
  const mais = d.indexOf('data-testid="pedido-mais-detalhes"');
  assert.ok(mais > 0 && d.indexOf('data-testid="pedido-bairro"') > mais, "os bairros ficam dentro de «Mais detalhes»");
});

test("C6: rever — sem «Alterar» em cada linha (a revisão é só a leitura)", () => {
  const d = ler(PAGINA);
  const rever = d.slice(d.indexOf('data-testid="pedido-revisao"'), d.indexOf("</dl>", d.indexOf('data-testid="pedido-revisao"')));
  assert.doesNotMatch(rever, /Alterar/);
});

test("C7: tela 8 — «← Voltar» em vez do caminho; botões de largura total; sem o terceiro botão", () => {
  const d = ler("src/app/(public)/cidades/[cidade]/page.tsx");
  const tela8 = d.slice(d.indexOf("function CidadeSemOperacao"));
  assert.match(tela8, /data-testid="cidade-sem-operacao-voltar"/);
  assert.doesNotMatch(tela8, /<nav/);
  assert.doesNotMatch(tela8, /cidade-sem-operacao-cidades/);
  assert.match(tela8, /data-testid="cidade-sem-operacao-pedido"/);
  assert.match(tela8, /className="w-full"[^>]*data-testid="cidade-sem-operacao-pedido"|data-testid="cidade-sem-operacao-pedido"[^>]*className="w-full"/);
  const lista = ler("src/components/pedidos/lista-de-interessados.tsx");
  assert.match(lista, /className="mt-3 w-full"\s+disabled=\{enviando\}\s+data-testid="interessados-entrar"/);
});

// Peça 2 (computador, d1 e d2 do mockup …-desktop.html).
test("C8: d1 — os textos do cartão lateral e do «Gerir o pedido», e o «Publicado» curto", () => {
  assert.equal(NOTA_O_QUE_VEEM, "Sem telefone, sem e-mail. Quem combina é avisado no sino e no e-mail das 9h.");
  assert.equal(
    TEXTO_GERIR_PEDIDO,
    "Editar avisa outra vez só quem combina com a edição. Pausar tira o pedido do mural sem o apagar. Encerrar fecha o pedido e as conversas ficam guardadas.",
  );
  assert.equal(publicadoCurto("2026-12-17T10:00:00Z", "2026-12-17T20:00:00Z"), "Hoje");
  assert.equal(publicadoCurto("2026-12-16T10:00:00Z", "2026-12-17T08:00:00Z"), "Ontem");
  assert.equal(publicadoCurto("2026-12-10T10:00:00Z", "2026-12-17T08:00:00Z"), "Há 7 dias");
});

test("C9: d1 — no computador, ao lado do formulário, «É isto que os proprietários veem» com as 5 linhas e a nota", () => {
  const d = ler(PAGINA);
  const i = d.indexOf('data-testid="pedido-o-que-veem"');
  assert.ok(i > 0, "o cartão lateral existe");
  const aside = d.slice(d.lastIndexOf("<aside", i), d.indexOf("</aside>", i));
  assert.match(aside, /hidden[^"]*lg:block/, "só no computador (o celular tem a revisão no passo próprio)");
  assert.match(aside, /<h2[^>]*>É isto que os proprietários veem<\/h2>/);
  assert.match(aside, /\{NOTA_O_QUE_VEEM\}/);
  assert.match(aside, /linhasQueVeem\.map/);
  const linhas = d.slice(d.indexOf("const linhasQueVeem"), d.indexOf("];", d.indexOf("const linhasQueVeem")));
  const rotulos = [...linhas.matchAll(/\["([^"]+)",/g)].map((m) => m[1]);
  assert.deepEqual(rotulos, ["Cidade", "Período", "Até quanto", "Quem vai", "Motivos"]);
  // Formulário e cartão lado a lado; a coluna larga só no computador.
  assert.match(d, /lg:grid-cols-\[minmax\(0,1fr\)_400px\]/);
  assert.match(d, /max-w-\[600px\] lg:max-w-\[1048px\]/);
});

test("C10: d2 — «O meu pedido» no computador: o pedido à direita (com «Publicado»), «Gerir o pedido» à esquerda", () => {
  const d = ler("src/app/(dashboard)/dashboard/pedidos/[id]/meu-pedido-client.tsx");
  assert.match(d, /lg:grid-cols-\[minmax\(0,1fr\)_400px\]/);
  // As colunas só existem no computador; no celular a ordem é a da tela 7 (resumo, respostas, ações).
  assert.equal((d.match(/className="contents lg:block/g) ?? []).length, 2);
  const lat = d.indexOf('data-testid="meu-pedido-lateral"');
  assert.ok(lat > 0 && d.indexOf('data-testid="meu-pedido-resumo"') > lat, "o resumo fica na coluna da direita");
  assert.ok(d.indexOf('data-testid="meu-pedido-acoes"') > lat, "as ações também");
  assert.ok(d.indexOf('data-testid="meu-pedido-respostas"') < lat, "as respostas ficam à esquerda");
  // Asserção alterada (E1418 conformidade, peça 3, 17/12): o resumo passou a linhas rótulo · valor; o «Publicado» segue.
  assert.match(d, /<dt className="shrink-0 text-muted">Publicado<\/dt>/);
  assert.match(d, /publicadoCurto\(String\(p\.criado_em\), hojeISO\)/);
  assert.match(d, /data-testid="meu-pedido-gerir"/);
  assert.match(d, /\{TEXTO_GERIR_PEDIDO\}/);
  // A ordem do celular (tela 7) segura-se pelas classes order-*.
  for (const [id, o] of [["meu-pedido-resumo-cartao", 2], ["meu-pedido-respostas", 3], ["meu-pedido-acoes", 4]] as const) {
    assert.match(d, new RegExp(`order-${o}[^"]*"[^>]*data-testid="${id}"|data-testid="${id}"[^>]*order-${o}`), id);
  }
});

// Peça 3 (telas 6, 7, 10, 11 e 12; regra do coordenador de 17/12: um PR de conformidade só mexe no visual — posição,
// espaçamento, tipografia, cor; quando o mockup choca com regra decidida, ganha a regra e anota-se o mockup).
const MEU = "src/app/(dashboard)/dashboard/pedidos/[id]/meu-pedido-client.tsx";

test("C11: telas 7, 11 e 12 — um só «← Voltar» (o da moldura), o resumo em linhas, botões a toda a largura", () => {
  const d = ler(MEU);
  assert.doesNotMatch(d, /Os meus pedidos\s*<\/Link>/, "sem o segundo regresso «← Os meus pedidos»");
  const resumo = d.slice(d.indexOf('data-testid="meu-pedido-resumo"'), d.indexOf("</dl>", d.indexOf('data-testid="meu-pedido-resumo"')));
  assert.match(d, /className="divide-y divide-line text-sm"\s+data-testid="meu-pedido-resumo"/);
  assert.match(resumo, /className="flex items-baseline justify-between gap-3 py-2"/, "linhas rótulo · valor");
  const rotulos = [...resumo.matchAll(/\["([^"]+)", r\.\w+\]/g)].map((m) => m[1]);
  assert.deepEqual(rotulos, ["Cidade", "Período", "Até quanto", "Quem vai"]);
  assert.match(resumo, /className="hidden items-baseline justify-between gap-3 py-2 lg:flex"/, "«Publicado» só no computador");
  const acoes = d.slice(d.indexOf('data-testid="meu-pedido-acoes"'), d.indexOf('data-testid="meu-pedido-encerrar"'));
  assert.match(acoes, /className="flex flex-col gap-3"/);
  for (const id of ["meu-pedido-editar", "meu-pedido-pausar", "meu-pedido-reativar"]) {
    assert.match(d, new RegExp(`className="w-full"[^>]*data-testid="${id}"`), id);
  }
  // Tela 11: «Editar o pedido» é o primário; na 7 é de contorno.
  assert.match(d, /variant=\{fase === "sem_resposta" \? "primary" : "secondary"\}/);
  // Regra decidida (sistema de botões da casa): o destrutivo é texto vermelho, nunca caixa. O mockup é anotado.
  assert.match(d, /variant="destructive"[^>]*\n?[^>]*data-testid="meu-pedido-encerrar"|variant="destructive"\s+disabled=\{ocupado\}\s+onClick=\{\(\) => setConfirmarEncerrar\(true\)\}\s+data-testid="meu-pedido-encerrar"/);
  // Tela 12: os dois botões a toda a largura.
  for (const id of ["meu-pedido-pedir-de-novo", "meu-pedido-ajustar-datas"]) {
    assert.match(d, new RegExp(`className="w-full"[^>]*data-testid="${id}"`), id);
  }
  assert.match(d, /className="mt-3 w-full"[^>]*>\s*Ver as respostas/);
});

test("C12: tela 10 — o limite cheio é o aviso âmbar (.guard); com vaga fica a linha discreta", () => {
  const d = ler("src/app/(dashboard)/dashboard/pedidos/pedidos-client.tsx");
  assert.match(
    d,
    /temVaga\s*\?\s*"mb-4 text-sm text-muted"\s*:\s*"mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"/,
  );
});

test("C13: tela 6 — «Ver o meu pedido» primário a toda a largura, depois «Procurar casas enquanto espera» de contorno", () => {
  const d = ler(PAGINA);
  const ar = d.slice(d.indexOf('data-testid="pedido-no-ar-depois"'));
  const verMeu = ar.indexOf('data-testid="pedido-ver-o-meu"');
  const verMapa = ar.indexOf('data-testid="pedido-ver-mapa"');
  assert.ok(verMeu > 0 && verMapa > verMeu, "o primário vem primeiro");
  assert.match(ar, /className="w-full"[^>]*data-testid="pedido-ver-o-meu"/);
  assert.match(ar, /variant="secondary"[^>]*className="w-full"[^>]*data-testid="pedido-ver-mapa"/);
  assert.match(ar, /className="mt-4 flex flex-col gap-3"/);
});
