/* Roda: node --test src/lib/e1333-input-global.test.ts
  E1333 (ORDEM-DUET-1891 / 1906) — a regra da classe "input" (o campo da casa: 56 px, borda de 2 px, canto de 0,75 rem,
  hover em sálvia, foco e preenchido em verde) passa a viver UMA vez na folha de estilos global. Saem os dois <style> em
  linha que a definiam (o assistente do cadastro e os documentos do admin). Onde a regra já vivia, é a mesma regra noutra
  casa; onde faltava (o campo de reais por omissão, o simulador, a edição do imóvel…), o campo ganha-a sem tocar na tela.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

const raiz = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const CSS = "src/app/globals.css";

/** A regra do assistente, tal como vivia em linha (E193) — a mesma, letra a letra, passa para o CSS global. */
const REGRA =
  ".input{width:100%;min-height:3.5rem;border-radius:0.75rem;border:2px solid var(--color-line);background:#fff;padding:0.875rem 1rem;font-size:0.875rem;outline:none;transition:border-color .15s,background-color .15s}.input:hover{border-color:var(--color-sage)}.input:focus{border-color:var(--color-forest)}.input:not(:placeholder-shown):not(:focus){border-color:var(--color-forest);background:var(--color-sage-100)}";

/** Fontes .ts/.tsx de src (sem testes). */
function fontes(dir = "src"): string[] {
  const out: string[] = [];
  for (const e of readdirSync(join(process.cwd(), dir), { withFileTypes: true })) {
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...fontes(p));
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.ts$/.test(e.name)) out.push(p);
  }
  return out;
}

/** O CSS fora de qualquer bloco @layer/@media (o texto que fica no nível de topo). */
function nivelDeTopo(cssComComentarios: string): string {
  // Os comentários saem antes: um "@layer" escrito num comentário não abre bloco nenhum.
  const css = fonteSemComentarios(cssComComentarios);
  let fora = "";
  let prof = 0;
  let dentroDeBloco = false;
  let i = 0;
  while (i < css.length) {
    if (prof === 0 && css[i] === "@") {
      // um at-rule de bloco (@layer x {, @media … {, @theme {) — salta-o inteiro
      const abre = css.indexOf("{", i);
      const pv = css.indexOf(";", i);
      if (abre !== -1 && (pv === -1 || abre < pv)) {
        dentroDeBloco = true;
        prof = 1;
        i = abre + 1;
        continue;
      }
    }
    if (dentroDeBloco) {
      if (css[i] === "{") prof++;
      else if (css[i] === "}") {
        prof--;
        if (prof === 0) dentroDeBloco = false;
      }
      i++;
      continue;
    }
    fora += css[i];
    i++;
  }
  return fora;
}

test("I1 a regra input vive UMA vez no CSS global, igual letra a letra à do assistente, fora de @layer", () => {
  const css = raiz(CSS);
  assert.equal(css.split(REGRA).length - 1, 1, "a regra, uma vez, no globals.css");
  // Fora de @layer: o <style> em linha também era CSS sem camada, que vence os utilitários do Tailwind — mantém-se.
  assert.ok(nivelDeTopo(css).includes(REGRA), "no nível de topo (sem @layer nem @media)");
  assert.equal((css.match(/(^|[\s,}])\.input\s*\{/g) ?? []).length, 1, "uma só declaração de .input");
});

test("I2 nenhum <style> em linha define .input (saem o do assistente e o dos documentos do admin)", () => {
  const comRegra = fontes().filter((f) => /<style[^>]*>[^<]*\.input\s*\{/.test(raiz(f)));
  assert.deepEqual(comRegra, []);
  for (const f of ["src/app/(dashboard)/dashboard/imoveis/novo/page.tsx", "src/app/(dashboard)/admin/documentos/admin-documentos-client.tsx"]) {
    assert.doesNotMatch(raiz(f), /\.input\{/, f);
  }
});

// ── Delta ORDEM-DUET-1915: a regra única presa em TODAS as folhas e estilos; o estilo em linha no campo, proibido ──

/** Ficheiros de src/, public/ e da raiz (configs) com a extensão dada. */
function ficheiros(re: RegExp, dir = "src"): string[] {
  const out: string[] = [];
  for (const e of readdirSync(join(process.cwd(), dir), { withFileTypes: true })) {
    if (e.name === "node_modules" || e.name.startsWith(".")) continue;
    const p = `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...ficheiros(re, p));
    else if (re.test(e.name)) out.push(p);
  }
  return out;
}
const configsDaRaiz = () => readdirSync(process.cwd()).filter((n) => /\.config\.(ts|js|mjs|cjs)$/.test(n));

/** Um seletor da classe input: ".input" (não ".input-x", nem "...input", nem "obj.input"), ou [class~="input"]-like. */
const SELETOR_INPUT = /(?<![\w.$-])\.input(?![\w-])|\[class[~*|^$]?=\s*["']?[^\]]*\binput\b/;

test("I4 nenhuma outra folha de estilo define .input: os módulos CSS, o public/ e as configs ficam sem ela", () => {
  const folhas = [...ficheiros(/\.(css|scss|sass|less)$/), ...ficheiros(/\.(css|scss)$/, "public")];
  assert.ok(folhas.includes(CSS), "o globals.css entra na varredura");
  assert.ok(folhas.length >= 4, "os módulos CSS entram na varredura");
  const comSeletor = folhas.filter((f) => f !== CSS && SELETOR_INPUT.test(fonteSemComentarios(raiz(f))));
  assert.deepEqual(comSeletor, [], "a regra do campo vive só no globals.css");
  // No próprio globals.css, fora da REGRA não sobra nenhum seletor da classe (nem um .input:disabled solto, nem uma
  // segunda cópia dentro de @layer/@media).
  const resto = fonteSemComentarios(raiz(CSS)).split(REGRA).join("");
  assert.doesNotMatch(resto, new RegExp(SELETOR_INPUT.source, "g"), "fora da regra única, o globals.css não toca em .input");
  const comConfig = configsDaRaiz().filter((f) => SELETOR_INPUT.test(fonteSemComentarios(raiz(f))));
  assert.deepEqual(comConfig, [], "nenhuma config (tailwind/postcss/next) cria a classe input");
});

test("I5 nenhuma fonte .ts/.tsx traz CSS da classe input (<style>, css`…`, dangerouslySetInnerHTML, string solta)", () => {
  // Um seletor .input seguido do seu bloco { antes de ; ou } — CSS escrito dentro do código, em qualquer forma.
  const CSS_NO_CODIGO = /(?<![\w.$-])\.input(?![\w-])[^;{}\n"'`]*\{/;
  const ATRIBUTO = /\[class[~*|^$]?=\s*\\?["']?[^\]]*\binput\b[^\]]*\][^;{}\n]*\{/;
  const comCss = fontes().filter((f) => {
    const c = fonteSemComentarios(raiz(f));
    return CSS_NO_CODIGO.test(c) || ATRIBUTO.test(c);
  });
  assert.deepEqual(comCss, []);
});

/** As tags de abertura JSX de uma fonte, com o texto inteiro (atributos com {} aninhadas e strings). */
function tagsJsx(src: string): { txt: string; linha: number }[] {
  const out: { txt: string; linha: number }[] = [];
  const re = /<([A-Za-z][\w.]*)\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length;
    let d = 0;
    let q: string | null = null;
    for (; i < src.length; i++) {
      const c = src[i];
      if (q) {
        if (c === q && src[i - 1] !== "\\") q = null;
        continue;
      }
      if (c === '"' || c === "'" || c === "`") q = c;
      else if (c === "{") d++;
      else if (c === "}") d--;
      else if (c === ">" && d === 0) break;
    }
    out.push({ txt: src.slice(m.index, i + 1), linha: src.slice(0, m.index).split("\n").length });
  }
  return out;
}

/** Os atributos de nível de topo da tag que são {…} espalhados ({...props}) — não um ...x dentro de um handler. */
function espalhaAtributos(tag: string): boolean {
  let d = 0;
  let q: string | null = null;
  for (let i = 0; i < tag.length; i++) {
    const c = tag[i];
    if (q) {
      if (c === q && tag[i - 1] !== "\\") q = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") q = c;
    else if (c === "{") {
      if (d === 0 && /^\{\s*\.\.\./.test(tag.slice(i))) return true;
      d++;
    } else if (c === "}") d--;
  }
  return false;
}

/** O valor do className da tag ("…", '…' ou {…}). */
function classeDaTag(tag: string): string | null {
  const i = tag.search(/\bclassName=/);
  if (i === -1) return null;
  const resto = tag.slice(i + "className=".length);
  if (resto[0] === '"' || resto[0] === "'") return resto.slice(0, resto.indexOf(resto[0], 1) + 1);
  if (resto[0] !== "{") return null;
  let d = 0;
  for (let j = 0; j < resto.length; j++) {
    if (resto[j] === "{") d++;
    else if (resto[j] === "}" && --d === 0) return resto.slice(0, j + 1);
  }
  return resto;
}
/** A classe input como PALAVRA dentro de uma string do className ("input mt-1", `input ${x}`, cn("input", …)) — não uma
 *  variável chamada input (className={input + …}), nem um ${input} interpolado. */
function temClasseInput(cl: string): boolean {
  const pedacos: string[] = [];
  for (const m of cl.matchAll(/"([^"]*)"|'([^']*)'|`([^`]*)`/g)) pedacos.push((m[1] ?? m[2] ?? m[3] ?? "").replace(/\$\{[^}]*\}/g, " "));
  return pedacos.some((p) => /(^|\s)input(\s|$)/.test(p));
}

test("I6 o elemento com a classe input não traz style em linha (nem props espalhadas que o possam trazer)", () => {
  const jsx = fontes().filter((f) => f.endsWith(".tsx"));
  let vistos = 0;
  const violacoes: string[] = [];
  for (const f of jsx) {
    for (const t of tagsJsx(fonteSemComentarios(raiz(f)))) {
      const cl = classeDaTag(t.txt);
      if (!cl || !temClasseInput(cl)) continue;
      vistos++;
      if (/\sstyle=/.test(t.txt)) violacoes.push(`${f}:${t.linha} style`);
      if (espalhaAtributos(t.txt)) violacoes.push(`${f}:${t.linha} {...}`);
    }
  }
  // Âncora: a varredura vê de facto os campos da casa (48 na main de hoje); se a leitura das tags se partir, falha aqui.
  assert.ok(vistos >= 40, `campos com a classe input vistos: ${vistos}`);
  assert.deepEqual(violacoes, [], "o estilo em linha no campo é uma definição paralela do campo");
});

test("I7 o campo de reais (classe input por omissão) não aceita nem passa style", () => {
  const c = fonteSemComentarios(raiz("src/components/ui/campo-reais.tsx"));
  assert.doesNotMatch(c, /\bstyle\b/);
  assert.doesNotMatch(c, /\{\s*\.\.\.(props|rest|resto|outros)\s*\}/);
});

test("I3 o campo de reais (fora do assistente) usa a classe da casa por omissão — a regra global apanha-o", () => {
  const c = fonteSemComentarios(raiz("src/components/ui/campo-reais.tsx"));
  assert.match(c, /className=\{className \?\? "input"\}/);
  // A folha global é carregada pelo layout raiz: vale em todas as telas, não só no assistente.
  assert.match(raiz("src/app/layout.tsx"), /import "\.\/globals\.css";/);
});

// ── Delta ORDEM-DUET-1941: os escapes da mordida da Pista 3 ─────────────────────────────────────────────────────────

/** Um seletor de CSS que toca a classe input, mesmo qualificado por elemento (select.input, textarea.input:focus). */
const SELETOR_INPUT_CSS = /\.input(?![\w-])/;
/** Qualquer seletor de atributo sobre class ([class], [class*=…], [class~="input"]): não há outro uso legítimo dele. */
const SELETOR_ATRIBUTO_CLASS = /\[\s*class\b/;
/** CSS da classe input escrito no código: o seletor (com ou sem elemento à frente) seguido do seu bloco, podendo o
 *  bloco abrir noutra linha. Não apanha obj.input) {, a.input && b { nem u.input : {}. */
const CSS_INPUT_NO_CODIGO = /\.input(?![\w-])(?:[^;{}()\n"'`=&|?:]|:(?!\s)|\([^()\n]*\))*\s*\{/;
const CSS_ATRIBUTO_NO_CODIGO = /\[\s*class\s*[~*|^$]?=?[^\]]*\](?:[^;{}()\n"'`=&|?:]|:(?!\s)|\([^()\n]*\))*\s*\{/;

/** Todas as folhas do repositório (fora de node_modules, .next, .git e saídas de teste). */
function folhasDoRepo(dir = "."): string[] {
  const out: string[] = [];
  for (const e of readdirSync(join(process.cwd(), dir), { withFileTypes: true })) {
    if (["node_modules", ".next", ".git", "test-results", "playwright-report", "coverage", "out"].includes(e.name)) continue;
    const p = dir === "." ? e.name : `${dir}/${e.name}`;
    if (e.isDirectory()) out.push(...folhasDoRepo(p));
    else if (/\.(css|scss|sass|less|styl|pcss)$/.test(e.name)) out.push(p);
  }
  return out;
}

test("I8 seletor qualificado por elemento: nenhuma folha nem fonte escreve select.input, textarea.input, input.input…", () => {
  const css = fonteSemComentarios(raiz(CSS));
  const resto = css.split(REGRA).join("");
  assert.doesNotMatch(resto, SELETOR_INPUT_CSS, "no globals.css, fora da regra única, nenhum seletor da classe");
  const folhas = folhasDoRepo().filter((f) => f !== CSS && SELETOR_INPUT_CSS.test(fonteSemComentarios(raiz(f))));
  assert.deepEqual(folhas, [], "nenhuma outra folha toca .input");
  const fontesComCss = fontes().filter((f) => CSS_INPUT_NO_CODIGO.test(fonteSemComentarios(raiz(f))));
  assert.deepEqual(fontesComCss, [], "nenhuma fonte traz CSS da classe, qualificado ou não");
});

test("I9 seletor de atributo: nenhuma folha nem fonte usa [class…] como seletor", () => {
  const folhas = folhasDoRepo().filter((f) => SELETOR_ATRIBUTO_CLASS.test(fonteSemComentarios(raiz(f))));
  assert.deepEqual(folhas, []);
  const comCss = fontes().filter((f) => CSS_ATRIBUTO_NO_CODIGO.test(fonteSemComentarios(raiz(f))));
  assert.deepEqual(comCss, []);
});

test("I10 segunda folha: a varredura cobre o repositório inteiro, o globals.css só importa o tailwindcss e as folhas importadas são as conhecidas", () => {
  const folhas = folhasDoRepo();
  assert.ok(folhas.includes(CSS) && folhas.length >= 4, `folhas vistas: ${folhas.length}`);
  // Uma segunda folha importada com a sua própria regra (@import, @plugin, @config…) entra pelo globals.css: só o tailwind.
  const imports = [...fonteSemComentarios(raiz(CSS)).matchAll(/@(import|plugin|config|source|reference)\b[^;]*;/g)].map((m) => m[0].trim());
  assert.deepEqual(imports, ['@import "tailwindcss";']);
  for (const f of folhas.filter((x) => x !== CSS)) {
    assert.doesNotMatch(fonteSemComentarios(raiz(f)), /@(import|plugin|config)\b/, `${f} não importa outra folha`);
  }
  // As folhas importadas pelo código: o globals.css (pelo layout), os módulos (varridos acima) e duas de bibliotecas de
  // mapa, sem .input nem [class] — uma folha nova de biblioteca pede revisão desta lista.
  const importadas = new Set<string>();
  for (const f of fontes()) {
    for (const m of fonteSemComentarios(raiz(f)).matchAll(/import\s+(?:[\w{}\s,*]+\s+from\s+)?["']([^"']+\.(?:css|scss|sass|less))["']/g)) {
      if (!/\.module\.(css|scss)$/.test(m[1])) importadas.add(m[1]);
    }
  }
  assert.deepEqual([...importadas].sort(), ["./globals.css", "leaflet/dist/leaflet.css", "mapbox-gl/dist/mapbox-gl.css"]);
  for (const lib of ["node_modules/leaflet/dist/leaflet.css", "node_modules/mapbox-gl/dist/mapbox-gl.css"]) {
    const c = raiz(lib);
    assert.doesNotMatch(c, SELETOR_INPUT_CSS, lib);
    assert.doesNotMatch(c, SELETOR_ATRIBUTO_CLASS, lib);
  }
  // Nem uma folha por <link rel="stylesheet"> numa tela.
  assert.deepEqual(fontes().filter((f) => /rel=["'{]+\s*["']?stylesheet/.test(raiz(f))), []);
});

test("I11 estilo em linha injetado como HTML: nenhum bloco <style> toca o campo, o HTML injetado é só <script> e nada cria folhas em execução", () => {
  const violacoes: string[] = [];
  for (const f of fontes()) {
    const c = fonteSemComentarios(raiz(f));
    for (const m of c.matchAll(/<style\b[\s\S]*?<\/style>/g)) {
      if (/\binput\b|\bselect\b|\btextarea\b|\[\s*class|\$\{/.test(m[0])) violacoes.push(`${f}: <style> que toca o campo ou é montado com \${…}`);
    }
    // Um <style> aberto e montado por partes (concatenação) também conta.
    if (/["'`]<style\b[^"'`]*["'`]\s*\+/.test(c)) violacoes.push(`${f}: <style> por concatenação`);
    for (const t of tagsJsx(c)) {
      if (/\bdangerouslySetInnerHTML=/.test(t.txt) && !/^<script\b/.test(t.txt)) violacoes.push(`${f}:${t.linha} HTML injetado fora de <script>`);
    }
    if (/createElement\(\s*["'`]style|\binsertRule\s*\(|adoptedStyleSheets|new\s+CSSStyleSheet|\.innerHTML\s*[+]?=\s*[^;]*<style/.test(c)) {
      violacoes.push(`${f}: folha criada em execução`);
    }
  }
  assert.deepEqual(violacoes, []);
});

/** Uma variante arbitrária que chega ao campo: [&…] com .input, input, select, textarea (também depois de _ ou >),
 *  [class…] ou um curinga (*),
 *  ou as variantes *: e **: (filhos e descendentes). */
const VARIANTE_QUE_CHEGA_AO_CAMPO =
  /(?:\[&(?:[^\[\]\s]|\[[^\]]*\])*?(?:(?<![A-Za-z0-9-])(?:input|select|textarea)(?![A-Za-z0-9-])|\*|\[\s*class)(?:[^\[\]\s]|\[[^\]]*\])*\]|(?<![\w\]-])\*{1,2}):(?:[\w-]+:)*!?/g;
/** As propriedades do campo da casa (altura, enchimento, letra, borda, canto, fundo, contorno). */
const PROPRIEDADE_DO_CAMPO = /^(?:min-h|max-h|h|size|p|px|py|pt|pb|pl|pr|ps|pe|text|leading|border|rounded|bg|outline|ring|shadow|appearance)(?:-|$)/;

test("I12 a variante arbitrária não repõe um campo compacto: nenhum [&_.input]:, [&_select]:, [&_*]:, *: ou **: com propriedade do campo", () => {
  const violacoes: string[] = [];
  for (const f of fontes()) {
    const c = fonteSemComentarios(raiz(f));
    for (const m of c.matchAll(VARIANTE_QUE_CHEGA_AO_CAMPO)) {
      const util = c.slice(m.index! + m[0].length).match(/^[\w\[\]\-./#%(),]+/)?.[0] ?? "";
      if (PROPRIEDADE_DO_CAMPO.test(util)) violacoes.push(`${f}: ${m[0]}${util}`);
    }
  }
  assert.deepEqual(violacoes, []);
  // Âncora: os usos de hoje ([&>*]:min-w-0, [&>*]:col-span-2) são vistos e não são propriedade do campo.
  const vistos = fontes().reduce((n, f) => n + [...fonteSemComentarios(raiz(f)).matchAll(VARIANTE_QUE_CHEGA_AO_CAMPO)].length, 0);
  assert.ok(vistos >= 10, `variantes que chegam ao campo vistas: ${vistos}`);
});

test("I13 os documentos do admin usam o campo da casa (ORDEM-DUET-1910): a classe input só com margem, sem campo compacto", () => {
  const f = "src/app/(dashboard)/admin/documentos/admin-documentos-client.tsx";
  const campos = tagsJsx(fonteSemComentarios(raiz(f))).filter((t) => {
    const cl = classeDaTag(t.txt);
    return cl && temClasseInput(cl);
  });
  assert.ok(campos.length >= 2, "o select e o texto do motivo da recusa");
  for (const t of campos) {
    const cl = classeDaTag(t.txt)!;
    assert.match(cl, /^"input(?: m[trblxy]?-\d+)*"$/, `${f}:${t.linha} ${cl}`);
    assert.doesNotMatch(t.txt, /\sstyle=/);
  }
});

/* I14 (ORDEM-DUET-1949) — o elemento do campo (input, select, textarea) como sujeito de qualquer seletor, em qualquer
   folha ou CSS escrito no código, não traz propriedade do campo. As regras que já existem ficam congeladas letra a
   letra (folha | seletor | declarações): mudar uma delas, ou acrescentar outra, faz a trava falhar. */

/** O corpo sem as regras aninhadas (&:hover {…}, input {…}): ficam as declarações desta regra. */
function tirarBlocos(corpo: string): string {
  let fora = "";
  let prof = 0;
  let ini = 0;
  for (let k = 0; k < corpo.length; k++) {
    if (corpo[k] === "{") {
      if (prof === 0) fora += corpo.slice(ini, corpo.lastIndexOf(";", k) + 1);
      prof++;
    } else if (corpo[k] === "}") {
      prof--;
      if (prof === 0) ini = k + 1;
    }
  }
  return prof === 0 ? fora + corpo.slice(ini) : fora;
}

/** Parte um seletor pelas vírgulas e pelos combinadores do nível de topo (fora de () e []). */
function partirNoTopo(s: string, sep: RegExp): string[] {
  const partes: string[] = [];
  let prof = 0;
  let atual = "";
  for (const ch of s) {
    if (ch === "(" || ch === "[") prof++;
    else if (ch === ")" || ch === "]") prof--;
    if (prof === 0 && sep.test(ch)) {
      partes.push(atual);
      atual = "";
    } else atual += ch;
  }
  partes.push(atual);
  return partes.map((p) => p.trim()).filter(Boolean);
}
/** O elemento do campo escrito como tipo (não .input, #select, data-input, input-x, [type=input]). */
const ELEMENTO_DO_CAMPO = /(?<![\w.#$-])(?:input|select|textarea)(?![\w-])/i;
/** O sujeito do seletor é o último composto; :not() e :has() não o fazem campo, [atributo] não conta como tipo.
 *  Um :is()/:where()/:matches()/:-webkit-any() no sujeito conta pelo que lista. O & aninhado conta pelo pai. */
function sujeitoEhCampo(seletor: string, pai = ""): boolean {
  return partirNoTopo(seletor, /,/).some((s) => {
    const compostos = partirNoTopo(s.replace(/\s*([>+~])\s*/g, " "), /\s/);
    let sujeito = compostos[compostos.length - 1] ?? "";
    if (sujeito.includes("&") && pai) return sujeitoEhCampo(pai) || sujeitoEhCampo(sujeito.replace(/&/g, ""));
    let antes;
    do {
      antes = sujeito;
      sujeito = sujeito.replace(/\[[^\[\]]*\]/g, "").replace(/:(?:not|has)\((?:[^()]|\([^()]*\))*\)/gi, "");
    } while (sujeito !== antes);
    return ELEMENTO_DO_CAMPO.test(sujeito) || sujeitoUniversal(sujeito);
  });
}
/** I14c (família E4): o sujeito (já sem [atributo], :not() e :has()) apanha qualquer elemento — o campo incluído — quando é
 *  o universal (*) ou só pseudo-classes (:first-child, :focus, :is(*)). Um :is()/:where() conta pelo que lista; :root e
 *  :host nunca são um campo; só pseudo-elemento (::selection) não é sujeito de elemento. */
function sujeitoUniversal(sujeito: string): boolean {
  const LISTA = /:(?:is|where|matches|-webkit-any)\(((?:[^()]|\([^()]*\))*)\)/gi;
  for (const m of sujeito.matchAll(LISTA)) if (sujeitoEhCampo(m[1])) return true;
  const resto = sujeito.replace(LISTA, "");
  const pseudoClasse = /(?:^|[^:]):(?!root\b|host\b)[\w-]+/i.test(resto);
  const base = resto.replace(/::?[\w-]+(?:\((?:[^()]|\([^()]*\))*\))?/g, "");
  return base === "*" || base === "*|*" || (base === "" && pseudoClasse);
}
/** As propriedades do campo em CSS (altura, enchimento, letra, borda, canto, fundo, contorno, sombra, aparência). */
const PROPRIEDADE_CSS_DO_CAMPO =
  /^(?:-webkit-|-moz-)?(?:min-height|max-height|height|block-size|min-block-size|max-block-size|padding|font|line-height|border|background|outline|box-shadow|appearance)(?:-|$)/i;
function propriedadesDoCampo(corpo: string): string[] {
  const achadas: string[] = [];
  for (const d of corpo.split(";")) {
    const t = d.trim();
    const apply = t.match(/^@apply\s+(.+)$/);
    if (apply) {
      for (const u of apply[1].split(/\s+/)) {
        const util = u.replace(/^!|!$/g, "").split(":").pop() ?? "";
        if (PROPRIEDADE_DO_CAMPO.test(util)) achadas.push(`@apply ${u}`);
      }
      continue;
    }
    const prop = t.match(/^([-\w]+)\s*:/)?.[1];
    if (prop && PROPRIEDADE_CSS_DO_CAMPO.test(prop)) achadas.push(prop);
  }
  return achadas;
}
const normalizar = (s: string) => s.replace(/\s+/g, " ").replace(/\s*([,:;{}>+~])\s*/g, "$1").replace(/;$/, "").trim();

/** As regras de hoje com o campo como sujeito e propriedade do campo — congeladas. */
const REGRAS_DO_CAMPO_CONHECIDAS = [
  "src/app/globals.css | a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible,[tabindex]:focus-visible | outline:2px solid var(--color-blue-500);outline-offset:2px",
  "src/app/globals.css | input,select,textarea,button | font-family:inherit",
  "src/app/globals.css | input.foco-na-barra:focus-visible | outline:none",
  "src/app/globals.css | input,select,textarea | font-size:16px !important",
  "src/app/globals.css | html[data-app] input,html[data-app] select,html[data-app] textarea | font-size:16px !important",
  'src/app/globals.css | input[type="date"] | -webkit-appearance:none;appearance:none;min-width:0;max-width:100%;box-sizing:border-box',
  'src/app/globals.css | input[type="date"]::-webkit-date-and-time-value | text-align:left;min-height:1.5em',
  "src/components/financeiro/financeiro.module.css | .field input | width:100%;border:1px solid var(--line);border-radius:10px;padding:10px 12px;font-size:15px;color:var(--ink);outline:none;background:#fff;font-variant-numeric:tabular-nums",
  "src/components/financeiro/financeiro.module.css | .field input:focus | border-color:var(--sage)",
  'src/components/financeiro/financeiro.module.css | .slider input[type="range"]:focus-visible | outline:2px solid var(--sage);outline-offset:4px',
  "src/components/financeiro/financeiro.module.css | .linhaTopo input | width:18px;height:18px;accent-color:var(--forest);flex:none",
  "src/components/financeiro/financeiro.module.css | .campo input | width:100%;min-width:0;border:1px solid var(--line);border-radius:8px;padding:7px 8px;font-size:15px;color:var(--ink);background:#fff;font-variant-numeric:tabular-nums",
  "src/components/financeiro/financeiro.module.css | .campo input:focus | outline:2px solid var(--sage);outline-offset:1px",
  'src/components/modelo-negocio/modelo-negocio.module.css | .slider input[type="range"]:focus-visible | outline:2px solid var(--sage);outline-offset:4px',
].map((r) => r.split(" | ").map(normalizar).join(" | "));

/** As regras com o campo como sujeito e propriedade do campo num texto CSS (folha, <style>, css`…`). */
function regrasDoCampo(css: string): { chave: string; props: string[] }[] {
  const out: { chave: string; props: string[] }[] = [];
  const visitar = (texto: string, pai: string) => {
    let i = 0;
    let ini = 0;
    while (i < texto.length) {
      if (texto[i] === "{") {
        const sel = texto.slice(ini, i).trim();
        let prof = 1;
        let j = i + 1;
        while (j < texto.length && prof > 0) {
          if (texto[j] === "{") prof++;
          else if (texto[j] === "}") prof--;
          j++;
        }
        const corpo = texto.slice(i + 1, j - 1);
        const ehAt = sel.startsWith("@");
        if (corpo.includes("{")) visitar(corpo, ehAt ? pai : sel);
        if (!ehAt && sujeitoEhCampo(sel, pai)) {
          const decl = tirarBlocos(corpo);
          const props = propriedadesDoCampo(decl);
          if (props.length) out.push({ chave: `${normalizar(sel)} | ${normalizar(decl)}`, props });
        }
        i = j;
        ini = j;
        continue;
      }
      if (texto[i] === ";" || texto[i] === "}") ini = i + 1;
      i++;
    }
  };
  visitar(css, "");
  return out;
}

test("I14 o elemento do campo como sujeito de qualquer seletor, em qualquer folha, não traz propriedade do campo (fora das regras de hoje, congeladas)", () => {
  const achadas: string[] = [];
  for (const f of folhasDoRepo()) {
    for (const r of regrasDoCampo(fonteSemComentarios(raiz(f)))) achadas.push(`${f} | ${r.chave}`);
  }
  const novas = achadas.filter((a) => !REGRAS_DO_CAMPO_CONHECIDAS.includes(a));
  assert.deepEqual(novas, [], "regra nova (ou mudada) com o campo como sujeito e propriedade do campo");
  // Âncora: as congeladas continuam a ser vistas — o analisador não ficou cego.
  assert.deepEqual(REGRAS_DO_CAMPO_CONHECIDAS.filter((r) => !achadas.includes(r)), [], "regra congelada que deixou de ser vista");

  // O mesmo para CSS escrito no código: blocos <style>, css`…`/styled e strings com seletor e bloco.
  const noCodigo: string[] = [];
  for (const f of fontes()) {
    const c = fonteSemComentarios(raiz(f));
    const trechos = [
      ...[...c.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]),
      ...[...c.matchAll(/`([^`]*)`/g)].map((m) => m[1]),
      ...[...c.matchAll(/"((?:[^"\\\n]|\\.)*)"|'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1] ?? m[2]),
    ];
    for (const t of trechos) {
      if (!t.includes("{") || !ELEMENTO_DO_CAMPO.test(t)) continue;
      for (const r of regrasDoCampo(t.replace(/\$\{[^}]*\}/g, "x"))) noCodigo.push(`${f} | ${r.chave}`);
    }
  }
  assert.deepEqual(noCodigo, [], "CSS no código com o campo como sujeito e propriedade do campo");
});

test("I14b o analisador do sujeito: apanha as formas do campo e deixa passar o que não o faz sujeito", () => {
  const apanha = [
    "select{min-height:2rem}",
    "input{padding:0}",
    "textarea{border:0}",
    "form input{border:1px solid}",
    ".x > select{height:2rem}",
    'input[type="text"]{font-size:12px}',
    "textarea:focus{outline:none}",
    ":where(select){padding:0}",
    ":is(input, .y){background:red}",
    "@media (max-width:640px){select{min-height:2rem}}",
    "@layer base{input{border-radius:0}}",
    ".campo{& input{padding:2px}}",
    "select{@apply h-8 px-2}",
    "INPUT{border-width:1px}",
    "label, select{box-shadow:none}",
    "input::placeholder{font-size:10px}",
  ];
  for (const css of apanha) assert.ok(regrasDoCampo(css).length > 0, `devia apanhar: ${css}`);
  const passa = [
    "select{width:100%}",
    "input{accent-color:red}",
    ".input-x{padding:0}",
    "input + label{padding:0}",
    ":has(input){border:0}",
    "div:not(select){padding:0}",
    "[data-input]{border:0}",
    "#select{height:2rem}",
    "select ~ span{font-size:10px}",
  ];
  for (const css of passa) assert.deepEqual(regrasDoCampo(css), [], `não devia apanhar: ${css}`);
});

/* I14c (ORDEM-DUET-1973, família E4 da mordida) — um sujeito universal (*) ou feito só de pseudo-classes (:first-child,
   :is(*)) também apanha o campo: conta como o próprio campo. Ficam de fora :root e :host (nunca são um campo), um sujeito
   só de pseudo-elemento (::selection) e um :is()/:where() que só lista o que não é campo. */
test("I14c sujeito universal ou só de pseudo-classe conta como o campo (as quatro formas E4); :root, ::selection e :is(.y) passam", () => {
  const apanha = [
    ".campo *{padding:0}", // E4: o universal dentro do campo
    ".campo > :first-child{height:2rem}", // E4: o primeiro filho do campo
    "form *{border:0}", // E4: o universal dentro do formulário
    ":is(*){font-size:12px}", // E4: o is com universal
    "*{outline:none}",
    "form :focus{box-shadow:none}",
    ".campo{& *{padding:2px}}",
    ":where(*, .y){background:red}",
    "*::placeholder{font-size:10px}",
  ];
  for (const css of apanha) assert.ok(regrasDoCampo(css).length > 0, `devia apanhar: ${css}`);
  const passa = [
    ":root{font-family:sans-serif}",
    ":host{font-size:16px}",
    "::selection{background:yellow}",
    ":is(.y){padding:0}",
    ".x:hover{padding:0}",
    "*{box-sizing:border-box}",
    ".campo > :first-child{width:100%}",
  ];
  for (const css of passa) assert.deepEqual(regrasDoCampo(css), [], `não devia apanhar: ${css}`);
});
