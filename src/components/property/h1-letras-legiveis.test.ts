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

/*
  Re-mordida da Pista 3 (05/12, E1336): fugiam F11, um tamanho calculado (calc(0.75rem - 1px) = 11 px), e F12, um
  tamanho em em abaixo de 1 (0.9em = 10,8 px num pai de 12 px). Por isso, em todo o contexto de tamanho de letra
  (text-[…], text-[length:…], text-(length:…), [font-size:…], fontSize no estilo, font-size: no CSS) o valor é AVALIADO:
  - calc() resolve-se; min() fica com o menor; max() com o maior dos conhecidos; clamp(a, b, c) com o piso a — conta
    sempre o menor tamanho que a letra pode atingir;
  - rem = 16 px; em e % contam contra um pai no piso (12 px), por isso qualquer em < 1 (ou % < 100) cai; pt = 4/3 px;
    xx-small 9, x-small 10, small 13, medium 16;
  - o que não se pode verificar pela fonte (vw, cqw, var(…), smaller…) cai também: o piso tem de se ver.
*/
const POR_UNIDADE: Record<string, number> = { px: 1, rem: 16, em: 12, "%": 0.12, pt: 4 / 3 };
const PALAVRAS_DE_TAMANHO: Record<string, number> = { "xx-small": 9, "x-small": 10, small: 13, medium: 16, large: 18, "x-large": 24, "xx-large": 32, "xxx-large": 48, larger: 13 };
type Valor = { px: number; puro: boolean } | null;
/** O menor tamanho, em px, que a expressão pode dar; null se não se pode verificar. */
function tamanhoEmPx(expr: string): number | null {
  const e = expr.replace(/_/g, " ").replace(/!important/g, "").trim().toLowerCase();
  if (e in PALAVRAS_DE_TAMANHO) return PALAVRAS_DE_TAMANHO[e];
  let k = 0;
  const espaco = () => { while (k < e.length && /\s/.test(e[k])) k++; };
  const prox = () => { espaco(); return e[k]; };
  function soma(): Valor {
    let a = produto();
    for (;;) {
      const c = prox();
      if (c !== "+" && c !== "-") return a;
      k++;
      const b = produto();
      if (!a || !b || a.puro !== b.puro) return null;
      a = { px: c === "+" ? a.px + b.px : a.px - b.px, puro: a.puro };
    }
  }
  function produto(): Valor {
    let a = fator();
    for (;;) {
      const c = prox();
      if (c !== "*" && c !== "/") return a;
      k++;
      const b = fator();
      if (!a || !b) return null;
      if (c === "*") { if (!a.puro && !b.puro) return null; a = { px: a.px * b.px, puro: a.puro && b.puro }; }
      else { if (!b.puro || b.px === 0) return null; a = { px: a.px / b.px, puro: a.puro }; }
    }
  }
  function argumentos(): Valor[] {
    const lista: Valor[] = [];
    for (;;) { lista.push(soma()); const c = prox(); k++; if (c === ")") return lista; if (c !== ",") return [null]; }
  }
  function fator(): Valor {
    const c = prox();
    if (c === "-") { k++; const v = fator(); return v && { px: -v.px, puro: v.puro }; }
    if (c === "(") { k++; const v = soma(); if (prox() !== ")") return null; k++; return v; }
    const num = /^(\d*\.?\d+)([a-z%]*)/.exec(e.slice(k));
    if (num) {
      k += num[0].length;
      if (!num[2]) return { px: Number(num[1]), puro: true };
      return num[2] in POR_UNIDADE ? { px: Number(num[1]) * POR_UNIDADE[num[2]], puro: false } : null;
    }
    const fn = /^([a-z-]+)\(/.exec(e.slice(k));
    if (fn) {
      k += fn[0].length;
      const args = argumentos();
      const conhecidos = args.filter((a): a is NonNullable<Valor> => !!a && !a.puro);
      if (fn[1] === "calc") return args.length === 1 ? args[0] : null;
      if (fn[1] === "min") return args.every((a) => a && !a.puro) ? { px: Math.min(...conhecidos.map((a) => a.px)), puro: false } : null;
      if (fn[1] === "max") return conhecidos.length ? { px: Math.max(...conhecidos.map((a) => a.px)), puro: false } : null;
      if (fn[1] === "clamp") return args.length === 3 && args[0] && !args[0].puro ? args[0] : null;
      return null;
    }
    return null;
  }
  const v = soma();
  espaco();
  return v && !v.puro && k >= e.length ? v.px : null;
}
const abaixoDoPiso = (expr: string) => { const v = tamanhoEmPx(expr); return v === null || v < 12 - 1e-9; };

const TIPOS_QUE_NAO_SAO_TAMANHO = new Set(["color", "family-name"]);
/** Devolve cada tamanho de letra abaixo de 12 px (ou que não se pode verificar) escrito em forma de classe ou estilo. */
function pequenos(src: string): string[] {
  const achados: string[] = [];
  // Re-mordida (05/12): os prefixos de tipo que o Tailwind aceita dentro do valor arbitrário (text-[length:…],
  // text-[absolute-size:…], text-[relative-size:…], text-[percentage:…], text-[number:…]…) são reconhecidos, e o valor que
  // segue ao prefixo é julgado pelas mesmas regras. Só color: e family-name: (cor e fonte) não são tamanho; um prefixo
  // desconhecido conta como tamanho (leitura conservadora). Sem prefixo, text-[…] é tamanho quando o valor tem número
  // com unidade, função de cálculo ou palavra de tamanho; text-[#fff] e text-[var(--cor)] são cor.
  for (const m of src.matchAll(/(?<![\w-])text-\[(?:([a-z][a-z-]*):)?([^\]]+)\]/g)) {
    const [, tipo, v] = m;
    if (tipo && TIPOS_QUE_NAO_SAO_TAMANHO.has(tipo)) continue;
    if (tipo === "number" || tipo === "integer") { if (!(Number(v) >= 12)) achados.push(m[0]); continue; }
    const ehTamanho = !!tipo || /\d(?:px|rem|em|pt|pc|cm|mm|in|q|ex|ch|lh|rlh|vw|vh|vi|vb|vmin|vmax|[sld]v[hwib]|cq[whib]|cqmin|cqmax)\b|\d%|\b(?:calc|min|max|clamp)\(|^(?:x{1,3}-(?:small|large)|small|smaller|medium|large|larger)$/.test(v);
    if (ehTamanho && abaixoDoPiso(v)) achados.push(m[0]);
  }
  // A forma com variável entre parênteses e prefixo de tipo (text-(length:--x), text-(absolute-size:--x)…) não se pode
  // verificar; text-(--x) e text-(color:--x) são cor.
  for (const m of src.matchAll(/(?<![\w-])text-\(([a-z][a-z-]*):--[\w-]+\)/g)) if (!TIPOS_QUE_NAO_SAO_TAMANHO.has(m[1])) achados.push(m[0]);
  for (const m of src.matchAll(/\[font-size:([^\]]+)\]/g)) if (abaixoDoPiso(m[1])) achados.push(m[0]);
  for (const m of src.matchAll(/fontSize\s*:\s*(["'\x60])((?:(?!\1).)*)\1/g)) if (abaixoDoPiso(m[2])) achados.push(m[0]);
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
  for (const ext of ["", ".tsx", ".ts", ".jsx", ".js", ".mjs", "/index.tsx", "/index.ts", "/index.jsx", "/index.js"]) {
    const f = base + ext;
    if (/\.(tsx?|jsx?|mjs|css)$/.test(f) && existsSync(new URL(f, RAIZ))) return f;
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
      if (r && !/\.test\.[jt]sx?$/.test(r) && !vistos.has(r)) { vistos.add(r); fila.push(r); }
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
/** font-size em CSS ou estilo em texto (font-size: 11px, calc(…), 0.9em…), para os componentes e a rota. */
function pequenosCss(src: string): string[] {
  const achados: string[] = [];
  // As classes escritas no CSS por @apply (text-[length:…], scale-90…) são julgadas como as dos componentes.
  for (const m of src.matchAll(/@apply\s+([^;}]+)/g)) achados.push(...pequenos(m[1]).map((a) => `@apply ${a}`), ...escalasReduzidas(m[1], false).map((a) => `@apply ${a}`));
  for (const m of src.matchAll(/font-size\s*:\s*([^;"'`}\n]+)/gi)) if (!/^\s*(inherit|initial|unset|revert|revert-layer|100%|1em|larger)\s*$/i.test(m[1]) && abaixoDoPiso(m[1])) achados.push(m[0].trim());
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
  // Grupo 6 da página nova: a faixa leva a zona de regra da medida por bloco (vazia na página de hoje).
  assert.match(barra, /<p data-testid="barra-demo" className="text-xs leading-snug text-muted" \{\.\.\.taparRegra\}>/);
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
  const achados = ficheiros.filter((f) => /\.(tsx?|jsx?|mjs)$/.test(f)).flatMap((f) => {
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
    "style={{ fontSize: 11 }}", "style={{ fontSize: \"0.7rem\" }}", "style={{ fontSize: '11px' }}",
    // F11 (calculado) e F12 (em < 1), e as variantes: % < 100, min/clamp com piso baixo, o que não se verifica.
    "text-[calc(0.75rem-1px)]", "text-[calc(0.75rem_-_1px)]", "[font-size:calc(0.75rem-1px)]", "style={{ fontSize: \"calc(0.75rem - 1px)\" }}",
    "text-[calc(1rem*0.7)]", "text-[calc(14px/1.25)]", "text-[0.9em]", "text-[length:0.95em]", "[font-size:0.9em]", "style={{ fontSize: \"0.9em\" }}",
    "text-[90%]", "text-[min(1rem,0.7rem)]", "text-[clamp(0.7rem,2vw,1rem)]", "text-[max(0.5rem,0.6rem)]", "text-[2vw]", "text-[length:var(--t)]",
    "text-(length:--t)", "text-[calc(1em-1px)]", "text-[x-small]", "text-[smaller]", "text-[8pt]",
    // Prefixos de tipo (re-mordida): o valor depois do prefixo é julgado.
    "text-[length:var(--t)]", "sm:text-[length:var(--t)]", "text-[length:11px]", "text-[length:calc(0.75rem-1px)]", "text-[absolute-size:x-small]",
    "text-[relative-size:smaller]", "text-[percentage:90%]", "text-[number:10]", "text-[size:var(--t)]", "text-(absolute-size:--t)", "text-[length:var(--t)]/tight"])
    assert.equal(pequenos(c).length, 1, c);
  for (const c of ["text-xs", "text-sm", "text-[12px]", "text-[13px]", "text-[0.75rem]", "text-[0.8rem]", "text-[1rem]", "[font-size:12px]",
    "style={{ fontSize: 12 }}", "style={{ fontSize: \"0.75rem\" }}", "max-[374px]:px-0", "w-[10px]",
    "text-[calc(0.75rem+1px)]", "text-[calc(1rem-4px)]", "text-[1em]", "text-[1.1em]", "text-[100%]", "text-[clamp(0.75rem,2vw,1rem)]",
    "text-[max(0.5rem,2vw,0.75rem)]", "text-[min(1rem,0.8rem)]", "text-[#fff]", "text-[var(--cor-x)]", "text-[9pt]", "text-[small]",
    "text-[length:12px]", "text-[length:0.75rem]", "text-[absolute-size:small]", "text-[percentage:100%]", "text-[color:var(--t)]", "text-[family-name:var(--f)]",
    "text-(color:--c)", "text-(--c)"])
    assert.equal(pequenos(c).length, 0, c);
  for (const c of [".x { @apply text-[length:var(--t)]; }", ".x { @apply text-[11px] font-bold; }", ".x { @apply active:scale-95; }", ".x { font-size: calc(0.75rem - 1px) }", ".x { font-size: 0.9em }", ".x { font-size: 90% }", ".x { font-size: clamp(0.6rem, 2vw, 1rem) }", ".x { font-size: x-small }", ".x { font-size: var(--t) }"])
    assert.equal(pequenosCss(c).length, 1, c);
  for (const c of [".x { font-size: clamp(1.375rem, 4vw, 1.75rem) }", ".x { font-size: 0.875rem }", ".x { font-size: 16px !important }", ".x { font-size: inherit }", ".x { font-size: 1em }"])
    assert.equal(pequenosCss(c).length, 0, c);
});
