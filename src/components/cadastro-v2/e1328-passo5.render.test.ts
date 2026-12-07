/*
  E1328 (Cadastro v2, etapa D, Passo 5) — prova de RENDERIZAÇÃO das vistas do Passo 5 e do cabeçalho do passo, as peças
  que o protótipo e o assistente real partilham (os .tsx reais; só as bordas são dublês, render-harness/loader.mjs).
  Prende o que sai na tela: "Comodidades · N de 3" por cima da pergunta; 5.1 um cartão por quarto, as camas com o
  contador e "Adicionar outra cama", o erro só no quarto sem cama; 5.2 os 12 itens com a frase do coordenador e as
  marcas; 5.3 as categorias fechadas com "N escolhido(s)". E o clique: cada controlo chama o seu handler com o que deve.
  Roda: node --test src/components/cadastro-v2/e1328-passo5.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { CabecalhoPasso } = await import("./cabecalho-passo.tsx");
const { QuartosECamasVista, PadraoMinimoVista, ExtrasVista, ObrigatoriosVista, GruposFechados, SugeridasDaFotoVista } = await import("./etapa-comodidades.tsx");
const { TIPOS_CAMA, fichaVazia } = await import("../../lib/ficha-dentro/ficha-dentro.ts");
const { ITENS_CONFORTO } = await import("../../config/conforto-minimo.ts");
const { AMENITY_GROUPS, PROPERTY_TYPES, amenityKeysFromLabels, comodidadeValeParaTipo, comodidadesDoTipo } = await import("../../lib/amenities.ts");
const { ESSENCIAIS_TRABALHO, OPCIONAIS_TRABALHO } = await import("../../lib/anuncio/sugestoes-cadastro.ts");

const nada = () => {};
const conta = (html: string, s: string) => html.split(s).length - 1;

/** Percorre a árvore devolvida pelo componente (sem renderizar), para achar os handlers. */
function achar(no: ReactNode, pred: (e: ReactElement<Record<string, unknown>>) => boolean): ReactElement<Record<string, unknown>>[] {
  if (!no || typeof no !== "object") return [];
  if (Array.isArray(no)) return no.flatMap((x) => achar(x, pred));
  const e = no as ReactElement<Record<string, unknown>>;
  return [...(pred(e) ? [e] : []), ...achar(e.props?.children as ReactNode, pred)];
}

test("cabeçalho: o sobretítulo verde por cima da pergunta (h1), as classes do protótipo e o testid pedido", () => {
  const html = renderToStaticMarkup(h(CabecalhoPasso, { subtitulo: "Comodidades · 2 de 3", pergunta: "O que o imóvel oferece?", testidPergunta: "passo-titulo" }));
  assert.equal(
    html,
    '<p class="text-sm font-semibold text-forest" data-testid="v2-sobretitulo">Comodidades · 2 de 3</p><h1 class="mt-1 text-2xl font-semibold text-ink" data-testid="passo-titulo">O que o imóvel oferece?</h1>',
  );
  const sem = renderToStaticMarkup(h(CabecalhoPasso, { pergunta: "Regras da casa", ajuda: "Uma linha." }));
  assert.equal(sem, '<h1 class="mt-1 text-2xl font-semibold text-ink" data-testid="v2-pergunta">Regras da casa</h1><p class="mt-2 text-sm text-muted">Uma linha.</p>');
});

test("5.1: um cartão por quarto, as camas com o contador, 'Adicionar outra cama' em cada um; o erro só no quarto vazio", () => {
  const quartos = [[{ tipo: "casal" as const, qtd: 1 }], []];
  const base = { escolha: null, aoEscolha: nada, aoMudar: nada, aoAdicionar: nada, aoMudarTipo: nada };
  const html = renderToStaticMarkup(h(QuartosECamasVista, { ...base, quartos, erro: null }));
  assert.equal(conta(html, 'data-testid="v2-quarto-'), 2);
  assert.match(html, /<li class="rounded-lg border bg-white p-4 border-line" data-testid="v2-quarto-1"><p class="text-base font-semibold text-ink">Quarto 1<\/p>/);
  assert.match(html, /data-testid="v2-contador-q1-cama-0"[\s\S]*?Cama de casal[\s\S]*?>1<\/span>/);
  assert.equal(conta(html, "Adicionar outra cama"), 2);
  assert.equal(conta(html, 'data-testid="v2-contador-q2-'), 0, "o quarto 2 sem camas não tem contador");
  assert.doesNotMatch(html, /role="alert"/);
  assert.equal(conta(html, 'data-testid="v2-trocar-tipo-q1-cama-0"'), 1, "a cama acrescentada muda de tipo na própria linha");
  assert.equal(conta(html, "<fieldset"), 0, "a escolha do tipo só abre pelo botão");
  const comErro = renderToStaticMarkup(h(QuartosECamasVista, { ...base, quartos, erro: "Cada quarto precisa de pelo menos uma cama." }));
  assert.equal(conta(comErro, "Cada quarto precisa de pelo menos uma cama."), 1, "só no quarto vazio");
  assert.match(comErro, /<li class="rounded-lg border bg-white p-4 border-red-700" data-testid="v2-quarto-2">/);
  assert.match(comErro, /<li class="rounded-lg border bg-white p-4 border-line" data-testid="v2-quarto-1">/);
});

test("5.1 (coordenador, 06/12): 'Adicionar outra cama' só ABRE a escolha do tipo — nada é acrescentado sem escolher", () => {
  const chamadas: unknown[][] = [];
  const cb = {
    aoEscolha: (...a: unknown[]) => chamadas.push(["escolha", ...a]),
    aoMudar: (...a: unknown[]) => chamadas.push(["mudar", ...a]),
    aoAdicionar: (...a: unknown[]) => chamadas.push(["adicionar", ...a]),
    aoMudarTipo: (...a: unknown[]) => chamadas.push(["tipo", ...a]),
  };
  const arvore = QuartosECamasVista({ ...cb, quartos: [[], [{ tipo: "solteiro", qtd: 2 }]], erro: null, escolha: null });
  const adicionar = achar(arvore, (e) => typeof e.props?.["data-testid"] === "string" && (e.props["data-testid"] as string).startsWith("v2-adicionar-cama-"));
  assert.equal(adicionar.length, 2);
  (adicionar[1].props.onClick as () => void)();
  const contador = achar(arvore, (e) => typeof e.props?.aoMudar === "function" && e.props?.id === "q2-cama-0");
  (contador[0].props.aoMudar as (n: number) => void)(3);
  const trocar = achar(arvore, (e) => e.props?.["data-testid"] === "v2-trocar-tipo-q2-cama-0");
  (trocar[0].props.onClick as () => void)();
  assert.deepEqual(chamadas, [["escolha", { quarto: 1, cama: null }], ["mudar", 1, 0, 3], ["escolha", { quarto: 1, cama: 0 }]], "abrir a escolha não acrescenta cama");
});

test("5.1: a escolha aberta — os 6 tipos da ficha (o componente de escolha), nenhum marcado ao acrescentar; o escolhido é o gravado", () => {
  const quartos = [[{ tipo: "casal" as const, qtd: 1 }]];
  const html = renderToStaticMarkup(h(QuartosECamasVista, { quartos, erro: null, escolha: { quarto: 0, cama: null }, aoEscolha: nada, aoMudar: nada, aoAdicionar: nada, aoMudarTipo: nada }));
  assert.equal(conta(html, "<fieldset"), 1);
  assert.match(html, /<legend class="text-sm font-semibold text-ink">Qual cama\?<\/legend>/);
  assert.equal(conta(html, 'type="radio"'), TIPOS_CAMA.length);
  assert.doesNotMatch(html, /type="radio"[^>]* checked=""/, "nenhum tipo nasce escolhido (W-3)");
  assert.equal(conta(html, 'data-testid="v2-adicionar-cama-1"'), 0, "com a escolha aberta, o botão dá lugar a ela");
  assert.match(html, /data-testid="v2-cancelar-escolha-1"[^>]*>Cancelar<\/button>/);

  for (const t of TIPOS_CAMA) {
    const chamadas: unknown[][] = [];
    const arvore = QuartosECamasVista({
      quartos, erro: null, escolha: { quarto: 0, cama: null },
      aoEscolha: (...a: unknown[]) => chamadas.push(["escolha", ...a]),
      aoMudar: nada,
      aoAdicionar: (...a: unknown[]) => chamadas.push(["adicionar", ...a]),
      aoMudarTipo: (...a: unknown[]) => chamadas.push(["tipo", ...a]),
    });
    const linha = achar(arvore, (e) => e.props?.testid === `v2-tipo-cama-1-${t.valor}`);
    (linha[0].props.aoEscolher as () => void)();
    assert.deepEqual(chamadas, [["adicionar", 0, t.valor], ["escolha", null]], `${t.valor}: o tipo gravado é o escolhido`);
  }

  const chamadas: unknown[][] = [];
  const troca = QuartosECamasVista({
    quartos, erro: null, escolha: { quarto: 0, cama: 0 },
    aoEscolha: (...a: unknown[]) => chamadas.push(["escolha", ...a]),
    aoMudar: nada,
    aoAdicionar: (...a: unknown[]) => chamadas.push(["adicionar", ...a]),
    aoMudarTipo: (...a: unknown[]) => chamadas.push(["tipo", ...a]),
  });
  assert.match(renderToStaticMarkup(troca as ReactElement), /name="q1-tipo-cama" checked="" value="casal"/, "ao trocar, o tipo atual vem marcado");
  (achar(troca, (e) => e.props?.testid === "v2-tipo-cama-1-king")[0].props.aoEscolher as () => void)();
  (achar(troca, (e) => e.props?.["data-testid"] === "v2-cancelar-escolha-1")[0].props.onClick as () => void)();
  assert.deepEqual(chamadas, [["tipo", 0, 0, "king"], ["escolha", null], ["escolha", null]]);
});

test("5.2: a frase do coordenador e os 12 itens (rótulo e critério); marcados só os do conjunto; o clique diz a chave", () => {
  const marcados = new Set(["cama_colchao", "agua_quente"]);
  const html = renderToStaticMarkup(h(PadraoMinimoVista, { marcados, erro: null, aoAlternar: nada }));
  assert.match(html, /^<div><p class="text-sm text-ink">Estes itens são exigidos para publicar\.<\/p>/);
  assert.equal(conta(html, 'type="checkbox"'), ITENS_CONFORTO.length);
  assert.equal(ITENS_CONFORTO.length, 12);
  for (const i of ITENS_CONFORTO) {
    const bloco = html.slice(html.indexOf(`data-testid="v2-padrao-${i.chave}"`));
    const input = bloco.slice(0, bloco.indexOf("/>"));
    assert.equal(/ checked=""/.test(input), marcados.has(i.chave), `${i.chave}: marcado só se estiver no conjunto`);
    assert.ok(bloco.includes(i.rotulo) && bloco.includes(i.criterio), `${i.chave}: rótulo e critério`);
  }
  const chaves: string[] = [];
  const arvore = PadraoMinimoVista({ marcados, erro: "Falhou.", aoAlternar: (k: string) => chaves.push(k) });
  const caixas = achar(arvore, (e) => e.type === "input");
  (caixas[3].props.onChange as () => void)();
  assert.deepEqual(chaves, [ITENS_CONFORTO[3].chave]);
  assert.match(renderToStaticMarkup(arvore as ReactElement), /role="alert"[^>]*>Falhou\.<\/p>/);
});

test("5.3: a ajuda, as categorias fechadas (sem open), 'N escolhido(s)' na categoria, o clique diz a chave", () => {
  const escolhidos = new Set(["mesa_trabalho"]);
  const html = renderToStaticMarkup(h(ExtrasVista, { grupos: AMENITY_GROUPS, escolhidos, erro: null, aoAlternar: nada }));
  assert.match(html, /^<div><p class="text-sm text-muted">Opcionais\. Abra só as categorias que valem para o imóvel\.<\/p>/);
  assert.equal(conta(html, "<details"), AMENITY_GROUPS.length);
  assert.doesNotMatch(html, /<details[^>]* open/);
  assert.match(html, /Trabalho<span class="ml-2 text-sm font-normal text-muted">1 escolhido<\/span>/);
  assert.equal(conta(html, "escolhido"), 1, "só a categoria com escolha diz");
  const dois = renderToStaticMarkup(h(ExtrasVista, { grupos: AMENITY_GROUPS, escolhidos: new Set(["mesa_trabalho", "home_office"]), erro: null, aoAlternar: nada }));
  assert.match(dois, /Trabalho<span class="ml-2 text-sm font-normal text-muted">2 escolhidos<\/span>/);
  const chaves: string[] = [];
  const arvore = ExtrasVista({ grupos: AMENITY_GROUPS, escolhidos, erro: null, aoAlternar: (k: string) => chaves.push(k) });
  const caixa = achar(arvore, (e) => e.type === "input")[2];
  (caixa.props.onChange as () => void)();
  assert.deepEqual(chaves, [AMENITY_GROUPS[0].items[2].key]);
});

test("5.2 (W-1): internet e privacidade ao lado do padrão mínimo, com o asterisco; a internet em Mbps, só dígitos", () => {
  const priv = { semCamerasInterior: false, camerasExternas: "", tipoAcesso: null, senhaTrocadaEstadia: false };
  const html = renderToStaticMarkup(h(ObrigatoriosVista, { mbps: "", aoMbps: nada, semInternet: false, privacidade: priv, aoPrivacidade: nada, ficha: fichaVazia(1), aoFicha: nada }));
  assert.match(html, /^<div class="mt-6 space-y-4" data-testid="v2-obrigatorios">/);
  assert.match(html, /data-testid="v2-internet"[\s\S]*Velocidade da internet<span data-testid="marca-obrigatorio">/);
  assert.match(html, /aria-label="Velocidade da internet em Mbps"/);
  assert.match(html, /data-testid="privacidade-campos"[\s\S]*Privacidade e acesso<span data-testid="marca-obrigatorio">/);
  assert.match(html, /data-testid="declaracao-sem-cameras"/);
  assert.match(html, /data-testid="legenda-obrigatorio"/, "a legenda do asterisco junto deles (E608)");
  const sem = renderToStaticMarkup(h(ObrigatoriosVista, { mbps: "", aoMbps: nada, semInternet: true, privacidade: priv, aoPrivacidade: nada, ficha: fichaVazia(1), aoFicha: nada }));
  assert.doesNotMatch(sem, /aria-label="Velocidade da internet em Mbps"/, "sem internet (E102-B): a velocidade não é pedida");
  assert.match(sem, /data-testid="sem-internet-imovel">Sem internet no imóvel</);
  const valores: string[] = [];
  const arvore = ObrigatoriosVista({ mbps: "", aoMbps: (v: string) => valores.push(v), semInternet: false, privacidade: priv, aoPrivacidade: nada, ficha: fichaVazia(1), aoFicha: nada });
  const input = achar(arvore, (e) => e.props?.["aria-label"] === "Velocidade da internet em Mbps")[0];
  (input.props.onChange as (e: { target: { value: string } }) => void)({ target: { value: "3a00 Mbps" } });
  assert.deepEqual(valores, ["300"]);
});

test("5.3 (W-1): os opcionais em grupos FECHADOS, a mesma caixa dos extras; 'aberto' abre o pedido", () => {
  const grupos = [
    { id: "dentro", titulo: "O que tem dentro", conteudo: h("p", null, "ficha") },
    { id: "nivel", titulo: "Nível do imóvel", conteudo: h("p", null, "nível") },
  ];
  const html = renderToStaticMarkup(h(GruposFechados, { grupos }));
  assert.match(html, /^<div class="mt-6 divide-y divide-line rounded-lg border border-line bg-white" data-testid="v2-grupos">/);
  assert.equal(conta(html, "<details"), 2);
  assert.doesNotMatch(html, /<details[^>]* open/);
  assert.match(html, /<details class="group px-4" data-testid="v2-grupo-dentro"><summary class="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-base font-semibold text-ink"><span>O que tem dentro<\/span>/);
  const aberto = renderToStaticMarkup(h(GruposFechados, { grupos: [grupos[0], { ...grupos[1], aberto: true }] }));
  assert.match(aberto, /<details class="group px-4" data-testid="v2-grupo-nivel" open="">/);
  assert.equal(conta(aberto, ' open=""'), 1);
});

test("5.2 (decisão do #4425): a ficha (ar, roupa de cama e banho, cozinha) aberta ao lado dos outros obrigatórios — nunca num grupo fechado", () => {
  const priv = { semCamerasInterior: false, camerasExternas: "", tipoAcesso: null, senhaTrocadaEstadia: false };
  const html = renderToStaticMarkup(h(ObrigatoriosVista, { mbps: "", aoMbps: nada, semInternet: false, privacidade: priv, aoPrivacidade: nada, ficha: fichaVazia(2), aoFicha: nada }));
  assert.match(html, /data-testid="privacidade-campos"[\s\S]*<div class="rounded-lg border border-line bg-white p-4" data-testid="v2-ficha"><section class="space-y-4" data-testid="ficha-dentro"/);
  assert.match(html, /data-testid="v2-ficha"[\s\S]*data-testid="legenda-obrigatorio"/, "a ficha antes da legenda");
  // Aberta: a única caixa fechada é a dos pratos e talheres, que é opcional (nunca entra nas faltas, E660).
  assert.equal(conta(html, "<details"), 1);
  assert.match(html, /<details[^>]*><summary[^>]*>Pratos e talheres \(opcional\)<\/summary>/);
  assert.equal(conta(html, 'data-testid="ficha-quarto-'), 2);
  assert.doesNotMatch(html, /Cama casal/, "as camas ficam na 5.1");
  const f = fichaVazia(1);
  const mudou: unknown[] = [];
  const arvore = ObrigatoriosVista({ mbps: "", aoMbps: nada, semInternet: false, privacidade: priv, aoPrivacidade: nada, ficha: f, aoFicha: (x: unknown) => void mudou.push(x), mostrarFaltasFicha: true });
  const campos = achar(arvore, (e) => e.props?.semCamas === true)[0];
  assert.equal(campos.props.ficha, f);
  assert.equal(campos.props.mostrarFaltas, true);
  (campos.props.onChange as (x: unknown) => void)("nova");
  assert.deepEqual(mudou, ["nova"]);
});

test("5.3 W-3 (decisão do #4425): o que a foto sugere aparece POR MARCAR, com a frase do coordenador; só o toque marca", () => {
  const marcadas: string[] = [];
  const tiradas: string[] = [];
  const itens = [{ chave: "maquina_lavar", rotulo: "Máquina de lavar" }, { chave: "mobiliado", rotulo: "Mobiliado completo" }];
  const html = renderToStaticMarkup(h(SugeridasDaFotoVista, { itens, aoMarcar: (k: string) => marcadas.push(k), aoDescartar: (k: string) => tiradas.push(k) }));
  assert.equal(marcadas.length, 0, "desenhar não marca nada");
  assert.match(html, /^<section class="mt-6 rounded-lg border border-line bg-white p-4" data-testid="v2-sugeridas-foto"><p class="text-base font-semibold text-ink">Pela sua foto, parece que o imóvel tem isto\. Confirme o que estiver certo\.<\/p>/);
  assert.equal(conta(html, 'type="checkbox"'), 2);
  assert.doesNotMatch(html, /checked=""/, "nenhuma caixa vem marcada");
  assert.equal(conta(html, ">Não é isso</button>"), 2);
  const arvore: ReactNode = SugeridasDaFotoVista({ itens, aoMarcar: (k: string) => marcadas.push(k), aoDescartar: (k: string) => tiradas.push(k) });
  const caixas = achar(arvore, (e) => e.props?.type === "checkbox");
  assert.ok(caixas.every((c) => c.props.checked === false));
  (caixas[1].props.onChange as () => void)();
  assert.deepEqual(marcadas, ["mobiliado"]);
  const botoes = achar(arvore, (e) => e.type === "button");
  (botoes[0].props.onClick as () => void)();
  assert.deepEqual(tiradas, ["maquina_lavar"]);
  assert.equal(renderToStaticMarkup(h(SugeridasDaFotoVista, { itens: [], aoMarcar: nada, aoDescartar: nada })), "", "sem sugestão, nada");
});

test("3a (decisão do #4425): os itens de trabalho de um anúncio antigo aparecem marcados nos extras 'Trabalho' — rascunho e publicado, em todos os tipos", () => {
  const trabalho = AMENITY_GROUPS.find((g) => g.category === "trabalho")!;
  const chaves = [...ESSENCIAIS_TRABALHO, ...OPCIONAIS_TRABALHO].map((e) => e.chave);
  const rotulos = chaves.map((k) => trabalho.items.find((i) => i.key === k)!.label);
  // Como a página os traz: o rascunho grava amenityKeys; o publicado grava os rótulos (amenityKeysFromLabels).
  const doRascunho: Record<string, boolean> = Object.fromEntries(chaves.map((k) => [k, true]));
  const doPublicado: Record<string, boolean> = Object.fromEntries(amenityKeysFromLabels(rotulos).map((k) => [k, true]));
  for (const { value: tipo } of PROPERTY_TYPES) {
    for (const [origem, amenityKeys] of [["rascunho", doRascunho], ["publicado", doPublicado]] as const) {
      const escolhidos = new Set(Object.keys(amenityKeys).filter((k) => amenityKeys[k]));
      const html = renderToStaticMarkup(h(ExtrasVista, { grupos: comodidadesDoTipo(tipo), escolhidos, erro: null, aoAlternar: nada }));
      const ini = html.indexOf('data-testid="v2-extras-trabalho"');
      assert.ok(ini > 0, `${tipo}/${origem}: a categoria Trabalho existe`);
      const grupo = html.slice(ini, html.indexOf("</details>", ini));
      const valem = chaves.filter((k) => comodidadeValeParaTipo(k, tipo));
      assert.deepEqual(valem, chaves, `${tipo}: nenhum item de trabalho gravado fica escondido pelo tipo`);
      for (const k of valem) assert.match(grupo, new RegExp(`data-testid="v2-extra-${k}"><input type="checkbox"[^>]* checked=""`), `${tipo}/${origem}: ${k} marcado`);
      assert.match(grupo, new RegExp(`Trabalho<span class="ml-2 text-sm font-normal text-muted">${valem.length} ${valem.length === 1 ? "escolhido" : "escolhidos"}</span>`));
    }
  }
});
