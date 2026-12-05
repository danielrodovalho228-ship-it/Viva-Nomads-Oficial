/*
  H1 (auditoria Hallmark das páginas públicas, 05/12; era o R4): na página do anúncio, as letras dos dias da semana do
  calendário estavam a 10 px (texto funcional abaixo de 11) e o aviso de anúncio de exemplo da barra fixa do telemóvel a
  11 px (texto corrido abaixo de 12). Passam a 12 px (text-xs), o piso da regra 75.
  E1336 (05/12): o âmbito passa a ser tudo o que a página do anúncio importa (sem filtro de nome) e a trava apanha
  também reduções de escala abaixo de 100% (scale, zoom, matrix) sobre o texto.
  Roda: node --test src/components/property/h1-letras-legiveis.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const ler = (f: string) => fonteSemComentarios(readFileSync(new URL(f, import.meta.url), "utf8"));
const calendario = ler("./availability-calendar.tsx");
const barra = ler("./barra-fixa-celular.tsx");

/*
  Mordida da Pista 3 (05/12): fugia o título do mês a 0.7rem (11,2 px), porque o detector antigo só apanhava até 0.6rem.
  O detector passa a converter o tamanho para px (rem e em a 16 px) e apanha TUDO abaixo de 12 px, em qualquer forma de
  escrever: text-[Npx|Nrem|Nem], text-[length:…], [font-size:…], com ou sem variante (sm:, @[16rem]:, max-[374px]:…),
  e fontSize no estilo em linha (número = px, ou texto com unidade).
*/
const PX_POR = { px: 1, rem: 16, em: 16 } as const;
const emPx = (n: string, u: string) => Number(n) * PX_POR[u.toLowerCase() as keyof typeof PX_POR];
/** Devolve cada tamanho de letra abaixo de 12 px escrito no ficheiro. */
function pequenos(src: string): string[] {
  const achados: string[] = [];
  const NUM = String.raw`(\d*\.?\d+)\s*(px|rem|em)`;
  for (const re of [
    new RegExp(String.raw`text-\[(?:length:)?${NUM}\]`, "gi"),
    new RegExp(String.raw`\[font-size:\s*${NUM}\]`, "gi"),
    new RegExp(String.raw`fontSize\s*:\s*["'\x60]${NUM}["'\x60]`, "gi"),
  ]) for (const m of src.matchAll(re)) if (emPx(m[1], m[2]) < 12) achados.push(m[0]);
  for (const m of src.matchAll(/fontSize\s*:\s*(\d*\.?\d+)\s*[,}\s]/g)) if (Number(m[1]) < 12) achados.push(m[0]);
  return achados;
}

/*
  E1336 (fila do Gerente, 05/12): o âmbito deixa de depender do nome do ficheiro. São os ficheiros de exibição do anúncio:
  a rota do anúncio (page, property-detail, layout, loading e not-found de src/app/(public)/imoveis/[id]) e TUDO o que
  ela importa, direta ou indiretamente (import, import() dinâmico, require, reexportações), com qualquer nome e em
  qualquer pasta de src. Um componente de etiqueta com outro nome qualquer, importado pela página, entra sozinho.
  - As formas de classe (text-[…], [font-size:…], fontSize, scale-*, [zoom:…], [scale:…]) valem em TODOS os ficheiros
    atingidos (também em src/lib, onde vivem mapas de classes).
  - As formas de CSS em texto (font-size: em estilo/CSS, scale(…), zoom:, scale:) valem nos componentes e na rota
    (src/components e src/app): em src/lib a página atinge, pelas ações do servidor, os modelos de e-mail, que usam
    font-size de e-mail (o pré-cabeçalho escondido a 0/1 px) e não são exibição do anúncio.
*/
const RAIZ = new URL("../../../", import.meta.url);
const PASTA_ROTA = "src/app/(public)/imoveis/[id]/";
const ROTA = ["page.tsx", "property-detail.tsx", "layout.tsx", "loading.tsx", "not-found.tsx"].map((f) => PASTA_ROTA + f).filter((f) => existsSync(new URL(f, RAIZ)));
const ehComponente = (f: string) => f.startsWith("src/components/") || f.startsWith("src/app/");
function resolver(de: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith("@/")) base = "src/" + spec.slice(2);
  else if (spec.startsWith(".")) base = new URL(spec, new URL(de, RAIZ)).pathname.slice(RAIZ.pathname.length);
  else return null;
  base = decodeURIComponent(base);
  for (const ext of ["", ".tsx", ".ts", "/index.tsx", "/index.ts"]) {
    const f = base + ext;
    if (/\.(tsx?|css)$/.test(f) && existsSync(new URL(f, RAIZ))) return f;
  }
  return null;
}
function ambito(): string[] {
  const vistos = new Set<string>(ROTA);
  const fila = [...ROTA];
  while (fila.length) {
    const f = fila.shift()!;
    if (f.endsWith(".css")) continue;
    const src = readFileSync(new URL(f, RAIZ), "utf8");
    for (const m of src.matchAll(/(?:\bfrom|\bimport|\brequire)\s*\(?\s*["']([^"']+)["']/g)) {
      const r = resolver(f, m[1]);
      if (r && !/\.test\.tsx?$/.test(r) && !vistos.has(r)) { vistos.add(r); fila.push(r); }
    }
  }
  return [...vistos].sort();
}

/*
  E1336: reduções de escala abaixo de 100% (que encolhem o texto por baixo da regra). Apanha scale-N / scale-x-N /
  scale-y-N com N < 100 (com ou sem variante: hover:, active:, group-hover:…), scale-[0.9|90%], [scale:…], [zoom:…],
  scale(…)/scaleX/scaleY/scale3d/matrix(…) em CSS ou estilo em linha, e as propriedades scale:/zoom: com valor < 1.
  Valor que não se pode verificar (scale-(--x), scale-[var(--x)], scale(${x})) também conta: o piso tem de se ver.
*/
const fator = (v: string): number | null => {
  const m = /^\s*(-?\d*\.?\d+)\s*(%?)\s*$/.exec(v);
  return m ? Number(m[1]) / (m[2] ? 100 : 1) : null;
};
const reduz = (v: string) => { const f = fator(v); return f === null || Math.abs(f) < 1; };
function escalasReduzidas(src: string, comCss = true): string[] {
  const achados: string[] = [];
  for (const m of src.matchAll(/(?<![\w-])-?scale(?:-[xyz])?-(\d+)(?![\w.[(-])/g)) if (Number(m[1]) < 100) achados.push(m[0]);
  for (const m of src.matchAll(/(?<![\w-])-?scale(?:-[xyz])?-\[([^\]]+)\]/g)) if (reduz(m[1].replace(/_/g, " "))) achados.push(m[0]);
  for (const m of src.matchAll(/(?<![\w-])-?scale(?:-[xyz])?-\((?:[\w-]+:)?--[\w-]+\)/g)) achados.push(m[0]);
  for (const m of src.matchAll(/\[(scale|zoom):([^\]]+)\]/g)) if (m[2].replace(/_/g, " ").trim().split(/\s+/).some(reduz)) achados.push(m[0]);
  const funcoes = (texto: string) => {
    for (const m of texto.matchAll(/\b(scale|scaleX|scaleY|scaleZ|scale3d|matrix)\(\s*([^)]*)\)/g)) {
      const args = m[2].split(/[\s,_]+/).filter(Boolean);
      const usados = m[1] === "matrix" ? [args[0], args[3]] : m[1] === "scale3d" ? args.slice(0, 2) : args;
      if (!usados.length || usados.some((a) => a === undefined || reduz(a))) achados.push(m[0]);
    }
  };
  if (comCss) {
    funcoes(src);
    for (const m of src.matchAll(/(?<![\w-])(scale|zoom)\s*:\s*["'\x60]?\s*(-?\d*\.?\d+\s*%?)/g)) if (reduz(m[2])) achados.push(m[0]);
  } else {
    // Nas formas de classe, o scale(…) só conta dentro de um valor arbitrário ([transform:scale(…)]).
    for (const m of src.matchAll(/\[[\w-]+:([^\]]*)\]/g)) funcoes(m[1]);
  }
  return achados;
}
/** font-size em CSS ou estilo em texto (font-size: 11px), para os componentes e a rota. */
function pequenosCss(src: string): string[] {
  const achados: string[] = [];
  for (const m of src.matchAll(/font-size\s*:\s*(\d*\.?\d+)\s*(px|rem|em)/gi)) if (emPx(m[1], m[2]) < 12) achados.push(m[0]);
  return achados;
}

/*
  O CSS que se aplica à página do anúncio: o global, importado pelos layouts no caminho da rota (src/app/layout.tsx,
  (public)/layout.tsx, …) e os .css globais importados no âmbito. As classes (e @utility) desse CSS com letra < 12 px ou
  escala reduzida, e os tokens de tema --text-* < 12 px (que viram text-*), não podem ser usados no âmbito. Os CSS
  modules importados no âmbito são verificados inteiros (qualquer regra pequena ou reduzida cai). Os CSS modules de
  outras páginas (financeiro, admin…) não se aplicam ao anúncio e ficam de fora.
*/
function cssGlobal(): string[] {
  const layouts: string[] = [];
  const partes = PASTA_ROTA.split("/").filter(Boolean);
  for (let k = 2; k <= partes.length; k++) layouts.push(partes.slice(0, k).join("/") + "/layout.tsx");
  const css = new Set<string>();
  for (const l of layouts.filter((f) => existsSync(new URL(f, RAIZ)))) {
    for (const m of readFileSync(new URL(l, RAIZ), "utf8").matchAll(/import\s+["']([^"']+\.css)["']/g)) { const r = resolver(l, m[1]); if (r) css.add(r); }
  }
  for (const f of ambito()) if (f.endsWith(".css") && !f.endsWith(".module.css")) css.add(f);
  return [...css];
}
function cssPequeno(): string[] {
  const nomes: string[] = [];
  for (const f of cssGlobal()) {
    const css = readFileSync(new URL(f, RAIZ), "utf8").split("/*").map((parte, k) => (k === 0 ? parte : parte.slice(parte.indexOf("*/") + 2))).join("");
    for (const r of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const [, sel, corpo] = r;
      if (pequenosCss(corpo).length > 0 || escalasReduzidas(corpo).length > 0) {
        for (const c of sel.matchAll(/\.([\w-]+)/g)) nomes.push(c[1]);
        const u = /@utility\s+([\w-]+)/.exec(sel);
        if (u) nomes.push(u[1]);
      }
      for (const t of corpo.matchAll(/--text-([\w-]+)\s*:\s*(\d*\.?\d+)\s*(px|rem|em)/g)) if (emPx(t[2], t[3]) < 12) nomes.push(`text-${t[1]}`);
    }
  }
  return [...new Set(nomes)];
}

test("as letras dos dias da semana do calendário ficam a 12 px (text-xs), em todas as larguras", () => {
  const i = calendario.indexOf("{DIAS.map(");
  const linha = calendario.slice(calendario.lastIndexOf("<div", i), i);
  assert.match(linha, /className="grid grid-cols-7 gap-1 text-center text-xs text-muted"/);
  assert.deepEqual(pequenos(calendario), []);
});

test("o aviso de anúncio de exemplo e a frase sob o botão, na barra fixa, ficam a 12 px (text-xs)", () => {
  assert.match(barra, /<p data-testid="barra-demo" className="text-xs leading-snug text-muted">/);
  // A mesma regra no mesmo ficheiro: a frase de tranquilidade sob o botão (só nos anúncios reais) também estava a 11 px.
  assert.match(barra, /<p data-testid="barra-cta-frase" className="mt-1 text-xs leading-snug text-muted">/);
  assert.deepEqual(pequenos(barra), []);
});

test("nenhuma letra abaixo de 12 px e nenhuma escala reduzida em nenhum ficheiro de exibição do anúncio", () => {
  const ficheiros = ambito();
  // O âmbito tem de apanhar a página e os componentes que ela mostra, com qualquer nome (calendário, barra fixa, selos da
  // foto, etiquetas do imóvel, selos do anunciante, cartão do preço, galeria, mapa, botões…).
  for (const f of [...ROTA, "src/components/property/availability-calendar.tsx", "src/components/property/barra-fixa-celular.tsx", "src/components/property/selos-foto.tsx",
    "src/components/property/price-card.tsx", "src/components/ui/badge.tsx", "src/components/confianca/selo-vinculo.tsx", "src/components/confianca/selo-linkedin.tsx",
    "src/components/property-gallery.tsx", "src/components/property-card.tsx", "src/components/favorite-button.tsx", "src/components/share-button.tsx"])
    assert.ok(ficheiros.includes(f), `fora do âmbito: ${f}`);
  const achados = ficheiros.filter((f) => /\.tsx?$/.test(f)).flatMap((f) => {
    const src = fonteSemComentarios(readFileSync(new URL(f, RAIZ), "utf8"));
    const css = ehComponente(f);
    return [...pequenos(src), ...(css ? pequenosCss(src) : []), ...escalasReduzidas(src, css)].map((a) => `${f}: ${a}`);
  });
  assert.deepEqual(achados, []);
});

test("nenhuma classe do CSS do projeto com letra < 12 px ou escala reduzida é usada nos ficheiros de exibição do anúncio", () => {
  assert.ok(cssGlobal().includes("src/app/globals.css"), "o globals.css tem de estar no CSS da página");
  const ruins = new Set(cssPequeno());
  const achados = ambito().flatMap((f) => {
    if (f.endsWith(".module.css")) { const c = readFileSync(new URL(f, RAIZ), "utf8"); return [...pequenosCss(c), ...escalasReduzidas(c)].map((a) => `${f}: ${a}`); }
    if (f.endsWith(".css")) return [];
    const tokens = new Set(readFileSync(new URL(f, RAIZ), "utf8").match(/[\w-]+/g) ?? []);
    return [...ruins].filter((n) => tokens.has(n)).map((n) => `${f}: usa .${n}`);
  });
  assert.deepEqual(achados, []);
});

test("o detector de escala apanha toda a redução abaixo de 100% e deixa passar 100% ou mais", () => {
  for (const c of ["scale-95", "active:scale-90", "group-hover:scale-75", "scale-x-50", "-scale-y-90", "scale-[0.9]", "scale-[90%]", "scale-[var(--s)]",
    "scale-(--s)", "[scale:0.9]", "[zoom:0.9]", "[transform:scale(0.9)]", "[transform:scaleX(.8)]"])
    assert.equal(escalasReduzidas(c, false).length, 1, c);
  for (const c of ["style={{ transform: \"scale(0.9)\" }}", "style={{ transform: `scale(${s})` }}", "style={{ zoom: 0.9 }}", "style={{ scale: \"0.9\" }}",
    ".x { transform: matrix(0.9, 0, 0, 1, 0, 0) }", ".x { zoom: 90% }", ".x { scale: 0.9 }", ".x { transform: scale3d(0.9, 0.9, 1) }"])
    assert.ok(escalasReduzidas(c).length >= 1, c);
  for (const c of ["scale-100", "scale-105", "hover:scale-110", "-scale-x-100", "scale-[1]", "scale-[1.05]", "[zoom:1]", "zoom: 13", "zoom: number",
    "style={{ transform: \"scale(1.02)\" }}", "transform: scaleX(-1)", "rounded-scale-9"])
    assert.equal(escalasReduzidas(c).length, 0, c);
  assert.equal(pequenosCss(".x { font-size: 11px }").length, 1);
  assert.equal(pequenosCss(".x { font-size: 0.75rem }").length, 0);
});

test("o detector apanha tudo abaixo de 12 px (px, rem, em, variantes, estilo em linha) e deixa passar 12 px ou mais", () => {
  for (const c of ["text-[10px]", "text-[11px]", "text-[11.5px]", "text-[0.6875rem]", "text-[0.7rem]", "text-[.74rem]", "text-[0.7em]",
    "sm:text-[11px]", "@[16rem]:text-[0.7rem]", "max-[374px]:text-[10px]", "text-[length:11px]", "[font-size:0.7rem]", "[font-size:11px]",
    "style={{ fontSize: 11 }}", "style={{ fontSize: \"0.7rem\" }}", "style={{ fontSize: '11px' }}"])
    assert.equal(pequenos(c).length, 1, c);
  for (const c of ["text-xs", "text-sm", "text-[12px]", "text-[13px]", "text-[0.75rem]", "text-[0.8rem]", "text-[1rem]", "[font-size:12px]",
    "style={{ fontSize: 12 }}", "style={{ fontSize: \"0.75rem\" }}", "max-[374px]:px-0", "w-[10px]"])
    assert.equal(pequenos(c).length, 0, c);
});
