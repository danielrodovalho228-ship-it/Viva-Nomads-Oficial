/*
  E1328 (Cadastro v2, etapa D, Passo 1) — prova de RENDERIZAÇÃO da TipoVista, a peça que o protótipo e o assistente real
  partilham (os .tsx reais; só as bordas são dublês, render-harness/loader.mjs).
  Prende o que sai na tela: os nove tipos em linhas grandes, cada uma com a foto do acervo e o nome, na ordem e com os
  rótulos aprovados; nada escolhido de início (W-3); o escolhido com o contorno e o visto; o erro junto da lista (borda e
  aria-describedby); a linha da identidade opcional no fim do bloco. E o clique: cada linha chama aoEscolher com o seu tipo.
  Roda: node --test src/components/cadastro-v2/e1328-passo1.render.test.ts
*/
import assert from "node:assert/strict";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

register("./render-harness/loader.mjs", import.meta.url);

const { TipoVista } = await import("./etapa-tipo.tsx");
const { TIPOS_ASSISTENTE } = await import("../../lib/anuncio/assistente-telas.ts");
const { TIPOS_ENSAIO } = await import("../../lib/prototipos/cadastro/fixtures.ts");
const { ERRO_DA_ETAPA, TEXTO_IDENTIDADE } = await import("../../lib/prototipos/cadastro/textos.ts");

const nada = () => {};
const base = { tipos: TIPOS_ASSISTENTE, escolhido: null, aoEscolher: nada, erro: null, identidade: "Identidade não enviada" } as const;
const marcado = (html: string, valor: string) => new RegExp(`data-testid="v2-tipo-${valor}"><input type="radio" class="sr-only" name="tipo" checked="" value="${valor}"`).test(html);
/** O HTML da vista, sem os <link rel="preload"> que o React põe à frente das imagens no render do servidor. */
const render = (props: Record<string, unknown>) => renderToStaticMarkup(h(TipoVista, props as never)).replace(/^(<link rel="preload"[^>]*\/>)+/, "");

/** Percorre a árvore devolvida pelo componente (sem renderizar), para achar os handlers. */
function achar(no: ReactNode, pred: (e: ReactElement<Record<string, unknown>>) => boolean): ReactElement<Record<string, unknown>>[] {
  if (!no || typeof no !== "object") return [];
  if (Array.isArray(no)) return no.flatMap((x) => achar(x, pred));
  const e = no as ReactElement<Record<string, unknown>>;
  return [...(pred(e) ? [e] : []), ...achar(e.props?.children as ReactNode, pred)];
}

test("os tipos aprovados, na ordem do desenho, são uma fonte só: o assistente real e o protótipo leem a mesma lista", () => {
  assert.deepEqual(
    TIPOS_ASSISTENTE.map((t) => t.rotulo),
    ["Apartamento", "Casa", "Studio / kitnet", "Casa de condomínio", "Cobertura", "Loft", "Flat / apart-hotel", "Quarto privativo", "Chácara/Sítio"],
  );
  assert.equal(TIPOS_ENSAIO, TIPOS_ASSISTENTE, "o protótipo desenha a lista do real");
  for (const t of TIPOS_ASSISTENTE) assert.match(t.foto, /^\/images\/imoveis\/[a-z-]+\.webp$/, `foto do tipo ${t.valor}`);
});

test("vazio (W-3): os nove tipos em linhas, nenhum escolhido; a linha da identidade no fim do bloco", () => {
  const html = render(base);
  assert.match(html, /^<div><fieldset><legend class="sr-only">Tipo do imóvel<\/legend><ul class="grid gap-2">/);
  for (const t of TIPOS_ASSISTENTE) {
    assert.match(html, new RegExp(`data-testid="v2-tipo-${t.valor}"><input type="radio" class="sr-only" name="tipo" value="${t.valor}"/><img src="${t.foto}" alt="" class="h-16 w-24 shrink-0 rounded-lg object-cover"/><span class="flex-1 text-base font-semibold text-ink">${t.rotulo}</span></label>`));
    assert.ok(!marcado(html, t.valor), `${t.valor} não nasce escolhido`);
  }
  assert.equal(html.match(/<svg/g), null, "sem o visto");
  assert.match(html, /<\/fieldset><p class="mt-6 text-sm text-muted" data-testid="v2-identidade-passo1">Verificar a sua identidade é opcional e não impede a publicação\. <span class="font-semibold text-ink">Identidade não enviada\.<\/span><\/p><\/div>$/);
  assert.ok(html.includes(TEXTO_IDENTIDADE));
});

test("escolhido: marcado, com o contorno e o visto; os outros com a borda neutra", () => {
  const html = render({ ...base, escolhido: "casa" });
  assert.ok(marcado(html, "casa"));
  assert.match(html, /border-forest outline outline-forest" data-testid="v2-tipo-casa"/);
  assert.match(html, /border-line hover:border-ink" data-testid="v2-tipo-apartamento"/);
  assert.equal(html.match(/<svg/g)?.length, 1, "um visto só");
  for (const t of TIPOS_ASSISTENTE.filter((t) => t.valor !== "casa")) assert.ok(!marcado(html, t.valor));
});

test("erro: a frase aprovada junto da lista, ligada pelo aria-describedby; as linhas com a borda do erro", () => {
  const html = render({ ...base, erro: ERRO_DA_ETAPA[1].mensagem });
  assert.equal(ERRO_DA_ETAPA[1].mensagem, "Escolha um tipo para continuar.");
  assert.match(html, /^<div><fieldset aria-describedby="tipo-erro">/);
  assert.match(html, /border-red-200" data-testid="v2-tipo-apartamento"/);
  assert.match(html, /<\/fieldset><p id="tipo-erro"[^>]*>(<svg[^]*?<\/svg>)?Escolha um tipo para continuar\.<\/p><p class="mt-6 text-sm text-muted" data-testid="v2-identidade-passo1">/);
});

test("o clique: cada linha chama aoEscolher com o seu tipo", () => {
  const escolhidos: string[] = [];
  const arvore = TipoVista({ ...base, aoEscolher: (v: string) => escolhidos.push(v) });
  const radios = achar(arvore, (e) => e.type === "input" && e.props.type === "radio");
  assert.equal(radios.length, TIPOS_ASSISTENTE.length);
  for (const r of radios) (r.props.onChange as () => void)();
  assert.deepEqual(escolhidos, TIPOS_ASSISTENTE.map((t) => t.valor));
});

test("fugitivo P1g da Pista 3 (#4431): com aviso, o texto aparece no ecrã antes das opções (vista e real)", async () => {
  const html = render({ ...base, aviso: h("p", { "data-testid": "aviso-teste" }, "Sugerido pelas fotos · confira.") });
  const aviso = html.indexOf("Sugerido pelas fotos · confira.");
  assert.ok(aviso >= 0, "o aviso aparece");
  assert.ok(aviso < html.indexOf('data-testid="v2-tipo-'), "antes da primeira opção");
  assert.equal(render(base).includes("Sugerido pelas fotos"), false, "sem aviso, nada");
  // O real: sugerido=true põe o aviso, antes das opções; sugerido=false não.
  const { EtapaTipo } = await import("../../app/(dashboard)/dashboard/imoveis/novo/etapa-tipo.tsx");
  const real = (sugerido: boolean) => renderToStaticMarkup(h(EtapaTipo, { tipo: "", onTipo: nada, sugerido, erro: null }));
  const comAviso = real(true);
  assert.ok(comAviso.indexOf('data-testid="tipo-sugerido"') >= 0 && comAviso.indexOf('data-testid="tipo-sugerido"') < comAviso.indexOf('data-testid="v2-tipo-'));
  assert.match(comAviso, /data-testid="tipo-sugerido">.*Sugerido pelas fotos · confira\.<\/p>/);
  assert.equal(real(false).includes("tipo-sugerido"), false);
});
