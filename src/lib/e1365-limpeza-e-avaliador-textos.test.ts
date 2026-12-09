/*
  E1365 — textos da FAQ e da Central de Ajuda com a definição validada pelo coordenador (Gerente, 09/12/2026).
  Limpeza: "A limpeza é do proprietário. Ele define se há limpeza de entrada e de saída, ou durante a estadia, e o que cada
  uma inclui. A Viva não oferece limpeza nem inclui no preço."
  Avaliador: avalia o imóvel ANTES de o anúncio ganhar o selo. A verificação do estado à entrada é entre morador e
  proprietário — nenhum texto diz que o avaliador verifica a entrada.
  A trava varre TODAS as respostas da FAQ e os ficheiros da Ajuda, para a limpeza e para o avaliador (cura do Canal, 09/12/2026).
  Roda: node --test src/lib/e1365-limpeza-e-avaliador-textos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { FAQ, LIMPEZA_DO_PROPRIETARIO, respostaPara, type PerfilAjuda } from "./atendimento/faq.ts";

const PERFIS: PerfilAjuda[] = ["visitante", "sem_contrato", "com_contrato"];
const DEFINICAO =
  "A limpeza é do proprietário. Ele define se há limpeza de entrada e de saída, ou durante a estadia, e o que cada uma inclui. A Viva não oferece limpeza nem inclui no preço.";
const SRC = new URL("../", import.meta.url).pathname;

test("E1365 — a definição da limpeza é a validada, palavra por palavra", () => {
  assert.equal(LIMPEZA_DO_PROPRIETARIO, DEFINICAO);
});

test("E1365 — a resposta da FAQ sobre limpeza abre com a definição, em todos os perfis, e não a contradiz", () => {
  const p = FAQ.find((q) => q.id === "limpeza-estadia");
  assert.ok(p);
  assert.equal(p.pergunta, "Quem cuida da limpeza do imóvel?");
  for (const perfil of PERFIS) {
    const r = respostaPara(p, perfil);
    assert.ok(r.startsWith(DEFINICAO), `${perfil}: ${r}`);
    // Nada que ponha a limpeza no preço ou como serviço da Viva.
    assert.doesNotMatch(r, /entra no total|valor do pacote|incluída no valor|a Viva (oferece|faz|cuida da) limpeza/i, perfil);
  }
});

/** Todos os textos que a FAQ e a Central de Ajuda mostram: respostas (todos os perfis) e os ficheiros da Ajuda. */
function textosDaAjuda(): { onde: string; texto: string }[] {
  const out: { onde: string; texto: string }[] = [];
  for (const p of FAQ) for (const perfil of PERFIS) out.push({ onde: `${p.id}/${perfil}`, texto: `${p.pergunta} ${respostaPara(p, perfil)}` });
  const andar = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const f = join(dir, n);
      if (statSync(f).isDirectory()) andar(f);
      else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n)) out.push({ onde: f.slice(SRC.length), texto: fonteSemComentarios(readFileSync(f, "utf8")) });
    }
  };
  andar(join(SRC, "app/(public)/ajuda"));
  andar(join(SRC, "lib/ajuda"));
  return out;
}

test("E1365 — nenhum texto da FAQ ou da Ajuda contradiz a definição da limpeza", () => {
  // A trava varre todas as respostas da FAQ (todos os perfis) e os ficheiros da Ajuda, não só a pergunta da limpeza:
  // nenhum texto põe a limpeza (ou faxina) como serviço da Viva nem dentro do preço.
  const LIMPEZA = "(limpeza|limpezas|faxina|faxinas)";
  const CONTRADIZ = [
    new RegExp(`\\ba Viva (oferece|faz|cuida da|contrata|providencia|organiza|agenda|inclui)( a| uma)? ${LIMPEZA}`, "i"),
    new RegExp(`${LIMPEZA}[^.]{0,80}\\b(oferecid[ao]s?|feitas?|contratadas?|organizadas?) pela Viva`, "i"),
    new RegExp(`${LIMPEZA}[^.]{0,80}\\b(incluíd[ao]s?|inclusas?|embutid[ao]s?) no (preço|valor|aluguel|total)`, "i"),
    new RegExp(`${LIMPEZA}[^.]{0,80}\\b(entra|entram) no (total|preço|valor)`, "i"),
    new RegExp(`(valor|preço) do pacote[^.]{0,80}${LIMPEZA}|${LIMPEZA}[^.]{0,80}(valor|preço) do pacote`, "i"),
  ];
  const ruins = textosDaAjuda().filter(({ texto }) => CONTRADIZ.some((re) => re.test(texto)) || frases(texto).some(limpezaNoPreco));
  assert.deepEqual(ruins.map((r) => r.onde), []);
});

/** As frases de um texto (o ponto, a exclamação, a interrogação e a quebra de linha fecham a frase). */
const frases = (t: string) => t.split(/[.!?\n]+/);
const LIMPEZA_NA_FRASE = /\b(limpezas?|faxinas?)\b/i;
const PRECO_NA_FRASE = /\b(preços?|valor(es)?|aluguel|aluguéis|total|mensalidade|diárias?)\b/i;
const INCLUI = /\b(inclu[ií]\w*|inclusas?|inclusos?|entra|entram|embutid[ao]s?|cobre|cobrem)\b/gi;
const NEGA_ANTES = /\b(não|nunca|nem|sem|jamais)\b[^,;:]{0,25}$/i;
/**
  Cura da sessão auxiliar (09/12/2026): a limpeza dita como incluída no preço, em qualquer forma ("O preço já inclui a
  limpeza.", "limpeza inclusa no valor", "o total cobre a faxina"). Vale a frase que tem a limpeza, o preço e o verbo de
  incluir — a menos que uma negação venha logo antes do verbo ("não inclui", "nunca inclui", "nem inclui").
*/
function limpezaNoPreco(frase: string): boolean {
  if (!LIMPEZA_NA_FRASE.test(frase) || !PRECO_NA_FRASE.test(frase)) return false;
  return [...frase.matchAll(INCLUI)].some((m) => !NEGA_ANTES.test(frase.slice(0, m.index)));
}

test("E1365 — a limpeza no preço: apanha as afirmações e deixa passar as negações verdadeiras", () => {
  for (const f of [
    "O preço já inclui a limpeza.",
    "O valor mensal inclui faxina semanal.",
    "Limpeza inclusa no preço.",
    "A limpeza de saída está incluída no aluguel.",
    "O total já cobre a limpeza de saída.",
    "A faxina entra no valor da estadia.",
    "A limpeza vem embutida no preço.",
  ])
    assert.ok(frases(f).some(limpezaNoPreco), f);
  for (const f of [
    "A Viva não oferece limpeza nem inclui no preço.",
    "O preço não inclui a limpeza.",
    "O preço nunca inclui a limpeza.",
    "O valor do aluguel não inclui limpeza, que é do proprietário.",
    "A limpeza é do proprietário. O preço inclui o mobiliário.",
    "Taxa de serviço: o valor inclui só a intermediação.",
  ])
    assert.ok(!frases(f).some(limpezaNoPreco), f);
});

test("E1365 — nenhum texto da FAQ ou da Ajuda diz que o avaliador verifica a entrada", () => {
  const ruins = textosDaAjuda().filter(
    ({ texto }) => /avaliador[^.]{0,120}\b(entrada|chegada|check-?in|vistoria)\b/i.test(texto) || /\b(entrada|chegada|vistoria)\b[^.]{0,120}avaliador/i.test(texto),
  );
  assert.deepEqual(ruins.map((r) => r.onde), []);
});

test("E1365 — o avaliador avalia o imóvel antes de o anúncio ganhar o selo", () => {
  const p = FAQ.find((q) => q.id === "como-ser-avaliador");
  assert.ok(p);
  for (const perfil of PERFIS) {
    assert.match(respostaPara(p, perfil), /^O avaliador credenciado avalia o imóvel pelo checklist da Viva antes de o anúncio ganhar o selo\./, perfil);
  }
});

/*
  Cura do Gerente (09/12/2026), LISTA FECHADA: a trava por padrões deixava passar paráfrases. Toda a frase da FAQ (pergunta
  e resposta, nos 3 perfis) e da Ajuda (todo o texto dos ficheiros de app/(public)/ajuda e lib/ajuda — títulos, RESUMOS
  dos temas (L17 da Pista 3), JSX e modelos) que fale de limpeza, faxina ou limpar tem de ser uma destas 5 frases
  aprovadas. Frase nova sobre limpeza faz cair a trava até ser validada e entrar aqui.
*/
const FRASES_APROVADAS_LIMPEZA = [
  "Quem cuida da limpeza do imóvel?",
  "A limpeza é do proprietário.",
  "Ele define se há limpeza de entrada e de saída, ou durante a estadia, e o que cada uma inclui.",
  "A Viva não oferece limpeza nem inclui no preço.",
  "No editor do anúncio, em Limpeza durante a estadia, você escolhe quantas limpezas por mês (1, 2 ou 4) e o que cada uma inclui.",
] as const;
const FALA_DE_LIMPEZA = /\b(limp\w*|faxin\w*)/i;
const normal = (f: string) => f.replace(/\s+/g, " ").trim().replace(/[.!?]+$/, "");
const APROVADAS = new Set(FRASES_APROVADAS_LIMPEZA.map(normal));
/** As frases de um texto, com a pontuação final. */
const frasesDe = (t: string) => t.match(/[^.!?\n]+[.!?]*/g) ?? [];

/** O texto visível de um ficheiro .ts/.tsx: literais de texto, partes de modelos e texto JSX (nada de comentários). */
function textosVisiveis(fonte: string, nome: string): string[] {
  const sf = ts.createSourceFile(nome, fonte, ts.ScriptTarget.Latest, true, nome.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: string[] = [];
  const visitar = (n: ts.Node) => {
    if (ts.isImportDeclaration(n) || ts.isExportDeclaration(n)) return;
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) out.push(n.text);
    else if (ts.isTemplateExpression(n)) out.push([n.head.text, ...n.templateSpans.map((s) => s.literal.text)].join(" "));
    else if (ts.isJsxText(n)) out.push(n.text);
    ts.forEachChild(n, visitar);
  };
  visitar(sf);
  // Ids e rotas ("limpeza-estadia", "/ajuda/proprietarios") não são frases.
  return out.filter((s) => !/^[\w/#?=&.-]+$/.test(s.trim()));
}

function frasesSobreLimpeza(): { onde: string; frase: string }[] {
  const out: { onde: string; frase: string }[] = [];
  const juntar = (onde: string, texto: string) => {
    for (const f of frasesDe(texto)) if (FALA_DE_LIMPEZA.test(f)) out.push({ onde, frase: f.replace(/\s+/g, " ").trim() });
  };
  for (const p of FAQ) for (const perfil of PERFIS) {
    juntar(`${p.id}/${perfil}/pergunta`, p.pergunta);
    juntar(`${p.id}/${perfil}`, respostaPara(p, perfil));
  }
  const andar = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const f = join(dir, n);
      if (statSync(f).isDirectory()) andar(f);
      else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n)) for (const t of textosVisiveis(readFileSync(f, "utf8"), n)) juntar(f.slice(SRC.length), t);
    }
  };
  andar(join(SRC, "app/(public)/ajuda"));
  andar(join(SRC, "lib/ajuda"));
  return out;
}

test("E1365 (lista fechada) — toda a frase sobre limpeza na FAQ e na Ajuda é uma das 5 aprovadas", () => {
  assert.equal(APROVADAS.size, 5);
  assert.ok(FRASES_APROVADAS_LIMPEZA.slice(1, 4).join(" ") === DEFINICAO, "as frases 2 a 4 são a definição validada");
  const achadas = frasesSobreLimpeza();
  assert.ok(achadas.length >= 5, "a leitura encontra a FAQ da limpeza");
  const novas = achadas.filter(({ frase }) => !APROVADAS.has(normal(frase)));
  assert.deepEqual(novas, [], "frase sobre limpeza fora da lista aprovada: validar antes de publicar");
});

test("E1365 (lista fechada) — a leitura apanha os resumos dos temas, o JSX e os modelos, e ignora ids e comentários", () => {
  const amostra = `
    // A Viva faz a limpeza (comentário: não conta).
    const T = [{ id: "limpeza-estadia", resumo: "A faxina fica por nossa conta." }];
    const m = \`Antes \${x} a limpeza sai mais barata.\`;
    export const P = () => <p>Podemos limpar o imóvel por você.</p>;`;
  const t = textosVisiveis(amostra, "amostra.tsx");
  const sobre = t.flatMap(frasesDe).filter((f) => FALA_DE_LIMPEZA.test(f)).map((f) => f.replace(/\s+/g, " ").trim());
  assert.deepEqual(sobre, ["A faxina fica por nossa conta.", "Antes a limpeza sai mais barata.", "Podemos limpar o imóvel por você."]);
});
