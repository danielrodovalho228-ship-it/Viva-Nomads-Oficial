/* Roda: node --test src/lib/estilo/verde-quando-vazio.test.ts
  Varredura do verde (ORDEM-DUET-1979, ponto 5; delta próprio a seguir ao 4407). O estado "preenchido" do campo da casa
  (globals.css: `.input:not(:placeholder-shown):not(:focus)` → borda e fundo verdes) lê :placeholder-shown. Um campo da
  casa SEM placeholder nunca mostra o placeholder, por isso fica verde vazio, como se estivesse preenchido. A K5 do 4407
  prendeu as telas dele; esta trava varre o repositório inteiro, para o defeito não voltar noutra tela: todo <input> e
  <textarea> com a classe "input" (escrita no atributo, dentro de cn()/template, ou numa constante do mesmo ficheiro) tem
  placeholder — o texto de exemplo, ou o espaço em branco da K5 (placeholder=" ").
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const RAIZ = process.cwd();
const NAO_TEXTO = /\stype=["{]?["']?(?:checkbox|radio|hidden|file|range|color|submit|button|reset|image)\b/;
const TOKEN_INPUT = /(?<![\w:-])input(?![\w-])/;

function arquivos(dir: string, out: string[] = []): string[] {
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) arquivos(p, out);
    else if (p.endsWith(".tsx") && !p.endsWith(".test.tsx")) out.push(p);
  }
  return out;
}

type Tag = { nome: string; txt: string; linha: number };

/** As tags JSX que abrem com <input ou <textarea, até ao `>` fora de chaves e de aspas. */
export function tagsDeCampo(fonte: string): Tag[] {
  const out: Tag[] = [];
  for (const m of fonte.matchAll(/<(input|textarea)(?=[\s/>])/g)) {
    let i = m.index! + m[0].length;
    let prof = 0;
    let aspa: string | null = null;
    for (; i < fonte.length; i++) {
      const c = fonte[i];
      if (aspa) {
        if (c === aspa) aspa = null;
      } else if (c === '"' || c === "'" || c === "`") aspa = c;
      else if (c === "{") prof++;
      else if (c === "}") prof--;
      else if (c === ">" && prof === 0) break;
    }
    out.push({ nome: m[1], txt: fonte.slice(m.index!, i + 1), linha: fonte.slice(0, m.index!).split("\n").length });
  }
  return out;
}

/** O valor de className da tag, com as constantes do mesmo ficheiro (const X = "…" | cn(…) | `…`) expandidas. */
export function classeDaTag(tag: string, fonte: string): string {
  const m = tag.match(/\sclassName=(?:"([^"]*)"|\{([\s\S]*)\})/);
  if (!m) return "";
  if (m[1] !== undefined) return `"${m[1]}"`;
  let expr = m[2];
  for (const id of new Set(expr.match(/\b[A-Za-z_]\w*\b/g) ?? [])) {
    const def = fonte.match(new RegExp(`\\bconst\\s+${id}\\s*=\\s*([^;\\n]+)`));
    if (def) expr += " " + def[1];
  }
  return expr;
}

export function campoDaCasaSemPlaceholder(tag: string, fonte: string): boolean {
  if (NAO_TEXTO.test(tag)) return false;
  // Só os literais de texto contam (o nome de uma variável, como `input`, não é a classe).
  const literais = (classeDaTag(tag, fonte).match(/"[^"]*"|'[^']*'|`[^`]*`/g) ?? []).join(" ").replace(/\$\{[^}]*\}/g, " ");
  if (!TOKEN_INPUT.test(literais)) return false;
  return !/\splaceholder[=\s{]/.test(tag);
}

test("V0 o detetor: classe escrita, cn(), template e constante do ficheiro; checkbox e classe input-* não contam", () => {
  const f = (tag: string, fonte = "") => campoDaCasaSemPlaceholder(tag, fonte || tag);
  assert.equal(f('<input className="input" />'), true);
  assert.equal(f('<input className="input" placeholder=" " />'), false);
  assert.equal(f('<textarea className={cn("input min-h-24", x)} />'), true);
  assert.equal(f("<input className={`input ${a}`} />"), true);
  assert.equal(f("<input className={campo} />", 'const campo = "input w-full";\n<input className={campo} />'), true);
  assert.equal(f("<input className={campo} />", 'const campo = "rounded border";\n<input className={campo} />'), false);
  assert.equal(f('<input type="checkbox" className="input" />'), false);
  assert.equal(f('<input className="input-sm" />'), false);
  assert.equal(f('<input className="focus:input" />'), false);
  assert.equal(f('<input className="input" placeholder={exemplo} />'), false);
  // A constante chama-se input mas a classe é escrita à mão: não é o campo da casa.
  assert.equal(f("<input className={input + x} />", 'const input = "rounded-lg border";\n<input className={input + x} />'), false);
});

// ORDEM-DUET-2078 (fugitivos W7 e W15 do 4417): com o marcador INDEFINIDO o detetor via o atributo escrito, mas o React
// não desenha `placeholder` quando o valor é undefined — a página saía sem ele e o campo ficava verde vazio. Conta agora o
// VALOR: só vale um placeholder que é texto em todos os caminhos (literal, `x ?? "…"`, `x || "…"`, ternário com os dois
// ramos texto, ou uma constante do mesmo ficheiro que é texto). Um nome que o ficheiro não prova ser texto (a prop
// `placeholder`, uma variável, uma chamada) não vale.
test("V3 o detetor lê o valor do placeholder: o indefinido não vale (W7, W15)", () => {
  const f = (tag: string, fonte = "") => campoDaCasaSemPlaceholder(tag, fonte || tag);
  // W7: o atributo escrito com o valor indefinido.
  assert.equal(f('<input className="input" placeholder={undefined} />'), true, "placeholder={undefined}");
  assert.equal(f('<input className="input" placeholder={void 0} />'), true, "placeholder={void 0}");
  assert.equal(f('<input className="input" placeholder />'), true, "placeholder sem valor (true)");
  // W15: o valor vem de fora (a prop do componente) sem o espaço por omissão.
  assert.equal(f('<input className="input" placeholder={placeholder} />'), true, "placeholder={placeholder}");
  assert.equal(f('<input className="input" placeholder={props.placeholder} />'), true, "placeholder={props.placeholder}");
  assert.equal(f('<input className="input" placeholder={dica()} />'), true, "uma chamada");
  assert.equal(f('<input className="input" placeholder={x || undefined} />'), true, "x || undefined");
  assert.equal(f('<input className="input" placeholder={ok ? "a" : undefined} />'), true, "um ramo indefinido");
  assert.equal(f("<input className=\"input\" placeholder={P} />", 'const P = undefined;\n<input className="input" placeholder={P} />'), true, "constante indefinida");
  assert.equal(f("<input className=\"input\" placeholder={P} />", 'let P = "a";\n<input className="input" placeholder={P} />'), true, "let pode mudar");
  // Os que são texto em todos os caminhos continuam a valer.
  assert.equal(f('<input className="input" placeholder=" " />'), false);
  assert.equal(f("<input className=\"input\" placeholder='Ex.: 3' />"), false);
  assert.equal(f('<input className="input" placeholder={" "} />'), false);
  assert.equal(f("<input className=\"input\" placeholder={`Ex.: ${n}`} />"), false);
  assert.equal(f('<input className="input" placeholder={placeholder ?? " "} />'), false);
  assert.equal(f('<input className="input" placeholder={(placeholder ?? " ")} />'), false);
  assert.equal(f('<input className="input" placeholder={dica || "Ex.: 3"} />'), false);
  assert.equal(f('<textarea className="input" placeholder={\n  motivo === "outro"\n    ? "Descreva."\n    : "Opcional."\n} />'), false);
  assert.equal(f("<input className=\"input\" placeholder={P} />", 'export const P = "Bloco";\n<input className="input" placeholder={P} />'), false);
});

test("V1 nenhum campo da casa sem placeholder em todo o src/ (o vazio não pode parecer preenchido)", () => {
  const falhas: string[] = [];
  for (const p of arquivos(join(RAIZ, "src"))) {
    const fonte = fonteSemComentarios(readFileSync(p, "utf8"));
    const original = readFileSync(p, "utf8");
    for (const t of tagsDeCampo(fonte)) {
      // A linha é a do ficheiro como está escrito (sem comentários as linhas deslocam-se).
      const i = original.indexOf(t.txt);
      const linha = i >= 0 ? original.slice(0, i).split("\n").length : t.linha;
      if (campoDaCasaSemPlaceholder(t.txt, fonte)) falhas.push(`${relative(RAIZ, p)}:${linha} <${t.nome}>`);
    }
  }
  assert.deepEqual(falhas, [], `campos da casa sem placeholder (ficam verdes vazios):\n${falhas.join("\n")}`);
});

test("V2 a regra que motiva a trava continua a ler :placeholder-shown (se mudar, a trava muda com ela)", () => {
  const css = readFileSync(join(RAIZ, "src/app/globals.css"), "utf8");
  assert.match(css, /\.input:not\(:placeholder-shown\):not\(:focus\)\{border-color:var\(--color-forest\);background:var\(--color-sage-100\)\}/);
});
