/*
  E1355 (ORDEM-DUET-2032 / 2060) — a TELA dos dados lidos das fotos.
   • Prova de RENDERIZAÇÃO (os .tsx reais; só ícones e a imagem do Next são dublês, e1355-harness/loader.mjs):
     a marca "Lido das suas fotos" nos campos, o toque "Confirmar estes dados" da etapa, o Passo 1 (tipo).
   • Trava de FONTE (sem comentários) do assistente (page.tsx) e da barreira do servidor (actions.ts): quem marca, quem
     confirma, o que vai para o rascunho e para a publicação, e que a capa fica de fora.
  Roda: node --test 'src/app/(dashboard)/dashboard/imoveis/novo/e1355-lidos-na-tela.render.test.ts'
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../../../../../lib/fonte-sem-comentarios.ts";
import { BOTAO_CONFIRMAR_LIDOS, MARCA_LIDO, MARCA_SUGESTAO_LIDA } from "../../../../../lib/anuncio/lidos-das-fotos.ts";

register("./e1355-harness/loader.mjs", import.meta.url);
const { LinhaNumero, Labeled } = await import("./campos.tsx");
const { EtapaTipo } = await import("./etapa-tipo.tsx");
const { ConfirmarLidos } = await import("../../../../../components/anuncio/confirmar-lidos.tsx");

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));
const PAGINA = ler("./page.tsx");
const ENCONTRAMOS = ler("./etapa-encontramos.tsx");
const ACOES = ler("../../../../../lib/data/actions.ts");
/** O corpo de uma função (do nome até ao fim do bloco), para olhar só dentro dela. */
function corpo(fonte: string, inicio: string): string {
  const i = fonte.indexOf(inicio);
  assert.ok(i >= 0, `não achei: ${inicio}`);
  let n = 0;
  for (let j = fonte.indexOf("{", i); j < fonte.length; j++) {
    if (fonte[j] === "{") n++;
    else if (fonte[j] === "}" && --n === 0) return fonte.slice(i, j + 1);
  }
  throw new Error(`bloco sem fim: ${inicio}`);
}

test("E1355 R1 — o toque da etapa: a marca, o que foi lido e o botão 'Confirmar estes dados'", () => {
  const html = renderToStaticMarkup(h(ConfirmarLidos, { campos: ["quartos", "banheiros", "capacidade"], onConfirmar: () => {} }));
  assert.match(html, /data-testid="confirmar-lidos"/);
  assert.match(html, new RegExp(`${MARCA_LIDO}: Quartos, Banheiros e Pessoas\\.`));
  assert.match(html, new RegExp(`<button type="button"[^>]*data-testid="confirmar-lidos-botao"[^>]*>${BOTAO_CONFIRMAR_LIDOS}</button>`));
  assert.equal(renderToStaticMarkup(h(ConfirmarLidos, { campos: [], onConfirmar: () => {} })), "");
});

test("E1355 R2 — título e descrição: marcados como SUGESTÃO lida das fotos (não como dado)", () => {
  const html = renderToStaticMarkup(h(ConfirmarLidos, { campos: ["titulo", "descricao"], onConfirmar: () => {} }));
  assert.match(html, new RegExp(`${MARCA_SUGESTAO_LIDA}: Título e Descrição\\.`));
  assert.doesNotMatch(html, new RegExp(`${MARCA_LIDO}:`));
  assert.match(html, new RegExp(`>${BOTAO_CONFIRMAR_LIDOS}</button>`));
});

test("E1355 R3 — o campo lido leva a marca 'Lido das suas fotos' (e não o 'Sugerido · confira')", () => {
  const lido = renderToStaticMarkup(h(LinhaNumero, { label: "Quartos", dica: "Número de quartos", valor: "2", onChange: () => {}, sugerido: true, lido: true }));
  assert.match(lido, new RegExp(`data-testid="marca-lido"[^>]*>.*${MARCA_LIDO}</span>`));
  assert.doesNotMatch(lido, /data-testid="marca-sugerido"/);
  const sugerido = renderToStaticMarkup(h(LinhaNumero, { label: "Pessoas", dica: "Quantas", valor: "4", onChange: () => {}, sugerido: true }));
  assert.match(sugerido, /data-testid="marca-sugerido"/);
  assert.doesNotMatch(sugerido, /data-testid="marca-lido"/);
  const rotulo = renderToStaticMarkup(h(Labeled, { label: "Título do anúncio", lido: true, textoLido: MARCA_SUGESTAO_LIDA, children: h("input", {}) }));
  assert.match(rotulo, new RegExp(`data-testid="marca-lido"[^>]*>.*${MARCA_SUGESTAO_LIDA}</span>`));
});

test("E1355 R4 — Passo 1: o tipo lido das fotos mostra a marca e o toque; sem leitura, nada", () => {
  const lido = renderToStaticMarkup(h(EtapaTipo, { tipo: "casa", onTipo: () => {}, sugerido: true, lido: true, onConfirmarLidos: () => {} }));
  assert.match(lido, new RegExp(`${MARCA_LIDO}: Tipo do imóvel\\.`));
  assert.match(lido, new RegExp(`>${BOTAO_CONFIRMAR_LIDOS}</button>`));
  assert.doesNotMatch(lido, /Sugerido pelas fotos · confira\./);
  const sem = renderToStaticMarkup(h(EtapaTipo, { tipo: "casa", onTipo: () => {}, sugerido: false, lido: false, onConfirmarLidos: () => {} }));
  assert.doesNotMatch(sem, /confirmar-lidos/);
});

test("E1355 P1 — a IA das fotos marca os seis campos que preencheu; a capa nunca entra na lista", () => {
  const aplicar = corpo(PAGINA, "function aplicarSugestao(");
  assert.match(aplicar, /setLidosDasFotos\(\(l\) => juntarLidos\(l, marcados\)\)/);
  const capa = aplicar.slice(aplicar.indexOf("d.capa"));
  assert.doesNotMatch(capa, /setLidosDasFotos|juntarLidos/);
});

test("E1355 P2 — mexer no campo confirma esse campo; o toque confirma a etapa inteira", () => {
  assert.match(PAGINA, /const tirarSugestao = \(c: CampoSugerido\) => \{[^}]*setLidosDasFotos\(\(l\) => confirmarCampo\(l, c\)\)/);
  assert.match(PAGINA, /const confirmarLidosDaEtapa = \(e: EtapaDosLidos\) => setLidosDasFotos\(\(l\) => confirmarEtapa\(l, e\)\)/);
  assert.match(PAGINA, /<EtapaTipo[^>]*lido=\{lidosDaEtapa\(lidosDasFotos, "tipo"\)\.length > 0\}[^>]*onConfirmarLidos=\{\(\) => confirmarLidosDaEtapa\("tipo"\)\}/);
  // ORDEM-DUET-2075 §1 (A12c): de onde vem a confirmação dos Passos 4 e 7 — a página passa às etapas os campos lidos das
  // fotos E a função que confirma a etapa (não uma função vazia), num só sítio, e as etapas recebem esse objeto.
  assert.equal((PAGINA.match(/\blidos: \{/g) ?? []).length, 1, "um só objeto 'lidos' na página");
  assert.match(PAGINA, /const camposImovel = \{[\s\S]*?\n    lidos: \{ campos: lidosDasFotos, confirmar: confirmarLidosDaEtapa \},\n/);
  for (const parte of ["espaco", "comodidades", "regras", "descricao"]) assert.match(PAGINA, new RegExp(`<EtapaEncontramos parte="${parte}" \\{\\.\\.\\.camposImovel\\}`), parte);
  assert.doesNotMatch(PAGINA, /<EtapaEncontramos\b[^\n]*\blidos=/, "nenhuma etapa recebe outro 'lidos' por cima do da página");
  assert.match(ENCONTRAMOS, /<ConfirmarLidos campos=\{lidosDaEtapa\(p\.lidos\.campos, "detalhes"\)\} onConfirmar=\{\(\) => p\.lidos\.confirmar\("detalhes"\)\} \/>/);
  assert.match(ENCONTRAMOS, /<ConfirmarLidos campos=\{lidosDaEtapa\(p\.lidos\.campos, "descricao"\)\} onConfirmar=\{\(\) => p\.lidos\.confirmar\("descricao"\)\} \/>/);
  for (const c of ["quartos", "banheiros", "capacidade"]) assert.match(ENCONTRAMOS, new RegExp(`lido=\\{p\\.lidos\\.campos\\.includes\\("${c}"\\)\\}`));
  for (const c of ["titulo", "descricao"]) assert.match(ENCONTRAMOS, new RegExp(`lido=\\{p\\.lidos\\.campos\\.includes\\("${c}"\\)\\} textoLido=\\{MARCA_SUGESTAO_LIDA\\}`));
});

test("E1355 P3 — o rascunho guarda e devolve a lista; 'Começar outro' zera; a prontidão do editor lê a mesma lista", () => {
  const draft = PAGINA.slice(PAGINA.indexOf("const draftJson = JSON.stringify({"), PAGINA.indexOf("});", PAGINA.indexOf("const draftJson = JSON.stringify({")));
  assert.match(draft, /\blidosDasFotos\b/);
  assert.match(PAGINA, /setLidosDasFotos\(lerLidosDasFotos\(d\.lidosDasFotos\)\)/);
  assert.match(PAGINA, /setLidosDasFotos\(\[\]\)/);
  const fatos = PAGINA.slice(PAGINA.indexOf("fatosDoRascunho("), PAGINA.indexOf("enderecoOk: false", PAGINA.indexOf("fatosDoRascunho(")));
  assert.match(fatos, /\blidosDasFotos\b/);
});

test("E1355 P4 — a publicação leva a lista ao servidor, e o servidor recusa nos dois caminhos (novo e rascunho)", () => {
  const payload = PAGINA.slice(PAGINA.indexOf("aceiteIa: asDraft") - 400, PAGINA.indexOf("aceiteIa: asDraft"));
  assert.match(payload, /\blidosDasFotos,/);
  const criar = corpo(ACOES, "export async function createProperty(");
  assert.match(criar, /const semLidos = recusaDosLidos\(\{ jaPublicado: false, pedido: input\.lidosDasFotos, rascunho: null \}\);\s*if \(semLidos\) return \{ ok: false, error: `\$\{semLidos\} Você pode salvar como rascunho\.` \};/);
  const atualizar = corpo(ACOES, "export async function updateProperty(");
  assert.match(atualizar, /const semLidos = recusaDosLidos\(\{ jaPublicado: jaFoiPublicado\(antes\), pedido: input\.lidosDasFotos, rascunho \}\);\s*if \(semLidos\) return \{ ok: false, id, error: `\$\{semLidos\} Suas alterações foram salvas\.` \};/);
  assert.ok(atualizar.indexOf("recusaDosLidos(") < atualizar.indexOf("faltaParaPublicar("), "a recusa vem antes de publicar");
});

/*
  ORDEM-DUET-2068 §1 — fugitivos A12/A12c da mordida da Pista 3: o botão "Confirmar estes dados" podia ficar ligado a
  nada (no Passo 1 ou no próprio componente) sem nenhum teste notar — R1–R4 só leem o HTML, que não leva o onClick.
   • R5: comportamento. Monta a árvore de elementos do React dos componentes REAIS (ConfirmarLidos e EtapaTipo, com os
     hooks servidos por um despachante mínimo), acha o <button> "Confirmar estes dados" e chama o onClick dele — o clique
     real. O espião tem de receber exatamente uma confirmação.
   • P5: trava no código da ligação: o botão liga-se ao onConfirmar sem embrulho; o Passo 1 liga o onConfirmar ao
     onConfirmarLidos; e em todo o src/ só há os três usos do toque, cada um com a sua etapa.
*/
import { readdirSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as React from "react";

type No = { type: unknown; props: Record<string, unknown> } | null | undefined | string | number | boolean | No[];
const INTERNOS = (React as unknown as Record<string, { H: unknown }>).__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
/** Despachante mínimo: o estado inicial, sem efeitos — basta para montar a árvore de elementos uma vez. */
const DESPACHANTE = {
  useState: (i: unknown) => [typeof i === "function" ? (i as () => unknown)() : i, () => {}],
  useMemo: (f: () => unknown) => f(),
  useCallback: (f: unknown) => f,
  useRef: (v: unknown) => ({ current: v }),
  useEffect: () => {},
  useLayoutEffect: () => {},
  useId: () => "id",
  useContext: (c: { _currentValue?: unknown }) => c._currentValue,
};
/** Expande os componentes de função até aos elementos nativos e devolve-os todos. */
function nativos(no: No, acc: { type: string; props: Record<string, unknown> }[] = []): { type: string; props: Record<string, unknown> }[] {
  if (Array.isArray(no)) {
    for (const n of no) nativos(n, acc);
    return acc;
  }
  if (!no || typeof no !== "object") return acc;
  if (typeof no.type === "function") {
    const antes = INTERNOS.H;
    INTERNOS.H = DESPACHANTE;
    try {
      return nativos((no.type as (p: unknown) => No)(no.props), acc);
    } finally {
      INTERNOS.H = antes;
    }
  }
  if (typeof no.type === "string") acc.push(no as { type: string; props: Record<string, unknown> });
  return nativos(no.props?.children as No, acc);
}
/** Clica no "Confirmar estes dados" da árvore; devolve quantos botões havia. */
function clicarConfirmar(arvore: No): number {
  const botoes = nativos(arvore).filter((e) => e.type === "button" && e.props["data-testid"] === "confirmar-lidos-botao");
  for (const b of botoes) {
    assert.equal(typeof b.props.onClick, "function", "o botão tem de estar ligado a uma função");
    (b.props.onClick as (ev: unknown) => void)({ preventDefault() {}, stopPropagation() {} });
  }
  return botoes.length;
}

test("E1355 R5 — o clique real em 'Confirmar estes dados' chega a quem confirma (componente e Passo 1)", () => {
  let n = 0;
  assert.equal(clicarConfirmar(h(ConfirmarLidos, { campos: ["quartos", "banheiros"], onConfirmar: () => n++ })), 1);
  assert.equal(n, 1, "ConfirmarLidos: um clique, uma confirmação");

  let tipo = 0;
  assert.equal(clicarConfirmar(h(EtapaTipo, { tipo: "casa", onTipo: () => {}, sugerido: true, lido: true, onConfirmarLidos: () => tipo++ })), 1);
  assert.equal(tipo, 1, "Passo 1: o clique confirma o tipo lido");

  let semLido = 0;
  assert.equal(clicarConfirmar(h(EtapaTipo, { tipo: "casa", onTipo: () => {}, sugerido: true, lido: false, onConfirmarLidos: () => semLido++ })), 0);
  assert.equal(semLido, 0, "sem leitura por confirmar, não há botão nem confirmação");
});

test("E1355 P5 — a ligação do botão: sem embrulho no componente, o Passo 1 passa adiante, e só os três usos com a sua etapa", () => {
  const COMPONENTE = ler("../../../../../components/anuncio/confirmar-lidos.tsx");
  const TIPO = ler("./etapa-tipo.tsx");
  const botao = COMPONENTE.slice(COMPONENTE.indexOf("<button"), COMPONENTE.indexOf("</button>"));
  assert.match(botao, /\sonClick=\{onConfirmar\}\s/);
  assert.equal((COMPONENTE.match(/onClick=/g) ?? []).length, 1, "um só onClick no componente");
  assert.match(TIPO, /<ConfirmarLidos campos=\{\["tipo"\]\} onConfirmar=\{\(\) => onConfirmarLidos\?\.\(\)\} \/>/);

  // Todos os usos do toque no src/: os três conhecidos, cada um ligado à confirmação da sua etapa.
  const raiz = new URL("../../../../../", import.meta.url);
  const usos: string[] = [];
  const andar = (dir: string) => {
    for (const nome of readdirSync(dir)) {
      const c = `${dir}/${nome}`;
      if (statSync(c).isDirectory()) andar(c);
      else if (/\.tsx$/.test(nome) && !/\.test\.tsx?$/.test(nome)) {
        const f = fonteSemComentarios(readFileSync(c, "utf8"));
        for (const m of f.matchAll(/<ConfirmarLidos\b[\s\S]*?\/>/g)) usos.push(m[0]);
      }
    }
  };
  andar(fileURLToPath(raiz).replace(/\/$/, ""));
  assert.deepEqual(usos.sort(), [
    '<ConfirmarLidos campos={["tipo"]} onConfirmar={() => onConfirmarLidos?.()} />',
    '<ConfirmarLidos campos={lidosDaEtapa(p.lidos.campos, "descricao")} onConfirmar={() => p.lidos.confirmar("descricao")} />',
    '<ConfirmarLidos campos={lidosDaEtapa(p.lidos.campos, "detalhes")} onConfirmar={() => p.lidos.confirmar("detalhes")} />',
  ].sort());
});
