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
  const css = cssComComentarios.replace(/\/\*[\s\S]*?\*\//g, "");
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

test("I3 o campo de reais (fora do assistente) usa a classe da casa por omissão — a regra global apanha-o", () => {
  const c = fonteSemComentarios(raiz("src/components/ui/campo-reais.tsx"));
  assert.match(c, /className=\{className \?\? "input"\}/);
  // A folha global é carregada pelo layout raiz: vale em todas as telas, não só no assistente.
  assert.match(raiz("src/app/layout.tsx"), /import "\.\/globals\.css";/);
});
