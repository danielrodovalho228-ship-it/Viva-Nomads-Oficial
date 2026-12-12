/*
  E1351 — "Bom saber", Nível e Padrão mínimo abertos na página do anúncio, como as outras secções (regra H15).
  A ronda das 18h viu as três "fechadas": o conteúdo ficava atrás de um botão que abria uma folha (BottomSheet), e no
  "Bom saber" cada linha cortava o resumo em 2 linhas. Prova de RENDERIZAÇÃO dos .tsx reais (só os ícones são dublês,
  e1351-render-harness/loader.mjs): todo o texto está no HTML sem nenhum toque.
   • A1: Bom saber — título e todo o detalhe de cada tema (E1454 fatia 1: sem as regras da casa, que vivem só em "Regras da estadia").
   • A2: Nível — os três níveis com o critério e as quatro frases de "Como funcionam os níveis".
   • A3: Padrão mínimo — a frase dos N itens e cada item com rótulo e critério.
   • A4: nenhuma das três fontes tem folha ou corte de texto (asserção alterada na E1454 fatia 2: o botão de abrir e
     fechar do mockup aprovado entra, e o texto continua todo no HTML, só escondido até ao toque).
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

// Asserção alterada (E1454 fatia 1, 12/12): o Bom saber já não traz as regras da casa (vivem só no bloco único
// "Regras da estadia"), nem o "Sem regras informadas ainda.", nem a ligação às regras; o 1º tema é "Caução e pagamento".
// Continua: cada tema aberto, com o título e todo o detalhe no HTML sem toque.
test("A1: Bom saber — cada tema aberto, com todo o detalhe (sem as regras da casa)", () => {
  for (const p of SAMPLE_PROPERTIES) {
    const html = renderToStaticMarkup(h(BomSaber, { property: p }));
    for (const l of linhasBomSaber(p)) {
      tem(html, l.titulo, `${p.id} ${l.chave}`);
      for (const t of l.detalhe) tem(html, t, `${p.id} ${l.chave}`);
    }
    assert.doesNotMatch(html, /Sem regras informadas ainda|regra-casa-|href="#regras-da-estadia"/, `${p.id}: regras fora do Bom saber`);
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
  // Asserção alterada (E1454 fatia 2, 12/12): o título do botão é o do mockup aprovado, "Os N itens do padrão mínimo"
  // (antes "O que é o padrão mínimo"); a explicação e os itens continuam todos no HTML.
  tem(html, `Os ${ITENS_CONFORTO.length} itens do padrão mínimo`, "padrão");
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
// Asserção alterada (E1454 fatia 2, 12/12): o mockup aprovado do E1454 põe o botão de abrir e fechar no "Bom saber" e no
// Nível (com o padrão mínimo), o que substitui a regra H15 nestes três blocos. Continua proibido: a folha, o corte de
// texto e a seta de "ir para outro sítio"; o abrir e fechar é só o AbreFecha (ali mesmo, com o texto todo no HTML, A1–A3).
const PROIBIDOS: [RegExp, string][] = [
  [/BottomSheet|bottom-sheet/, "folha"],
  [/line-clamp|\btruncate\b|text-ellipsis/, "corte de texto"],
  [/ChevronRight/, "seta de ir para outro sítio"],
  [/<details\b|<summary\b/, "sanfona nativa (o botão é o AbreFecha)"],
];

test("A4: nenhuma das três tem folha, corte ou seta de ir; o abrir e fechar é o AbreFecha", () => {
  for (const f of FONTES) {
    const src = fonteSemComentarios(readFileSync(f, "utf8"));
    for (const [re, nome] of PROIBIDOS) assert.doesNotMatch(src, re, `${f}: ${nome}`);
    assert.match(src, /<AbreFecha\b/, `${f}: o botão de abrir e fechar do mockup`);
  }
});
