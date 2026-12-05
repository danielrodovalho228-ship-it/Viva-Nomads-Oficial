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
