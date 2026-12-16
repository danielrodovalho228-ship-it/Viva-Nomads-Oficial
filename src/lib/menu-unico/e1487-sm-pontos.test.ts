/*
  E1487, os pontos SM decididos pelo coordenador (15/12, 18:16), antes da fusão do #4813:
   SM-1 o rótulo do seletor ("Você está como") pesa 600 pela trava da casa (globals.css: só 400 e 600). O comentário
        que dizia 800 passa a dizer 600; nada muda na tela.
   SM-4 uma entrada só para anunciar: o convite "Anunciar meu imóvel" do seletor (→ /dashboard/imoveis/novo), só para a
        conta sem imóvel. O item solto "Anuncie o seu imóvel" sai da lista do menu (estacionado, não apagado), e
        /dashboard/anunciar leva a /dashboard/imoveis/novo, sem redirecionamento permanente.
   SM-5 a dica do seletor quebra com text-wrap: pretty.
  Na tela: t2512 (peso 600 e text-wrap medidos) e t2513 (uma entrada no painel; nenhuma no seletor do dono) e t2478.
  Roda: node --test --experimental-strip-types src/lib/menu-unico/e1487-sm-pontos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ANUNCIAR_DO_SELETOR, ANUNCIE_ESTACIONADO, menuUnico, type ContaDoMenu, type ItemMenuUnico } from "./menu-unico.ts";
import { EST_SELETOR } from "./seletor-estilo.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const cru = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");
const fonte = (rel: string) => fonteSemComentarios(cru(rel));

const BASE: ContaDoMenu = { morador: true, proprietario: false, avaliador: false, equipe: false, estadiaAtiva: false, imoveisAtivos: 0, indicacoes: false };
const SEM_IMOVEL: ContaDoMenu[] = [
  BASE,
  { ...BASE, modo: "morador" },
  { ...BASE, avaliador: true, modo: "morador" },
  { ...BASE, avaliador: true, modo: "parceiro" },
  { ...BASE, equipe: true, modo: "morador" },
];
const COM_IMOVEL: ContaDoMenu[] = [
  { ...BASE, proprietario: true, imoveisAtivos: 1, modo: "morador" },
  { ...BASE, proprietario: true, imoveisAtivos: 1, modo: "proprietario" },
  { ...BASE, proprietario: true, imoveisAtivos: 2, avaliador: true, modo: "parceiro" },
];

const DESTINOS_DE_ANUNCIAR = new Set(["/dashboard/anunciar", ANUNCIAR_DO_SELETOR.href]);
/** Todas as entradas de anunciar da LISTA do menu (itens e filhos), pelo destino ou pelo texto. */
function anunciarNaLista(itens: ItemMenuUnico[]): string[] {
  const achados: string[] = [];
  const andar = (xs: ItemMenuUnico[] | undefined) => {
    for (const i of xs ?? []) {
      if ((i.href && DESTINOS_DE_ANUNCIAR.has(i.href.split("?")[0])) || /anunci/i.test(i.rotulo)) achados.push(i.rotulo);
      andar(i.filhos as ItemMenuUnico[] | undefined);
    }
  };
  andar(itens);
  return achados;
}

test("SM-1: o rótulo do seletor pesa 600 (font-extrabold = 600 pela trava da casa) e o comentário diz 600", () => {
  const classes = EST_SELETOR.rotulo.split(" ");
  const peso = classes.filter((c) => /^font-(thin|extralight|light|normal|medium|semibold|bold|extrabold|black|\[)/.test(c));
  assert.equal(peso.length, 1, "um peso só no rótulo");
  const css = cru("src/app/globals.css");
  const nome = peso[0].replace(/^font-/, "");
  const valor = nome === "semibold" ? "600" : new RegExp(`--font-weight-${nome}:\\s*(\\d+);`).exec(css)?.[1];
  assert.equal(valor, "600", `o rótulo (${peso[0]}) desenha a 600`);
  const est = cru("src/lib/menu-unico/seletor-estilo.ts");
  const antes = est.slice(0, est.indexOf("  rotulo:"));
  const bloco = antes.slice(antes.lastIndexOf('",') + 2); // o comentário logo acima do rótulo
  assert.match(bloco, /peso 600/, "o comentário do rótulo diz 600");
  assert.doesNotMatch(bloco, /\b800\b/, "o comentário do rótulo já não diz 800");
  // Nota da Pista 4 (7755668083): o comentário da .seg button (opcao) também desenha a 600 e já não diz 800.
  const antesDaOpcao = est.slice(0, est.indexOf("  opcao:"));
  assert.doesNotMatch(antesDaOpcao.slice(antesDaOpcao.lastIndexOf('",') + 2), /\b800\b/, "o comentário da opção já não diz 800");
});

test("SM-5: a dica do seletor quebra com text-wrap: pretty, e só isso mudou nela", () => {
  assert.deepEqual(EST_SELETOR.dica.split(" "), ["mx-[2px]", "mt-2", "text-[11.8px]", "leading-[1.45]", "text-[#5d7280]", "[text-wrap:pretty]"]);
  assert.match(fonte("src/components/menu-unico/seletor-de-modo.tsx"), /<p className=\{EST_SELETOR\.dica\} data-testid="mu-seletor-dica"/);
});

test("SM-4a: a conta sem imóvel tem UMA entrada de anunciar no painel — o convite do seletor, 'Anunciar meu imóvel' → /dashboard/imoveis/novo", () => {
  assert.deepEqual({ ...ANUNCIAR_DO_SELETOR }, { rotulo: "Anunciar meu imóvel", href: "/dashboard/imoveis/novo" });
  for (const c of SEM_IMOVEL) {
    const m = menuUnico(c);
    assert.deepEqual(anunciarNaLista(m.itens), [], `nenhuma entrada de anunciar na lista (${JSON.stringify(c)})`);
    if (m.seletor) assert.deepEqual(m.seletor.anunciar, { rotulo: "Anunciar meu imóvel", href: "/dashboard/imoveis/novo" }, "o convite do seletor");
  }
});

test("SM-4b: a conta com imóvel não vê convite de anunciar no seletor", () => {
  for (const c of COM_IMOVEL) assert.equal(menuUnico(c).seletor!.anunciar, null, JSON.stringify(c));
});

test("SM-4c: o item solto 'Anuncie o seu imóvel' fica estacionado (existe, fora da lista)", () => {
  assert.deepEqual({ ...ANUNCIE_ESTACIONADO }, { id: "anunciar", rotulo: "Anuncie o seu imóvel", icone: "anunciar", href: "/dashboard/anunciar", saida: true });
  const corpo = fonte("src/lib/menu-unico/menu-unico.ts");
  const funcao = corpo.slice(corpo.indexOf("export function menuUnico("), corpo.indexOf("const sair: ItemMenuUnico"));
  assert.doesNotMatch(funcao, /ANUNCIE_ESTACIONADO|id: "anunciar"/, "o menuUnico não põe o item solto na lista");
});

test("SM-4d: /dashboard/anunciar leva a /dashboard/imoveis/novo, sem redirecionamento permanente; a entrada fica estacionada", () => {
  const pagina = fonte("src/app/(dashboard)/dashboard/anunciar/page.tsx");
  assert.match(pagina, /import \{ redirect \} from "next\/navigation";/);
  assert.match(pagina, /redirect\(ANUNCIAR_DO_SELETOR\.href\);/);
  assert.doesNotMatch(pagina, /permanentRedirect|RedirectType|permanent:\s*true|308|301/, "nada permanente");
  assert.doesNotMatch(pagina, /EntradaAnunciar/, "a página já não desenha a entrada");
  // Nenhum redirecionamento permanente para /dashboard/anunciar na configuração do Next nem no proxy.
  for (const f of ["next.config.ts", "src/proxy.ts"]) {
    let s = "";
    try { s = fonte(f); } catch { continue; }
    assert.doesNotMatch(s, /\/dashboard\/anunciar[^\n]*permanent:\s*true/, f);
  }
  const parada = fonte("src/components/anuncio/entrada-anunciar-estacionada.tsx");
  assert.match(parada, /export async function EntradaAnunciarEstacionada\(\)/);
  assert.match(parada, /<EntradaAnunciar rascunho=\{rascunho\} \/>/);
});
