/*
  L-072 e L-074 (decisão do coordenador de 07/12, fornada da superfície 2 pela Pista D):
  - L-072: no topo público, "Anunciar" passa a "Para proprietários" (o mesmo destino, /para-proprietarios). Os botões e o
    rodapé "Anunciar meu imóvel" levam SEMPRE ao cadastro (/dashboard/imoveis/novo); o rodapé perde o "(com login)" e
    fica com os dois links. Cada rótulo leva sempre ao mesmo destino — varredura estática de todo o src.
  - L-074: "Termos de Uso" e "Privacidade" no grupo "Documentos" do rodapé, como os documentos da /ajuda.
  Roda: node --test src/lib/l072-l074-menus.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ler = (rel: string) => readFileSync(`src/${rel}`, "utf8");

test("L-072: o topo público diz 'Para proprietários' (destino /para-proprietarios) e não tem mais 'Anunciar'", () => {
  const nav = ler("lib/constants.ts").match(/export const PUBLIC_NAV = comPortasDePrecos\(\[([\s\S]*?)\] as/)![1];
  assert.match(nav, /\{ href: "\/para-proprietarios", label: "Para proprietários" \}/);
  assert.doesNotMatch(nav, /label: "Anunciar"/);
  // Asserção alterada (E1368, decisão do Daniel 09/12): "Parceiros" sai do menu público; entra "Para avaliadores".
  assert.deepEqual([...nav.matchAll(/label: "([^"]+)"/g)].map((m) => m[1]), ["Imóveis", "Para proprietários", "Empresas", "Para avaliadores", "Planos"]);
});

test("L-072: o rodapé tem os dois links — 'Para proprietários' e 'Anunciar meu imóvel' (sem '(com login)')", () => {
  const rodape = ler("components/layout/footer.tsx");
  assert.match(rodape, /<FooterLink href="\/para-proprietarios">Para proprietários<\/FooterLink>/);
  assert.match(rodape, /<FooterLink href="\/dashboard\/imoveis\/novo">Anunciar meu imóvel<\/FooterLink>/);
  assert.doesNotMatch(rodape, /com login/);
});

test("L-072: a tela de entrada explica o motivo de quem vem anunciar", () => {
  assert.match(ler("lib/auth/entrada.ts"), /anunciar: "Para anunciar seu imóvel, [^"]+",/);
});

test("L-074: 'Termos de Uso' e 'Privacidade' no grupo 'Documentos' do rodapé (fora de 'Conta')", () => {
  const rodape = ler("components/layout/footer.tsx");
  const grupo = (titulo: string) => rodape.match(new RegExp(`<FooterCol title="${titulo}">([\\s\\S]*?)</FooterCol>`))?.[1] ?? "";
  const docs = grupo("Documentos");
  assert.match(docs, /<FooterLink href="\/termos">Termos de Uso<\/FooterLink>\s*<FooterLink href="\/privacidade">Privacidade<\/FooterLink>/);
  assert.doesNotMatch(grupo("Conta"), /\/termos|\/privacidade/);
  // A /ajuda agrupa os mesmos dois documentos sob "Documentos".
  const ajuda = ler("app/(public)/ajuda/page.tsx");
  assert.match(ajuda, /href: "\/termos"/);
  assert.match(ajuda, /href: "\/privacidade"/);
  assert.match(ajuda, />\s*Documentos\s*</);
});

/* Varredura estática: pares (rótulo, destino) em JSX (href="…">rótulo) e em objetos ({ href|url, label|rotulo|cta }). */
function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return arquivos(p);
    return /\.(tsx?|mjs)$/.test(n) && !/\.(test|spec)\./.test(n) ? [p] : [];
  });
}
export function paresRotuloDestino(fonte: string): [string, string][] {
  const pares: [string, string][] = [];
  const jsx = /href=(?:"([^"]+)"|\{"([^"]+)"\})[^>]*>\s*(?:<[^>]*\/>\s*|<[A-Za-z][^>]*>\s*)*([^<>{}\n][^<>{}]*?)\s*(?=<|\{)/g;
  for (const m of fonte.matchAll(jsx)) pares.push([m[3].trim(), m[1] ?? m[2]]);
  const obj = /\{([^{}]*)\}/g;
  for (const m of fonte.matchAll(obj)) {
    const corpo = m[1];
    const destino = corpo.match(/\b(?:href|url):\s*"([^"]+)"/)?.[1];
    const rotulo = corpo.match(/\b(?:label|rotulo|cta):\s*"([^"]+)"/)?.[1];
    if (destino && rotulo) pares.push([rotulo, destino]);
  }
  return pares;
}
const FAMILIA = /^(Anunciar|Para proprietários)/;
const DESTINO_DE: Record<string, string> = {
  "Para proprietários": "/para-proprietarios",
  "Anunciar meu imóvel": "/dashboard/imoveis/novo",
};

test("varredura: na família 'Anunciar / Para proprietários', cada rótulo leva sempre ao mesmo destino", () => {
  const visto = new Map<string, Map<string, string[]>>();
  for (const arq of arquivos("src")) {
    for (const [rotulo, destino] of paresRotuloDestino(readFileSync(arq, "utf8"))) {
      // Âncora na própria página (a sub-navegação "Seções desta página" de /como-funciona) não é destino de navegação.
      if (!FAMILIA.test(rotulo) || destino.startsWith("#")) continue;
      const porDestino = visto.get(rotulo) ?? new Map<string, string[]>();
      porDestino.set(destino, [...(porDestino.get(destino) ?? []), arq]);
      visto.set(rotulo, porDestino);
    }
  }
  assert.ok(visto.has("Anunciar meu imóvel") && visto.has("Para proprietários"), "a varredura achou os dois rótulos");
  for (const [rotulo, porDestino] of visto) {
    assert.equal(porDestino.size, 1, `"${rotulo}" leva a ${[...porDestino.keys()].join(" e ")}: ${JSON.stringify(Object.fromEntries(porDestino))}`);
    if (DESTINO_DE[rotulo]) assert.equal([...porDestino.keys()][0], DESTINO_DE[rotulo], rotulo);
  }
  // O rótulo solto "Anunciar" não volta a nenhum link.
  assert.ok(!visto.has("Anunciar"), `"Anunciar" sozinho em: ${JSON.stringify(Object.fromEntries(visto.get("Anunciar") ?? []))}`);
});

test("varredura (o próprio extrator): lê JSX e objetos", () => {
  assert.deepEqual(paresRotuloDestino('<Link href="/a" className="x">\n  Rótulo A <ArrowRight /></Link>'), [["Rótulo A", "/a"]]);
  assert.deepEqual(paresRotuloDestino('{ href: "/b", label: "Rótulo B" }'), [["Rótulo B", "/b"]]);
  assert.deepEqual(paresRotuloDestino('{ cta: "Rótulo C", url: "/c" }'), [["Rótulo C", "/c"]]);
});
