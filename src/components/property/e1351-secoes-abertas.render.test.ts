/*
  E1351 — "Bom saber", Nível e Padrão mínimo abertos na página do anúncio, como as outras secções (regra H15).
  A ronda das 18h viu as três "fechadas": o conteúdo ficava atrás de um botão que abria uma folha (BottomSheet), e no
  "Bom saber" cada linha cortava o resumo em 2 linhas. Prova de RENDERIZAÇÃO dos .tsx reais (só os ícones são dublês,
  e1351-render-harness/loader.mjs): todo o texto está no HTML sem nenhum toque.
   • A1: Bom saber — título, resumo e todo o detalhe de cada linha; as regras da casa item a item; a ligação às regras.
   • A2: Nível — os três níveis com o critério e as quatro frases de "Como funcionam os níveis".
   • A3: Padrão mínimo — a frase dos N itens e cada item com rótulo e critério.
   • A4: nenhuma das três fontes tem folha, botão, estado, clique, corte de texto ou seta de "abrir".
  Roda: node --test src/components/property/e1351-secoes-abertas.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SAMPLE_PROPERTIES } from "../../lib/properties.ts";
import { linhasBomSaber } from "../../lib/anuncio/resumos-imovel.ts";
import { NIVEIS, ROTULO_NIVEL } from "../../config/niveis.ts";
import { CRITERIO_NIVEL } from "../../lib/niveis/exibicao.ts";
import { ITENS_CONFORTO } from "../../config/conforto-minimo.ts";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";
import type { NivelNaFicha } from "../../lib/data/exibicao-59.ts";

register("./e1351-render-harness/loader.mjs", import.meta.url);

const { BomSaber } = await import("./bom-saber.tsx");
const { NivelImovel } = await import("../niveis/nivel-imovel.tsx");
const { PadraoMinimoImovel } = await import("../conforto/padrao-minimo-imovel.tsx");

const esc = (s: string) => renderToStaticMarkup(h("span", null, s)).slice(6, -7);
const tem = (html: string, s: string, onde: string) => assert.ok(html.includes(esc(s)), `${onde}: falta no HTML sem toque — «${s}»`);

test("A1: Bom saber — cada linha aberta, com todo o detalhe e as regras item a item", () => {
  for (const p of SAMPLE_PROPERTIES) {
    const html = renderToStaticMarkup(h(BomSaber, { property: p }));
    for (const l of linhasBomSaber(p)) {
      tem(html, l.titulo, `${p.id} ${l.chave}`);
      // H16 (Superfície 4): sem a capacidade, um anúncio que só tinha ela cai no "Sem regras informadas ainda."
      if (l.itens && l.itens.length > 0 && l.itens.every((it) => it.chave === "pessoas")) {
        tem(html, "Sem regras informadas ainda.", `${p.id} ${l.chave}`);
        assert.doesNotMatch(html, /data-testid="regra-casa-pessoas"/, `${p.id}: sem a capacidade repetida`);
      } else if (l.itens && l.itens.length > 0) {
        assert.match(html, /data-testid="regras-casa-lista"/, `${p.id}: lista das regras da casa`);
        for (const it of l.itens) {
          // MUDANÇA DECLARADA (Superfície 4, H16 — decisão do Gerente de 07/12): a capacidade fica só na linha-síntese do
          // topo; o Bom saber não a repete. As outras regras continuam item a item.
          if (it.chave === "pessoas") {
            assert.doesNotMatch(html, /data-testid="regra-casa-pessoas"/, `${p.id}: sem a capacidade repetida`);
            continue;
          }
          assert.match(html, new RegExp(`data-testid="regra-casa-${it.chave}"`), `${p.id}: regra ${it.chave}`);
          tem(html, it.texto, `${p.id} regra ${it.chave}`);
        }
      } else {
        for (const t of l.detalhe) tem(html, t, `${p.id} ${l.chave}`);
      }
    }
    assert.match(html, /href="#regras-da-estadia"/, `${p.id}: ligação às regras da estadia`);
  }
});

const DADOS: NivelNaFicha = { nivel: "conforto", vistoriado: false, diferenciais: [], ruidoClasse: null, isolamento: false, extras: [] };

test("A2: Nível — os três níveis e as quatro frases, sem toque", () => {
  const html = renderToStaticMarkup(h(NivelImovel, { dados: DADOS }));
  assert.match(html, /data-testid="nivel-como-funciona"/);
  tem(html, "Como funcionam os níveis", "nível");
  for (const n of NIVEIS) {
    assert.match(html, new RegExp(`data-testid="nivel-como-funciona-${n}"`), `nível ${n}`);
    tem(html, ROTULO_NIVEL[n], `nível ${n}`);
    tem(html, CRITERIO_NIVEL[n], `nível ${n}`);
  }
  for (const f of [
    "O nível é o da área mais fraca do imóvel: sono, clima, banho, cozinha, sala, trabalho, internet, lavanderia e ruído.",
    "Áreas acima do nível aparecem como “Acima do nível”.",
    "O morador confere os itens na entrada. Item que não confere tira o nível até o proprietário corrigir.",
    "O nível não muda a ordem da busca.",
  ])
    tem(html, f, "nível");
  // Continua escondido quando não há nível público.
  assert.equal(renderToStaticMarkup(h(NivelImovel, { dados: { ...DADOS, nivel: "em_adequacao" as const } })), "");
  assert.equal(renderToStaticMarkup(h(NivelImovel, { dados: null })), "");
});

test("A3: Padrão mínimo — a frase dos N itens e cada item, sem toque", () => {
  const html = renderToStaticMarkup(h(PadraoMinimoImovel, { confirmado: true }));
  assert.match(html, /data-testid="padrao-minimo-o-que-e"/);
  tem(html, "O que é o padrão mínimo", "padrão");
  tem(html, `Os ${ITENS_CONFORTO.length} itens que todo imóvel da Viva tem.`, "padrão");
  tem(html, "O que não conferir vira pendência com prazo para o proprietário corrigir.", "padrão");
  for (const i of ITENS_CONFORTO) {
    assert.match(html, new RegExp(`data-testid="padrao-minimo-item-${i.chave}"`), `item ${i.chave}`);
    tem(html, i.rotulo, `item ${i.chave}`);
    tem(html, i.criterio, `item ${i.chave}`);
  }
  assert.equal(renderToStaticMarkup(h(PadraoMinimoImovel, { confirmado: false })), "");
});

const FONTES = ["src/components/property/bom-saber.tsx", "src/components/niveis/nivel-imovel.tsx", "src/components/conforto/padrao-minimo-imovel.tsx"];
const PROIBIDOS: [RegExp, string][] = [
  [/BottomSheet|bottom-sheet/, "folha"],
  [/<button\b/, "botão"],
  [/\buseState\b/, "estado de aberto/fechado"],
  [/\bonClick\b/, "clique"],
  [/line-clamp|\btruncate\b|text-ellipsis/, "corte de texto"],
  [/ChevronRight|ChevronDown/, "seta de abrir"],
  [/<details\b|<summary\b/, "sanfona"],
];

test("A4: nenhuma das três tem folha, botão, estado, clique, corte ou seta", () => {
  for (const f of FONTES) {
    const src = fonteSemComentarios(readFileSync(f, "utf8"));
    for (const [re, nome] of PROIBIDOS) assert.doesNotMatch(src, re, `${f}: ${nome}`);
  }
});
