/* Roda: node --test src/lib/e1333b-campo-da-casa-telas.test.ts
  E1333, a perna das telas (ORDEM-DUET-1977, Dúvidas 3 e 4 do 4372 julgadas): a regra global da classe "input" (o campo da
  casa) não chega a um campo que traz a sua própria classe escrita à mão. Aqui as telas trocam essa classe pela da casa:
    - a edição do imóvel inteira (texto, número, data, reais e as duas caixas de texto);
    - os campos de reais dos contratos (registar pagamento), dos reembolsos e do simulador (o pedido novo fica nas Dúvidas).
  Prova: cada campo destas telas traz a classe "input" e nenhuma classe de campo escrita à mão (borda, canto, enchimento,
  altura, fundo, contorno); e nenhum fica dentro de uma caixa com borda (o campo é a caixa).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));

const EDITAR = "src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx";
const REAIS = [
  ["src/app/(dashboard)/dashboard/contratos/contratos-client.tsx", 2],
  ["src/app/(dashboard)/dashboard/reembolsos/page.tsx", 1],
  ["src/components/simulador/ui.tsx", 1],
] as const;
/** O simulador inteiro (ORDEM-DUET-1979, Dúvida 3 do 4407): os números que não são reais também são o campo da casa. */
const SIMULADOR = ["src/components/simulador/ui.tsx", "src/app/(dashboard)/dashboard/simulador/page.tsx"] as const;
/* O pedido novo (src/app/(public)/pedidos/novo/page.tsx) fica de fora: o formulário tem o seu sistema de 48 px para todos
   os campos e botões (prompt 12, preso pela t188). Trocar só os dois campos de reais parte esse sistema (56 ≠ 48), e trocar
   o formulário inteiro mexe nos botões de escolha e no seletor de pessoas. Vai às Dúvidas do PR. */

type Tag = { nome: string; txt: string; ini: number; linha: number };

/** As tags JSX que abrem com um destes nomes, até ao `>` fora de chaves e de aspas. */
function tags(fonte: string, nomes: readonly string[]): Tag[] {
  const out: Tag[] = [];
  const re = new RegExp(`<(${nomes.join("|")})(?=[\\s/>])`, "g");
  for (const m of fonte.matchAll(re)) {
    let prof = 0;
    let aspa: string | null = null;
    let k = m.index! + m[0].length;
    for (; k < fonte.length; k++) {
      const c = fonte[k];
      if (aspa) {
        if (c === aspa && fonte[k - 1] !== "\\") aspa = null;
      } else if (c === '"' || c === "'" || c === "`") aspa = c;
      else if (c === "{") prof++;
      else if (c === "}") prof--;
      else if (c === ">" && prof === 0) break;
    }
    out.push({ nome: m[1], txt: fonte.slice(m.index!, k + 1), ini: m.index!, linha: fonte.slice(0, m.index!).split("\n").length });
  }
  return out;
}

/** O valor do atributo className (a string, ou a expressão entre chaves), ou null. */
function classe(txt: string): string | null {
  const i = txt.search(/\sclassName=/);
  if (i < 0) return null;
  let k = txt.indexOf("=", i) + 1;
  if (txt[k] === '"') return txt.slice(k, txt.indexOf('"', k + 1) + 1);
  let prof = 0;
  const ini = k;
  for (; k < txt.length; k++) {
    if (txt[k] === "{") prof++;
    else if (txt[k] === "}" && --prof === 0) break;
  }
  return txt.slice(ini, k + 1);
}

/** As palavras das strings dentro do className. */
function palavras(cl: string): string[] {
  return [...cl.matchAll(/"([^"]*)"|'([^']*)'|`([^`]*)`/g)].flatMap((m) => (m[1] ?? m[2] ?? m[3]).split(/\s+/)).filter(Boolean);
}

/** Classe de campo escrita à mão: borda, canto, enchimento, altura, fundo, contorno, anel, sombra, letra do campo. */
const A_MAO = /^(?:(?:hover|focus|focus-visible|focus-within):)?(?:rounded(?:-.+)?|border(?:-.+)?|p[xytrbl]?-.+|h-.+|min-h-.+|bg-.+|outline(?:-.+)?|ring(?:-.+)?|shadow(?:-.+)?|text-(?:xs|sm|base|lg))$/;
/** O que pode acompanhar a classe da casa: margem, largura mínima, flex, a cor do texto (texto vazio em cinza) e o peso
    normal (o campo dentro de um rótulo em negrito não herda o negrito). */
const PERMITIDA = /^(?:input|m[trblxy]?-.+|min-w-0|w-full|flex-1|text-muted|text-ink|font-normal)$/;

function campoDaCasa(f: string, t: Tag, semClasseOk: boolean): void {
  const cl = classe(t.txt);
  if (cl === null) {
    assert.ok(semClasseOk, `${f}:${t.linha} <${t.nome}> sem className`);
    return;
  }
  const p = palavras(cl);
  assert.ok(p.includes("input"), `${f}:${t.linha} <${t.nome}> sem a classe da casa: ${cl}`);
  const mao = p.filter((w) => A_MAO.test(w));
  assert.deepEqual(mao, [], `${f}:${t.linha} <${t.nome}> com classe de campo à mão: ${cl}`);
  const outras = p.filter((w) => !PERMITIDA.test(w));
  assert.deepEqual(outras, [], `${f}:${t.linha} <${t.nome}> com classe fora da lista: ${cl}`);
  assert.doesNotMatch(cl, /\?\s*"[^"]*(?:border|rounded|bg-)|&&\s*"[^"]*(?:border|rounded|bg-)/, `${f}:${t.linha} classe condicional de campo`);
}

/** As <div> abertas (ainda sem </div>) antes de `pos`: as caixas à volta do campo. */
function divsAbertas(fonte: string, pos: number): string[] {
  const pilha: string[] = [];
  for (const m of fonte.slice(0, pos).matchAll(/<div\b[^>]*?(\/)?>|<\/div>/g)) {
    if (m[0] === "</div>") pilha.pop();
    else if (!m[1]) pilha.push(m[0]);
  }
  return pilha;
}
/** Caixa à volta: borda nos quatro lados (`border`, `border-2`); `border-t` e a cor da borda sozinha são traço de secção. */
const CAIXA = /(?:^|[\s"'`])(?:border|border-2)(?=[\s"'`]|$)/;

const CAMPOS = ["input", "textarea", "select", "DateFieldBR", "CampoReais"];
const NAO_CAMPO = /\stype="(?:checkbox|radio|hidden|file|range)"/;

test("K1 a edição do imóvel: todo campo (texto, número, data, reais, caixas de texto) traz a classe da casa, nada à mão", () => {
  const fonte = ler(EDITAR);
  const campos = tags(fonte, CAMPOS).filter((t) => !NAO_CAMPO.test(t.txt));
  assert.ok(campos.length >= 10, `os campos da edição: ${campos.length}`);
  for (const t of campos) campoDaCasa(EDITAR, t, false);
});

test("K2 os campos de reais dos contratos e dos reembolsos e o simulador inteiro trazem a classe da casa", () => {
  for (const [f, n] of REAIS) {
    const fonte = ler(f);
    const reais = tags(fonte, ["CampoReais"]);
    assert.equal(reais.length, n, `${f}: ${n} campo(s) de reais`);
    for (const t of reais) campoDaCasa(f, t, true);
  }
  // O simulador inteiro (ORDEM-DUET-1979): todo campo, de reais ou não, é o da casa; o deslizador (range) não é campo.
  for (const f of SIMULADOR) {
    for (const t of tags(ler(f), CAMPOS).filter((t) => !NAO_CAMPO.test(t.txt))) campoDaCasa(f, t, t.nome === "CampoReais");
  }
  assert.ok(tags(ler(SIMULADOR[0]), ["input"]).length >= 1, "o número do simulador (NumInput) existe");
});

test("K3 nenhum destes campos fica dentro de uma caixa com borda (o campo é a caixa)", () => {
  for (const f of [EDITAR, ...REAIS.map(([f]) => f), ...SIMULADOR]) {
    const fonte = ler(f);
    const nomes = f === EDITAR || (SIMULADOR as readonly string[]).includes(f) ? CAMPOS : ["CampoReais"];
    for (const t of tags(fonte, nomes).filter((t) => !NAO_CAMPO.test(t.txt))) {
      // A <div> mais próxima à volta do campo: um cartão de bloco mais acima (com o seu enchimento) não é a caixa do campo.
      const pai = divsAbertas(fonte, t.ini).at(-1) ?? "";
      assert.doesNotMatch(classe(pai) ?? "", CAIXA, `${f}:${t.linha} <${t.nome}> dentro de uma caixa com borda: ${pai}`);
    }
  }
});

test("K4 o analisador: apanha a classe à mão e a falta da classe da casa; deixa passar a casa com margem", () => {
  const ok = tags('<input value={v} className="input mt-1" onChange={(e) => f(e)} />', ["input"])[0];
  campoDaCasa("x", ok, false);
  const mao = tags('<input className="w-full rounded-xl border border-sage-200 px-3 py-3" />', ["input"])[0];
  assert.throws(() => campoDaCasa("x", mao, false));
  const misto = tags('<input className="input h-11" />', ["input"])[0];
  assert.throws(() => campoDaCasa("x", misto, false));
  const cond = tags('<textarea className={cn("input", erro ? "border-amber-300" : "")} />', ["textarea"])[0];
  assert.throws(() => campoDaCasa("x", cond, false));
  const semClasse = tags("<CampoReais value={v} />", ["CampoReais"])[0];
  campoDaCasa("x", semClasse, true);
  assert.throws(() => campoDaCasa("x", semClasse, false));
  const html = '<div className="rounded-xl border"><span/></div><div className="relative">';
  assert.deepEqual(divsAbertas(html, html.length), ['<div className="relative">']);
  assert.match('"flex items-center rounded-xl border border-sage-200"', CAIXA);
  assert.doesNotMatch('"border-t border-sage-200 px-4 py-4"', CAIXA);
});

test("K5 o campo vazio não parece preenchido: o estado 'preenchido' da casa lê :placeholder-shown, por isso todo campo da casa tem placeholder", () => {
  // Na sonda do laboratório (390 e 1280), os campos de reais vazios do simulador e a instrução de saída vazia apareciam
  // verdes, como preenchidos: sem placeholder, :not(:placeholder-shown) vale sempre.
  const reais = readFileSync(join(process.cwd(), "src/components/ui/campo-reais.tsx"), "utf8");
  assert.match(reais, /placeholder=\{placeholder \?\? " "\}/, "o campo de reais tem sempre placeholder (um espaço quando ninguém dá um)");
  for (const f of [EDITAR, ...SIMULADOR]) {
    for (const t of tags(ler(f), ["input", "textarea"]).filter((t) => !NAO_CAMPO.test(t.txt))) {
      assert.match(t.txt, /\splaceholder=/, `${f}:${t.linha} <${t.nome}> da casa sem placeholder`);
    }
  }
});

test("K6 (ORDEM-DUET-1988) a K3 sobe aos antepassados até ao contentor do formulário, de qualquer tipo, e vê anel, contorno e sombra", () => {
  const achar = (html: string) => caixasAVolta(html, CAMPOS);
  // G5: anel à volta do campo (o Título da edição).
  assert.equal(achar('<div className="grid gap-3"><div className="rounded-xl ring-1 ring-sage-200"><input className="input" placeholder=" " /></div><input className="input" placeholder=" " /></div>').length, 1, "G5 anel");
  // G6: invólucro de texto com borda arredondada (o número do simulador com a unidade ao lado), numa <span>.
  assert.equal(achar('<section className="rounded-xl border p-4"><span className="flex rounded-full border px-2"><input className="input" placeholder=" " /> meses</span></section>').length, 1, "G6 span com borda");
  // G7: o rótulo à volta com borda.
  assert.equal(achar('<div><label className="block rounded-lg border p-2">Título<input className="input" placeholder=" " /></label><textarea className="input" placeholder=" " /></div>').length, 1, "G7 rótulo");
  // Não é a mais próxima: a caixa está dois níveis acima, ainda abaixo do contentor.
  assert.equal(achar('<form><div className="shadow-sm rounded-lg"><div className="relative"><input className="input" placeholder=" " /></div></div><input className="input" placeholder=" " /></form>').length, 1, "sombra dois níveis acima");
  assert.equal(achar('<form><div className="outline outline-1"><CampoReais value={v} /></div></form>').length, 1, "contorno");
  assert.equal(achar('<form><div className="focus-within:ring-2"><input className="input" placeholder=" " /></div></form>').length, 1, "anel ao focar");
  // Passa: o cartão de bloco é o contentor (section/form/fieldset, ou o primeiro com dois campos); traço de secção e cor sozinha não são caixa.
  assert.deepEqual(achar('<section className="rounded-xl border p-4"><div className="relative"><input className="input" placeholder=" " /></div></section>'), [], "cartão = contentor");
  assert.deepEqual(achar('<div className="rounded-xl border p-4"><input className="input" placeholder=" " /><textarea className="input" placeholder=" " /></div>'), [], "dois campos = contentor");
  assert.deepEqual(achar('<form><div className="border-t border-sage-200 ring-sage-200 outline-none shadow-none"><input className="input" placeholder=" " /></div></form>'), [], "traço e cores");
  assert.deepEqual(achar('<form><div className={cn("relative", a < b && "mt-2")}><input className="input" placeholder=" " /></div></form>'), [], "comparação dentro de chaves não abre tag");
});
