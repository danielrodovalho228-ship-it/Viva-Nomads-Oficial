/*
  §29, computador (fatia d1) — a lista REAL (lista-conversas-v29.tsx) na coluna da esquerda do mockup
  mensagens-sequencia-completa-desktop-17-12.html, e a do celular intacta.
  Roda: node --test --experimental-strip-types src/components/mensagens/lista-conversas-v29.render.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";

register("./cartoes-harness/loader.mjs", import.meta.url);

const { createElement } = await import("react");
const { renderToStaticMarkup } = await import("react-dom/server");
const { ListaConversasV29, ListaVaziaV29 } = await import("./lista-conversas-v29.tsx");
const { ENSAIO_LISTA_PROPRIETARIO } = await import("../../lib/mensagens/lista-v29-ensaio.ts");
const { EST_LISTA, EST_LISTA_COMPUTADOR } = await import("../../lib/mensagens/lista-v29-estilo.ts");
const { TEXTOS_LISTA_V29 } = await import("../../lib/mensagens/lista-v29.ts");

const nada = () => {};
const lista = (p: Record<string, unknown>) =>
  renderToStaticMarkup(
    createElement(ListaConversasV29, { itens: ENSAIO_LISTA_PROPRIETARIO, filtro: "todas", aoFiltrar: nada, aoAbrir: nada, nota: TEXTOS_LISTA_V29.notaProprietario, ...p } as never),
  );
const conversas = (html: string) => html.match(/<button[^>]*data-testid="mensagens-v29-conversa"[^>]*>/g) ?? [];
const classe = (tag: string) => / class="([^"]*)"/.exec(tag)?.[1] ?? "";

test("LD-2: no computador, a conversa aberta fica marcada (aria-current e o desenho .conv.sel) e só ela", () => {
  const html = lista({ computador: true, aberta: ENSAIO_LISTA_PROPRIETARIO[0].id });
  const [primeira = "", ...resto] = conversas(html);
  assert.match(primeira, /aria-current="true"/);
  assert.equal(classe(primeira), `${EST_LISTA_COMPUTADOR.conversa} ${EST_LISTA_COMPUTADOR.conversaAberta}`);
  assert.equal(resto.length, 2);
  for (const r of resto) {
    assert.doesNotMatch(r, /aria-current/);
    assert.equal(classe(r), EST_LISTA_COMPUTADOR.conversa);
  }
});

test("LD-3: no computador, a coluna é a .side do mockup (360, branca) e não tem a nota do fim (o mockup do computador não a desenha)", () => {
  const html = lista({ computador: true, aberta: null });
  assert.match(html, new RegExp(`data-testid="mensagens-v29-lista"`));
  assert.ok(html.includes(`class="${EST_LISTA_COMPUTADOR.moldura}"`));
  assert.doesNotMatch(html, /mensagens-v29-nota/);
  assert.ok(!html.includes(TEXTOS_LISTA_V29.notaProprietario));
  assert.match(EST_LISTA_COMPUTADOR.moldura, /w-\[360px\]/);
  assert.match(EST_LISTA_COMPUTADOR.moldura, /bg-white/);
});

test("LD-4: no celular nada muda: a moldura e as linhas do celular, a nota do fim e nenhuma conversa marcada", () => {
  const html = lista({});
  assert.ok(html.includes(`class="${EST_LISTA.moldura}"`));
  assert.match(html, /data-testid="mensagens-v29-nota"/);
  assert.doesNotMatch(html, /aria-current/);
  for (const c of conversas(html)) assert.equal(classe(c), EST_LISTA.conversa);
});

test("LD-5: sem conversas, no computador, o vazio vive na mesma coluna da esquerda, com os textos do celular", () => {
  const html = renderToStaticMarkup(createElement(ListaVaziaV29, { computador: true } as never));
  assert.ok(html.includes(`class="${EST_LISTA_COMPUTADOR.moldura}"`));
  for (const t of [TEXTOS_LISTA_V29.vazioTitulo, TEXTOS_LISTA_V29.vazioTexto, TEXTOS_LISTA_V29.vazioBotao]) assert.ok(html.includes(t), t);
  const celular = renderToStaticMarkup(createElement(ListaVaziaV29));
  assert.ok(celular.includes(`class="${EST_LISTA.moldura}"`));
});

test("LD-6: as capturas da coluna do computador refazem-se no laboratório (so_capturas_mensagens_d1), na imagem oficial, e a t9733 cobre o protótipo", async () => {
  const { readFileSync } = await import("node:fs");
  const wf = readFileSync(".github/workflows/linhas-de-base.yml", "utf8");
  assert.match(wf, /so_capturas_mensagens_d1:/);
  assert.match(wf, /&& !inputs\.so_capturas_mensagens_d1 /, "a corrida normal salta quando só se pedem estas capturas");
  assert.match(wf, /if: \$\{\{ inputs\.so_capturas_mensagens_d1 \}\}/);
  assert.match(wf, /GERAR_CAPTURAS_MENSAGENS_D1: "1"/);
  assert.match(wf, /npx playwright test t9734-mensagens-d1-capturas /);
  assert.match(wf, /git ls-files -m -o --exclude-standard [^\n]*docs\/capturas\/mensagens-d1/);
  const cob = JSON.parse(readFileSync("tests/e2e/cobertura.json", "utf8"));
  const rota = Object.entries(cob).flatMap(([, v]) => Object.entries(v as Record<string, { specs?: string[] }>)).find(([k]) => k === "/laboratorio/prototipos/mensagens/[tela]");
  assert.ok(rota?.[1].specs?.includes("t9733-mensagens-d1-fidelidade"));
});

test("LD-7: os valores da coluna do computador são os do <style> do mockup do computador, regra a regra (as cores e tamanhos que a fidelidade de 0,5% não vê)", async () => {
  const { readFileSync } = await import("node:fs");
  const { ICONE_DA_CAPA } = await import("../../lib/mensagens/lista-v29-estilo.ts");
  const html = readFileSync("docs/mockups/mensagens-sequencia-completa-desktop-17-12.html", "utf8");
  const regra = (sel: string) => {
    const m = new RegExp(`(?:^|\\n|\\})${sel.replace(/[.*]/g, (c) => "\\" + c)}\\{([^}]*)\\}`).exec(html);
    assert.ok(m, `regra ${sel} no mockup`);
    return Object.fromEntries(m[1].split(";").filter(Boolean).map((d) => d.split(":").map((x) => x.trim()) as [string, string]));
  };
  const tem = (classes: string, ...esperadas: string[]) => {
    for (const c of esperadas) assert.ok(classes.split(" ").includes(c), `${c} em "${classes}"`);
  };
  const C = EST_LISTA_COMPUTADOR;
  const side = regra(".side");
  tem(C.moldura, `w-[${side.width}]`, "bg-white");
  const sel = regra(".conv.sel");
  const [espessura, , cor] = sel.border.split(" ");
  tem(C.conversaAberta, `bg-[${sel.background}]`, `border-[${espessura}]`, `border-[${cor}]`);
  const conv = regra(".conv");
  tem(C.conversa, `gap-[${conv.gap}]`, `rounded-[${conv["border-radius"]}]`, `p-[${conv.padding}]`, `mt-[${conv["margin-top"]}]`);
  const thumb = regra(".thumb");
  tem(C.capa, `h-[${thumb.height}]`, `w-[${thumb.width}]`, `rounded-[${thumb["border-radius"]}]`);
  const icone = /<span class="thumb"[^>]*><svg width="(\d+)" height="(\d+)"/.exec(html)!;
  assert.deepEqual([String(ICONE_DA_CAPA.computador), String(ICONE_DA_CAPA.computador)], [icone[1], icone[2]]);
  tem(C.nome, `text-[${regra(".conv .nm b")["font-size"]}]`);
  tem(C.hora, `text-[${regra(".conv .tm")["font-size"]}]`);
  tem(C.imovel, `text-[${regra(".conv .hs")["font-size"]}]`);
  tem(C.ultima, `text-[${regra(".conv .lm")["font-size"]}]`);
  tem(C.etiqueta, `text-[${regra(".tag")["font-size"]}]`);
  const chip = regra(".chips span");
  tem(C.filtro, `text-[${chip["font-size"]}]`, `px-[${chip.padding.split(" ")[1]}]`, `py-[${chip.padding.split(" ")[0]}]`);
});
