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
