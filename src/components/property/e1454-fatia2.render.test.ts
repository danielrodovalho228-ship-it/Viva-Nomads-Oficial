/*
  E1454 fatia 2 (12/12) — botões de abrir e fechar nos blocos longos da página do anúncio, como no mockup aprovado
  (quadros "A página, parte 1 e 2" e "O que abre"). Prova de RENDERIZAÇÃO dos .tsx reais (harness da fatia 1):
   • G1 o botão é um só (AbreFecha): <button aria-expanded="false" aria-controls> com o título e a frase-resumo, o
     painel com `hidden` (o texto continua no HTML, só não aparece) e a seta que vira;
   • G2 Bom saber: cada tema fechado, com a frase-resumo; o detalhe todo no painel; o Segurança com a frase do mockup,
     sem repetir o declarado (câmeras, acesso), que mora só no bloco Privacidade (E532);
   • G3 Nível: "Como funcionam os níveis" fechado; Padrão mínimo: "Os N itens do padrão mínimo" fechado;
   • G4 Tem: as 6 principais à vista e "Ver tudo o que tem" abre a lista completa ali mesmo (acabou a folha);
   • G5 Avaliações (reais e de exemplo): as duas mais recentes à vista e "Ver todas as avaliações" com as outras;
   • G6 Perto: seis linhas à vista e "Ver tudo o que tem por perto" com o resto;
   • G7 Calendário: dois meses à vista e "Ver mais meses" para a época toda (fonte do componente).
  Roda: node --test src/components/property/e1454-fatia2.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h, type JSX } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { SAMPLE_PROPERTIES } from "../../lib/properties.ts";
import { linhasBomSaber } from "../../lib/anuncio/resumos-imovel.ts";
import { ITENS_CONFORTO } from "../../config/conforto-minimo.ts";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";
import type { Property, Review } from "../../lib/types.ts";
import type { NivelNaFicha } from "../../lib/data/exibicao-59.ts";

register("./e1454-render-harness/loader.mjs", import.meta.url);

const { AbreFecha } = await import("../ui/abre-fecha.tsx");
const { BomSaber } = await import("./bom-saber.tsx");
const { NivelImovel } = await import("../niveis/nivel-imovel.tsx");
const { PadraoMinimoImovel } = await import("../conforto/padrao-minimo-imovel.tsx");
const { AmenitiesGrid } = await import("./amenities-grid.tsx");
const { Reviews } = await import("./reviews.tsx");
const { AvaliacoesExemplo } = await import("./avaliacoes-exemplo.tsx");
const { PertoCategorias } = await import("./perto-categorias.tsx");

type C = (p: Record<string, unknown>) => JSX.Element | null;
const r = (C: unknown, p: Record<string, unknown>) => renderToStaticMarkup(h(C as C, p));
const esc = (s: string) => renderToStaticMarkup(h("span", null, s)).slice(6, -7);
const ube003 = SAMPLE_PROPERTIES.find((p) => p.id === "ube-003")!;
const com = (o: Partial<Property>): Property => ({ ...ube003, ...o }) as Property;

/** O botão fechado com o título (e a frase-resumo), e o painel escondido que ele controla. */
function fechado(html: string, titulo: string, onde: string) {
  const re = new RegExp(`<button[^>]*aria-expanded="false"[^>]*aria-controls="([^"]+)"[^>]*>([\\s\\S]*?)</button>`, "g");
  const botoes = [...html.matchAll(re)].filter((m) => m[2].includes(esc(titulo)));
  assert.equal(botoes.length, 1, `${onde}: falta o botão fechado «${titulo}»`);
  const id = botoes[0][1];
  const painel = html.match(new RegExp(`<div[^>]*id="${id.replace(/[:«»]/g, "\\$&")}"[^>]*>`));
  assert.ok(painel, `${onde}: falta o painel ${id}`);
  assert.match(painel![0], /\bhidden=""/, `${onde}: o painel de «${titulo}» devia começar fechado`);
  const inicio = html.indexOf(painel![0]);
  return { botao: botoes[0][2], painel: html.slice(inicio) };
}

test("G1: AbreFecha — botão fechado com título, resumo e seta; painel escondido com o conteúdo", () => {
  const html = r(AbreFecha, { titulo: "Ver mais meses", resumo: "O calendário abre a época toda.", children: h("p", null, "MESES") });
  const { botao, painel } = fechado(html, "Ver mais meses", "AbreFecha");
  assert.match(botao, /O calendário abre a época toda\./);
  assert.match(botao, /data-icone="ChevronDown"/);
  assert.match(painel, /MESES/);
  assert.match(html, /type="button"/);
  // Aberto de início (quando pedido), sem `hidden`.
  const aberto = r(AbreFecha, { titulo: "X", inicialAberto: true, children: "Y" });
  assert.match(aberto, /aria-expanded="true"/);
  assert.doesNotMatch(aberto, /\bhidden=""/);
});

test("G2: Bom saber — cada tema fechado com a frase-resumo; o detalhe todo no painel", () => {
  for (const p of SAMPLE_PROPERTIES) {
    const html = r(BomSaber, { property: p });
    for (const l of linhasBomSaber(p)) {
      const { botao, painel } = fechado(html, l.titulo, `${p.id} ${l.chave}`);
      assert.ok(botao.includes(esc(l.resumo)), `${p.id} ${l.chave}: falta o resumo no botão`);
      for (const t of l.detalhe) assert.ok(painel.includes(esc(t)), `${p.id} ${l.chave}: falta no painel «${t}»`);
    }
  }
});

test("G2: o resumo do Cancelamento é o do mockup", () => {
  const c = linhasBomSaber(ube003).find((l) => l.chave === "cancelamento")!;
  assert.equal(c.resumo, "Nada é cobrado antes da assinatura");
});

test("G2b: o botão do Segurança diz a frase do mockup e nunca repete o declarado (E532: mora no bloco Privacidade)", async () => {
  const { linhasPrivacidadePublica } = await import("../../lib/anuncio/privacidade.ts");
  for (const p of SAMPLE_PROPERTIES) {
    const html = r(BomSaber, { property: p });
    const { botao } = fechado(html, "Segurança", `${p.id} segurança`);
    assert.match(botao, /Conversa registrada, pelo chat da Viva/, p.id);
    for (const l of linhasPrivacidadePublica(p.privacidade, p.chegadaEPedido?.tipoEntrada))
      assert.ok(!botao.includes(esc(l)), `${p.id}: o botão do Segurança repete «${l}»`);
  }
});

const NIVEL: NivelNaFicha = { nivel: "conforto", vistoriado: false, diferenciais: [], ruidoClasse: null, isolamento: false, extras: [] };

test("G3: Nível e Padrão mínimo — fechados, com a frase-resumo do mockup", () => {
  const n = fechado(r(NivelImovel, { dados: NIVEL }), "Como funcionam os níveis", "nível");
  assert.match(n.botao, /Essencial, Conforto e Premium em três frases/);
  assert.match(n.painel, /O nível não muda a ordem da busca\./);
  const pm = fechado(r(PadraoMinimoImovel, { confirmado: true }), `Os ${ITENS_CONFORTO.length} itens do padrão mínimo`, "padrão");
  for (const i of ITENS_CONFORTO) assert.ok(pm.painel.includes(esc(i.rotulo)), `padrão: falta ${i.rotulo}`);
});

const MUITAS = ["Wi-Fi", "Mesa de trabalho", "Cozinha equipada", "Geladeira", "Micro-ondas", "Ar-condicionado", "Máquina de lavar", "Smart TV", "Vaga de garagem"];

test("G4: Tem — as 6 principais à vista e 'Ver tudo o que tem' abre a lista completa ali mesmo, sem folha", () => {
  for (const naoTem of [false, true]) {
    const p = com({ amenities: MUITAS, ...(naoTem ? {} : { amenitiesAusentes: undefined }) });
    const html = r(AmenitiesGrid, { property: p });
    const principais = html.match(/data-testid="comodidades-principais"[\s\S]*?(?=data-testid="comodidades-ver-todas"|data-testid="comodidades-nao-tem")/)?.[0] ?? "";
    assert.equal((principais.match(/data-testid="comodidade-item"/g) ?? []).length, 6, `naoTem=${naoTem}: 6 à vista`);
    const { botao, painel } = fechado(html, "Ver tudo o que tem", `tem naoTem=${naoTem}`);
    assert.match(botao, /A lista completa abre aqui\./);
    assert.match(html, /data-testid="comodidades-ver-todas"/);
    assert.match(painel, /data-testid="comodidades-lista-completa"/);
    for (const a of MUITAS) assert.ok(painel.includes(esc(a)), `naoTem=${naoTem}: falta ${a} na lista completa`);
  }
  // Com 6 ou menos, tudo à vista e nenhum botão.
  const pouco = r(AmenitiesGrid, { property: com({ amenities: MUITAS.slice(0, 5) }) });
  assert.doesNotMatch(pouco, /aria-expanded/);
  const src = fonteSemComentarios(readFileSync(new URL("./amenities-grid.tsx", import.meta.url), "utf8"));
  assert.doesNotMatch(src, /BottomSheet/, "a lista completa já não abre numa folha");
});

const rev = (author: string, date: string): Review => ({ id: author, author, rating: 5, comment: `Comentário de ${author}.`, date }) as Review;

test("G5: Avaliações reais — as duas mais recentes à vista, as outras atrás de 'Ver todas as avaliações'", () => {
  const p = com({ reviews: [rev("Jorge", "2025-10-01"), rev("Ana", "2024-05-01"), rev("Renata", "2026-03-01")], rating: 4.5 });
  const html = r(Reviews, { property: p });
  const { painel } = fechado(html, "Ver todas as avaliações", "reais");
  const antes = html.slice(0, html.indexOf("Ver todas as avaliações"));
  assert.ok(antes.includes("Renata") && antes.includes("Jorge"), "as duas mais recentes à vista");
  assert.ok(!antes.includes("Ana") && painel.includes("Ana"), "a mais antiga atrás do botão");
  assert.ok(antes.indexOf("Renata") < antes.indexOf("Jorge"), "a mais recente primeiro");
  // Com duas ou menos, nenhum botão.
  assert.doesNotMatch(r(Reviews, { property: com({ reviews: [rev("A", "2026-01-01"), rev("B", "2025-01-01")] }) }), /aria-expanded/);
});

test("G5: Avaliações de exemplo — o mesmo, com o aviso de exemplo intacto", () => {
  const av = [
    { autor: "Jorge A.", mes: "2025-10", nota: 5, texto: "Casa espaçosa.", estadia: "6 meses" },
    { autor: "Ana P.", mes: "2024-02", nota: 4, texto: "Boa.", estadia: "2 meses" },
    { autor: "Renata G.", mes: "2026-03", nota: 5, texto: "Pronta no primeiro dia.", estadia: "5 meses" },
  ];
  const html = r(AvaliacoesExemplo, { avaliacoes: av });
  const { painel } = fechado(html, "Ver todas as avaliações", "exemplo");
  const antes = html.slice(0, html.indexOf("Ver todas as avaliações"));
  assert.ok(antes.includes("Renata G.") && antes.includes("Jorge A.") && !antes.includes("Ana P."));
  assert.ok(painel.includes("Ana P."));
  assert.match(html, /data-testid="avaliacoes-exemplo"/);
});

const item = (categoria: string, nome: string, m: number) => ({ categoria, tipo: null, nome, texto: `a ${m} m`, distanciaM: m });

test("G6: Perto — seis linhas à vista e 'Ver tudo o que tem por perto' com o resto", () => {
  const itens = [
    item("saude", "Hospital", 900), item("saude", "Farmácia", 400), item("educacao", "Escola", 1100),
    item("trabalho", "Coworking", 2100), item("mercado", "Supermercado", 350), item("mercado", "Padaria", 200),
    item("transporte", "Ponto de ônibus", 250), item("transporte", "Metrô", 1500),
  ];
  const html = r(PertoCategorias, { itens });
  const { botao, painel } = fechado(html, "Ver tudo o que tem por perto", "perto");
  const antes = html.slice(0, html.indexOf("Ver tudo o que tem por perto"));
  assert.equal((antes.match(/data-testid="proximidade-texto"/g) ?? []).length, 6, "seis linhas à vista");
  assert.equal((painel.match(/data-testid="proximidade-texto"/g) ?? []).length, 2, "o resto atrás do botão");
  assert.match(botao, /Abre /);
  // Com seis ou menos, nenhum botão.
  assert.doesNotMatch(r(PertoCategorias, { itens: itens.slice(0, 6) }), /aria-expanded/);
});

test("G7: Calendário — dois meses à vista e 'Ver mais meses' com a época toda", () => {
  const src = fonteSemComentarios(readFileSync(new URL("./availability-calendar.tsx", import.meta.url), "utf8"));
  assert.match(src, /mesesDaEpoca\(/, "os meses vêm da época toda");
  assert.match(src, /MESES_A_VISTA/, "dois à vista");
  assert.match(src, /<AbreFecha[\s\S]*?titulo="Ver mais meses"[\s\S]*?resumo="O calendário abre a época toda\. Dois meses ficam à vista\."/);
  assert.doesNotMatch(src, /mesesCalendario\(anchorStr, 3\)/, "acabaram os três meses fixos");
  // À vista, só os dois primeiros; o resto da época, dentro do botão (o toque prova-se na t2401).
  assert.match(src, /\{meses\.slice\(0, MESES_A_VISTA\)\.map\(desenharMes\)\}/);
  assert.match(src, /titulo="Ver mais meses"[\s\S]{0,200}\{meses\.slice\(MESES_A_VISTA\)\.map\(desenharMes\)\}[\s\S]{0,40}<\/AbreFecha>/);
  assert.doesNotMatch(src, /\{meses\.map\(/, "nenhum mês fora da regra dos dois à vista");
});
