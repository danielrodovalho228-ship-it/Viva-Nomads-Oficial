/*
  Trava do plural sem marcador (auditoria pública 03 do Astra, 16/12/2026, pelo Gerente). O anúncio mostrava ao
  visitante "+1 ponto(s) de interesse revelados após o aceite da candidatura": o marcador "(s)" à vista e o plural
  errado para um ponto só. Regra: nenhum texto mostrado ao utilizador leva marcador de plural — "(s)", "(es)", "(is)",
  "(ns)", "(ões)", "(as)", "(os)". A contagem diz-se a sério: "1 ponto revelado", "3 pontos revelados", pela função
  plural() de src/lib/plural.ts.
  Como lê: pelo analisador do TypeScript, só o TEXTO — strings, templates e texto JSX — de todo o src (fora testes e
  specs). Comentários, nomes e chamadas como contaConfirmada(s) não contam. "http(s)" (protocolo, não plural) também não.
  Roda: node --test src/lib/plural-sem-marcador-guardas.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import ts from "typescript";
import { plural } from "./plural.ts";

const RAIZ = new URL("../../", import.meta.url).pathname;
const MARCADOR = /[A-Za-zÀ-ÿ](?<!http)\((?:s|es|is|ns|ões|as|os)\)(?![A-Za-zÀ-ÿ])/;

function arquivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return arquivos(p);
    return /\.(ts|tsx)$/.test(n) && !/\.(test|spec)\.tsx?$/.test(n) && !n.endsWith(".d.ts") ? [p] : [];
  });
}

/** Os textos (strings, templates, JSX) de um arquivo, com a linha de cada um. */
export function textosDoArquivo(caminho: string, codigo: string): { linha: number; texto: string }[] {
  const fonte = ts.createSourceFile(caminho, codigo, ts.ScriptTarget.Latest, true, caminho.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const achados: { linha: number; texto: string }[] = [];
  const visitar = (no: ts.Node) => {
    if (
      ts.isStringLiteral(no) ||
      ts.isNoSubstitutionTemplateLiteral(no) ||
      ts.isTemplateHead(no) ||
      ts.isTemplateMiddle(no) ||
      ts.isTemplateTail(no) ||
      ts.isJsxText(no)
    ) {
      const texto = ts.isJsxText(no) ? no.getText(fonte) : (no as ts.LiteralLikeNode).text;
      achados.push({ linha: fonte.getLineAndCharacterOfPosition(no.getStart(fonte)).line + 1, texto });
    }
    ts.forEachChild(no, visitar);
  };
  visitar(fonte);
  return achados;
}

test("plural(): singular só para 1, plural para o resto (0 inclusive)", () => {
  assert.equal(plural(1, "ponto", "pontos"), "ponto");
  assert.equal(plural(2, "ponto", "pontos"), "pontos");
  assert.equal(plural(0, "ponto", "pontos"), "pontos");
  assert.equal(plural(-1, "ponto", "pontos"), "ponto");
  // Decimais (o simulador diz "~1,5 contrato/ano"): singular abaixo de 2.
  assert.equal(plural(1.5, "contrato", "contratos"), "contrato");
  assert.equal(plural(2.5, "contrato", "contratos"), "contratos");
  assert.equal(plural(0.5, "contrato", "contratos"), "contrato");
});

test("a leitura acha o marcador no texto e ignora código e comentários", () => {
  const codigo = [
    "// um comentário com ponto(s) não conta",
    "const a = contaConfirmada(s);",
    'const b = "Some 3 ponto(s)";',
    "const c = `${n} foto(s) · ok`;",
    "const d = <p>{n} interessado(s)</p>;",
    'const e = "Só http(s) é aceite";',
  ].join("\n");
  const marcados = textosDoArquivo("x.tsx", codigo).filter((t) => MARCADOR.test(t.texto)).map((t) => t.linha);
  assert.deepEqual(marcados, [3, 4, 5]);
});

export const listarAchados = () => { const achados: string[] = []; for (const p of arquivos(join(RAIZ, "src"))) for (const t of textosDoArquivo(p, readFileSync(p, "utf8"))) { const m = t.texto.match(new RegExp(`.{0,40}${MARCADOR.source}.{0,20}`)); if (m) achados.push(`${relative(RAIZ, p)}:${t.linha}: «${m[0].trim()}»`); } return achados; };
test("nenhum texto do src leva marcador de plural — (s), (es), (is), (ns), (ões), (as), (os)", () => {
  const achados: string[] = [];
  for (const p of arquivos(join(RAIZ, "src"))) {
    for (const t of textosDoArquivo(p, readFileSync(p, "utf8"))) {
      const m = t.texto.match(new RegExp(`.{0,40}${MARCADOR.source}.{0,20}`));
      if (m) achados.push(`${relative(RAIZ, p)}:${t.linha}: «${m[0].trim()}»`);
    }
  }
  assert.deepEqual(achados, [], `marcador de plural em texto:\n${achados.join("\n")}`);
});

test("anúncio, Localização: os pontos de interesse ocultos dizem-se com o plural certo, sem marcador", () => {
  const fonte = readFileSync(join(RAIZ, "src/components/property/location-nearby.tsx"), "utf8");
  assert.doesNotMatch(fonte, /ponto\(s\)/);
  assert.match(fonte, /plural\(ocultos, "ponto", "pontos"\)/);
  assert.match(fonte, /plural\(ocultos, "revelado", "revelados"\)/);
});
