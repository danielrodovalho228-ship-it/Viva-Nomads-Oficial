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

const CAMPOS = ["input", "textarea", "select", "DateFieldBR", "CampoReais"];
const NAO_CAMPO = /\stype="(?:checkbox|radio|hidden|file|range)"/;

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

/** Um elemento JSX: a tag de abertura (txt), onde começa e onde fecha (o início do `</nome>`, ou o fim da tag sozinha). */
type El = Tag & { fim: number };

/** Todos os elementos JSX da fonte, de qualquer tipo (div, label, span, section, componentes), com o seu alcance. */
function elementos(fonte: string): El[] {
  const out: El[] = [];
  const pilha: El[] = [];
  // `<` colado a uma letra (a comparação `a < b` tem espaço). Um genérico (`useState<string>`) entra como elemento sem classe e
  // nunca é caixa. O texto do JSX pode vir colado à tag ("Título<input").
  for (const m of fonte.matchAll(/<(\/?)([A-Za-z][\w.]*)(?=[\s/>])/g)) {
    const ini = m.index!;
    if (m[1]) {
      const j = pilha.map((e) => e.nome).lastIndexOf(m[2]);
      if (j >= 0) for (const e of pilha.splice(j)) out.push({ ...e, fim: ini });
      continue;
    }
    const [t] = tags(fonte.slice(ini), [m[2].replace(/\./g, "\\.")]);
    const el = { ...t, ini, linha: fonte.slice(0, ini).split("\n").length, fim: -1 };
    if (t.txt.endsWith("/>")) out.push({ ...el, fim: ini + t.txt.length });
    else pilha.push(el);
  }
  return out;
}

/** Caixa à volta: borda nos quatro lados, anel, contorno ou sombra (também ao passar o rato ou ao focar). `border-t`, a cor
    sozinha (`border-sage-200`, `ring-sage-200`), `outline-none` e `shadow-none` não são caixa. */
// ORDEM-DUET-2087 (H1/H2): também a largura arbitrária (`border-[1.5px]`, `ring-[2px]`, `outline-[3px]`, `shadow-[…]`),
// salvo a largura zero e a sombra `none`.
const CAIXA = /(?:^|[\s"'`:])(?:border|border-\d+|ring|ring-\d+|ring-inset|outline|outline-(?:\d+|solid|dashed|dotted|double)|shadow|shadow-(?:sm|md|lg|xl|2xl|inner)|(?:border|ring|outline|shadow)-\[(?!(?:0(?:px|rem|em)?|none)\])[^\]\s]+\])(?=[\s"'`]|$)/;

/** A classe do elemento com as constantes do mesmo ficheiro expandidas (H6: `className={MOLDURA}`, `cn(BASE, …)`). */
function classeResolvida(txt: string, fonte: string): string {
  let cl = classe(txt) ?? "";
  if (cl.startsWith("{")) {
    // Os identificadores da expressão, fora dos textos e sem os nomes de função chamados (`cn(`).
    // Pista 3 (fecho do 4407, I2): do texto em crase fica o que está DENTRO de `${…}` — `flex ${MOLDURA}` lê a MOLDURA.
    const semTextos = cl
      .replace(/`([^`]*)`/g, (_, t: string) => " " + [...t.matchAll(/\$\{([^}]*)\}/g)].map((m) => m[1]).join(" ") + " ")
      .replace(/"[^"]*"|'[^']*'/g, " ");
    const ids = new Set(semTextos.match(/\b[A-Za-z_$][\w$]*\b(?!\s*\()/g) ?? []);
    const importados = nomesImportados(fonte);
    for (const id of ids) {
      const def = fonte.match(new RegExp(`\\bconst\\s+${id.replace(/\$/g, "\\$")}\\s*(?::\\s*string\\s*)?=\\s*([^;\\n]+)`));
      if (def) cl += " " + def[1];
      // ORDEM-DUET-2093 (I1): a constante importada de outro ficheiro não se lê daqui — fica proibida no caminho.
      else if (importados.has(id)) cl += ' "classe-importada"';
    }
  }
  return cl;
}

/** Os nomes locais que o ficheiro importa (`import X`, `import { A, B as C }`, `import * as N`). */
function nomesImportados(fonte: string): Set<string> {
  const nomes = new Set<string>();
  for (const m of fonte.matchAll(/\bimport\s+(?:type\s+)?([^;'"]*?)\s+from\s+["'][^"']+["']/g)) {
    const corpo = m[1];
    const chaves = corpo.match(/\{([^}]*)\}/);
    if (chaves) for (const parte of chaves[1].split(",")) { const n = parte.trim().split(/\s+as\s+/).pop()?.replace(/^type\s+/, "").trim(); if (n) nomes.add(n); }
    const fora = corpo.replace(/\{[^}]*\}/, "");
    for (const n of fora.match(/(?:\*\s+as\s+)?\b[A-Za-z_$][\w$]*\b/g) ?? []) nomes.add(n.replace(/^\*\s+as\s+/, ""));
  }
  return nomes;
}

/** As palavras da classe, sem os prefixos de variante (`hover:`, `focus:`…). */
const semVariante = (cl: string) => palavras(cl).map((p) => p.replace(/^(?:[\w-]+:)+/, ""));
/** Fundo pintado: `bg-*` que não é transparente nem de alfa zero. */
const temFundo = (w: string[]) =>
  w.some((p) => /^bg-/.test(p) && !/^bg-(?:transparent|none|inherit|opacity-.+|clip-.+|origin-.+|blend-.+|fixed|local|scroll|center|top|bottom|left|right|cover|contain|auto|repeat.*|no-repeat|gradient-.+)$/.test(p) && !/\/0$/.test(p));
/** Cantos arredondados ou recuo (`p-*`, `px-*`… que não são zero): com um fundo, desenham a moldura (H8, I4). */
const temCantosOuRecuo = (w: string[]) =>
  w.some((p) => (/^rounded(?:-.+)?$/.test(p) && p !== "rounded-none") || (/^p[xytrblse]?-/.test(p) && !/^p[xytrblse]?-(?:0|\[0(?:px)?\])$/.test(p)));

/** É caixa? A CAIXA, mais (H4) a borda nos quatro lados por eixo (`border-x` com `border-y`) ou lado a lado, (H8/I4) um
    fundo que não é transparente com cantos ou recuo — o cartão pintado à volta do campo — e (I1) a classe importada. */
function eCaixa(cl: string): boolean {
  if (CAIXA.test(cl)) return true;
  const w = semVariante(cl);
  if (w.includes("classe-importada")) return true;
  const tem = (lado: string) => w.some((p) => new RegExp(`^border-${lado}(?:-\\d+|-\\[[^\\]]+\\])?$`).test(p) && !/-\[0(?:px)?\]$|-0$/.test(p));
  if ((tem("x") || (tem("l") && tem("r"))) && (tem("y") || (tem("t") && tem("b")))) return true;
  return temFundo(w) && temCantosOuRecuo(w);
}

/** H10: estilo em linha com borda, contorno ou sombra (salvo `none`/0). `borderRadius` e `borderColor` sozinhos não são caixa. */
function estiloCaixa(txt: string): boolean {
  const s = txt.match(/\sstyle=\{\{([\s\S]*?)\}\}/);
  if (!s) return false;
  for (const m of s[1].matchAll(/\b(?:border(?:Top|Right|Bottom|Left|Width|Style)?|outline(?:Width|Style)?|boxShadow)\s*:\s*([^,}]+)/g)) {
    if (!/^\s*["'`]?\s*(?:none|0(?:px)?)\s*["'`]?\s*$/.test(m[1])) return true;
  }
  return false;
}

/** I6: o estilo em linha do elemento pinta um fundo (não transparente) / tem cantos ou recuo. */
function estiloDe(txt: string): string {
  return txt.match(/\sstyle=\{\{([\s\S]*?)\}\}/)?.[1] ?? "";
}
const NULO = /^\s*["'`]?\s*(?:none|transparent|0(?:px)?|rgba\([^)]*,\s*0\s*\)|#(?:[0-9a-f]{3}0|[0-9a-f]{6}00))\s*["'`]?\s*$/i;
const estiloFundo = (st: string) => [...st.matchAll(/\bbackground(?:Color)?\s*:\s*([^,}]+)/g)].some((m) => !NULO.test(m[1]));
const estiloCantosOuRecuo = (st: string) => [...st.matchAll(/\b(?:borderRadius|padding(?:Top|Right|Bottom|Left|Inline|Block)?)\s*:\s*([^,}]+)/g)].some((m) => !NULO.test(m[1]));

/** O elemento (a sua classe resolvida ou o estilo em linha) desenha uma caixa. O fundo e os cantos/recuo podem vir um
    da classe e o outro do estilo (I6). */
function desenhaCaixa(e: El, fonte: string): boolean {
  const cl = classeResolvida(e.txt, fonte);
  if (eCaixa(cl) || estiloCaixa(e.txt)) return true;
  const w = semVariante(cl);
  const st = estiloDe(e.txt);
  return (temFundo(w) || estiloFundo(st)) && (temCantosOuRecuo(w) || estiloCantosOuRecuo(st));
}

/** O contentor do formulário: form, section ou fieldset, ou o primeiro antepassado com dois ou mais campos (o cartão do bloco). */
const CONTENTOR = /^(?:form|section|fieldset)$/;

/** Os campos (de `nomes`) com uma caixa à volta: sobe por TODOS os antepassados, de qualquer tipo, até ao contentor (exclusive). */
function caixasAVolta(fonte: string, nomes: readonly string[]): { campo: El; caixa: El }[] {
  const els = elementos(fonte);
  const campos = els.filter((e) => CAMPOS.includes(e.nome) && !NAO_CAMPO.test(e.txt));
  const achados: { campo: El; caixa: El }[] = [];
  for (const campo of campos.filter((c) => nomes.includes(c.nome))) {
    const antepassados = els.filter((e) => e.ini < campo.ini && e.fim > campo.ini).sort((a, b) => b.ini - a.ini);
    for (const a of antepassados) {
      const dentro = campos.filter((c) => c.ini > a.ini && c.ini < a.fim).length;
      if (CONTENTOR.test(a.nome) || dentro >= 2) break;
      if (desenhaCaixa(a, fonte)) {
        achados.push({ campo, caixa: a });
        break;
      }
      // H7b: um irmão ou primo absoluto e esticado (`inset-*`) dentro deste antepassado, que não contém o campo, desenha a
      // moldura por cima dele (ele mesmo, ou o que está dentro dele).
      const sobreposto = els.find((e) => {
        if (!(e.ini > a.ini && e.ini < a.fim) || (e.ini <= campo.ini && e.fim > campo.ini)) return false;
        const w = palavras(classeResolvida(e.txt, fonte)).map((p) => p.replace(/^(?:[\w-]+:)+/, ""));
        // Esticado: `inset-*`, ou (I11) os quatro lados escritos à parte (`top-0 right-0 bottom-0 left-0`). Num canto, não.
        const lado = (l: string) => w.some((p) => new RegExp(`^-?${l}-`).test(p));
        const esticado = w.some((p) => /^-?inset(?:-[xy])?-/.test(p)) || (lado("top") && lado("bottom") && (lado("left") || lado("start")) && (lado("right") || lado("end")));
        if (!w.includes("absolute") || !esticado) return false;
        return els.some((x) => x.ini >= e.ini && x.ini < Math.max(e.fim, e.ini + 1) && desenhaCaixa(x, fonte));
      });
      if (sobreposto) {
        achados.push({ campo, caixa: sobreposto });
        break;
      }
    }
  }
  return achados;
}


test("K1 a edição do imóvel: todo campo (texto, número, data, reais, caixas de texto) traz a classe da casa, nada à mão", () => {
  const fonte = ler(EDITAR);
  const campos = tags(fonte, CAMPOS).filter((t) => !NAO_CAMPO.test(t.txt));
  // ASSERÇÃO ALTERADA (E2408): 10 → 8. A estadia mínima e a máxima deixaram de ser campos de número livres e passaram aos
  // cartões do assistente (CamposPrazo); os outros campos da edição continuam todos aqui.
  assert.ok(campos.length >= 8, `os campos da edição: ${campos.length}`);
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

test("K3 nenhum destes campos fica dentro de uma caixa (borda, anel, contorno ou sombra) até ao contentor do formulário", () => {
  // ORDEM-DUET-1988 (G5–G7): sobe por todos os antepassados, de qualquer tipo, não só pela <div> mais próxima.
  for (const f of [EDITAR, ...REAIS.map(([f]) => f), ...SIMULADOR]) {
    const nomes = f === EDITAR || (SIMULADOR as readonly string[]).includes(f) ? CAMPOS : ["CampoReais"];
    const achados = caixasAVolta(ler(f), nomes).map(({ campo, caixa }) => `${f}:${campo.linha} <${campo.nome}> dentro de ${caixa.txt}`);
    assert.deepEqual(achados, []);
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
  // ORDEM-DUET-1988: a pilha de <div> abertas deu lugar aos antepassados de qualquer tipo (K6); a caixa cresce com anel, contorno e sombra.
  const html = '<div className="rounded-xl border"><span/></div><div className="relative"><input className="input" /></div>';
  assert.deepEqual(caixasAVolta(html, CAMPOS), []);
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

test("K7 (ORDEM-DUET-2078/2087) a K3 vê as caixas que fugiram à mordida da Pista 3: H1, H2, H4, H6, H8, H10 e H7b", () => {
  const achar = (html: string) => caixasAVolta(html, CAMPOS);
  // A forma do NumInput do simulador: o rótulo, o texto, e a span à volta do número.
  const num = (span: string, antes = "") =>
    `${antes}<label className="block"><span className="mb-1 block text-sm">Meses</span>${span}<input type="number" className="input" placeholder=" " /></span></label>`;
  const caixa = (html: string, nome: string) => assert.equal(achar(html).length, 1, `${nome}: a caixa à volta não foi vista`);
  const livre = (html: string, nome: string) => assert.deepEqual(achar(html), [], `${nome}: não é caixa`);
  // H1/H2: largura arbitrária de borda, anel, contorno e sombra.
  caixa(num('<span className="flex items-center gap-1 rounded-xl border-[1.5px] border-sage-200">'), "H1 border-[1.5px]");
  caixa(num('<span className="flex items-center gap-1 rounded-xl ring-[2px] ring-sage-200">'), "H2 ring-[2px]");
  caixa(num('<span className="flex items-center gap-1 outline-[3px]">'), "outline-[3px]");
  caixa(num('<span className="flex items-center gap-1 shadow-[0_1px_2px_rgba(0,0,0,.2)]">'), "shadow-[…]");
  livre(num('<span className="flex items-center gap-1 border-[0px] ring-[0] shadow-[none]">'), "largura 0 e sombra none");
  // H4: borda nos quatro lados, por eixo ou lado a lado. Um traço solto continua a passar.
  caixa(num('<span className="flex items-center gap-1 rounded-xl border-x border-y border-sage-200">'), "H4 border-x border-y");
  caixa(num('<span className="flex items-center border-l border-r border-t-2 border-b">'), "os quatro lados");
  livre(num('<span className="flex items-center border-t border-sage-200">'), "traço de cima");
  livre(num('<span className="flex items-center border-x border-sage-200">'), "só os lados");
  // H6: a classe numa constante do mesmo ficheiro.
  caixa(num("<span className={MOLDURA}>", 'const MOLDURA = "flex items-center gap-1 rounded-xl border border-sage-200";\n'), "H6 constante");
  caixa(num('<span className={cn(BASE, "x")}>', 'const BASE = "rounded-xl ring-1";\n'), "constante dentro de cn()");
  livre(num("<span className={LINHA}>", 'const LINHA = "flex items-center gap-1";\n'), "constante sem caixa");
  // H8: fundo com cantos (o campo dentro de um cartão pintado).
  caixa(num('<span className="flex items-center gap-1 rounded-xl bg-sage-100 p-2">'), "H8 fundo com cantos");
  livre(num('<span className="flex items-center gap-1 rounded-xl bg-transparent">'), "fundo transparente");
  livre(num('<span className="flex items-center gap-1 bg-sage-100">'), "fundo sem cantos (faixa)");
  // H10: estilo em linha com borda, contorno ou sombra.
  caixa(num('<span className="flex items-center gap-1" style={{ border: "1px solid #cbd5c0", borderRadius: 12 }}>'), "H10 style border");
  caixa(num('<span className="flex" style={{ boxShadow: "0 0 0 1px #000" }}>'), "style boxShadow");
  caixa(num('<span className="flex" style={{ outline: "2px solid red" }}>'), "style outline");
  livre(num('<span className="flex" style={{ gap: 4, borderRadius: 12 }}>'), "style sem borda (só o canto)");
  livre(num('<span className="flex" style={{ border: "none", boxShadow: "none" }}>'), "style border none");
  // H7b: a moldura desenhada por um irmão absoluto por cima do campo, dentro de um antepassado dele.
  caixa(num('<span className="relative flex items-center gap-1"><span className="pointer-events-none absolute inset-0 rounded-xl border-2 border-line" />'), "H7b irmão absoluto");
  caixa(
    '<label className="block"><div className="relative"><div className="absolute -inset-1"><i className="block h-full ring-2" /></div><span><input className="input" placeholder=" " /></span></div></label>',
    "primo absoluto (a moldura dentro do sobreposto)",
  );
  livre(num('<span className="relative flex items-center gap-1"><span className="absolute right-2 top-2 text-xs">un.</span>'), "irmão absoluto sem moldura (rótulo)");
  livre(num('<span className="relative flex items-center gap-1"><span className="absolute inset-0 bg-white/0" />'), "sobreposto sem moldura");
});

test("K8 (ORDEM-DUET-2093) a K3 vê I1, I4, I6 e I11; a classe importada fica proibida; o fundo transparente e o absoluto num canto passam", () => {
  const achar = (html: string) => caixasAVolta(html, CAMPOS);
  const num = (span: string, antes = "") =>
    `${antes}<label className="block"><span className="mb-1 block text-sm">Meses</span>${span}<input type="number" className="input" placeholder=" " /></span></label>`;
  const caixa = (html: string, nome: string) => assert.equal(achar(html).length, 1, `${nome}: a caixa à volta não foi vista`);
  const livre = (html: string, nome: string) => assert.deepEqual(achar(html), [], `${nome}: não é caixa`);
  // I1: a classe vem de uma constante importada de outro ficheiro — não se lê, por isso fica proibida no caminho.
  caixa(num("<span className={MOLDURA}>", 'import { MOLDURA } from "@/lib/estilo/moldura";\n'), "I1 constante importada");
  // Pista 3 (fecho do 4407, I2): a constante dentro do texto em crase (`flex ${MOLDURA}`), local ou importada.
  caixa(num("<span className={`flex items-center gap-1 ${MOLDURA}`}>", 'const MOLDURA = "rounded-xl border border-sage-200";\n'), "I2 constante local no texto em crase");
  caixa(num("<span className={`flex ${MOLDURA}`}>", 'import { MOLDURA } from "@/lib/estilo/moldura";\n'), "I2 constante importada no texto em crase");
  livre(num("<span className={`flex items-center ${GAP}`}>", 'const GAP = "gap-1";\n'), "texto em crase sem moldura");
  caixa(num('<span className={cn(BASE, "flex")}>', 'import { cn } from "@/lib/utils";\nimport BASE from "./base";\n'), "importada dentro de cn()");
  livre(num('<span className={cn("flex items-center", "gap-1")}>', 'import { cn } from "@/lib/utils";\n'), "cn importado só com textos");
  // I4: fundo pintado com recuo, de cantos retos (decisão do gerente: conta como caixa).
  caixa(num('<span className="flex items-center gap-1 bg-sage-100 px-3 py-2">'), "I4 fundo com recuo");
  // I6: fundo com cantos ou recuo no estilo do próprio elemento.
  caixa(num('<span className="flex" style={{ background: "#eef2ea", borderRadius: 12 }}>'), "I6 estilo fundo + canto");
  caixa(num('<span className="flex" style={{ backgroundColor: "#eef2ea", padding: 8 }}>'), "estilo fundo + recuo");
  livre(num('<span className="flex" style={{ background: "transparent", borderRadius: 12, padding: 8 }}>'), "estilo fundo transparente");
  // I11: a moldura absoluta esticada pelos quatro lados a zero, em vez de inset-0.
  caixa(num('<span className="relative flex"><span className="absolute top-0 right-0 bottom-0 left-0 rounded-xl border-2" />'), "I11 quatro lados a zero");
  caixa(num('<span className="relative flex"><span className="absolute inset-x-0 inset-y-0 border" />'), "inset-x e inset-y");
  livre(num('<span className="relative flex"><span className="absolute right-0 top-0 rounded-full border px-1 text-xs">novo</span>'), "absoluto num canto");
});
