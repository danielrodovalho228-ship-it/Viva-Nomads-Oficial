/**
 * ORDEM-DUET-2390 (Pista 3): detector de português de Portugal e de vocabulário fora da casa nos textos do site.
 * Duas partes puras:
 *   - formasNoTexto(texto): as formas acusadas num texto, com a troca usada no Brasil / na casa;
 *   - textosDaFonte(fonte, nome): o que, num arquivo .ts/.tsx/.html, é texto que chega à tela (texto de JSX, frases,
 *     rótulos e atributos de texto) — fora identificadores, rotas, classes, tipos, imports e logs.
 * A varredura do site inteiro, com a lista de exceções e a dos achados à espera de cura, está em site-pt-br.test.ts.
 */
import ts from "typescript";

export type Forma = { forma: string; troca: string; padrao: string };

/** Formas acusadas. `padrao` é a palavra (ou locução) inteira; a fronteira é de letra Unicode, não \b. */
export const FORMAS: readonly Forma[] = [
  // Pedidas na ordem 2390.
  { forma: "contacto", padrao: "contactos?", troca: "contato" },
  { forma: "contactar", padrao: "contact(?:ar|e|em|ou|ado|ada)", troca: "contatar / falar com" },
  { forma: "registo", padrao: "registos?", troca: "registro" },
  { forma: "registar", padrao: "registar|regist(?:ad[oa]s?)", troca: "registrar / registrado" },
  { forma: "ecrã", padrao: "ecrãs?", troca: "tela" },
  { forma: "equipa", padrao: "equipas?", troca: "equipe" },
  { forma: "facto", padrao: "factos?", troca: "fato" },
  { forma: "teu", padrao: "teus?|tuas?", troca: "seu / sua (a casa trata por você)" },
  // Do mesmo espírito (Pista 3).
  { forma: "telemóvel", padrao: "telemóve(?:l|is)", troca: "celular" },
  { forma: "utilizador", padrao: "utilizador(?:es|as?)?", troca: "usuário" },
  { forma: "ficheiro", padrao: "ficheiros?", troca: "arquivo" },
  { forma: "connosco", padrao: "connosco", troca: "conosco" },
  { forma: "partilhar", padrao: "partilh(?:ar|e|em|ou|ad[oa]s?)", troca: "compartilhar" },
  { forma: "palavra-passe", padrao: "palavras?-passe", troca: "senha" },
  { forma: "descarregar", padrao: "descarreg(?:ar|ue|uem|ou)", troca: "baixar" },
  { forma: "planear", padrao: "plane(?:ar|ie|iem|ou)", troca: "planejar" },
  { forma: "aceder", padrao: "aced(?:er|a|am|eu|ido)", troca: "acessar" },
  { forma: "senhorio", padrao: "senhori[oa]s?", troca: "proprietário" },
  { forma: "casa de banho", padrao: "casas? de banho", troca: "banheiro" },
  { forma: "pequeno-almoço", padrao: "pequeno-almoço", troca: "café da manhã" },
  { forma: "actual", padrao: "actua(?:l|is)|actualmente", troca: "atual (grafia do Brasil)" },
  { forma: "acção", padrao: "acç(?:ão|ões)", troca: "ação" },
  { forma: "óptimo", padrao: "óptim[oa]s?", troca: "ótimo" },
  { forma: "objectivo", padrao: "objectiv[oa]s?", troca: "objetivo" },
  // Vocabulário da casa.
  { forma: "comissão", padrao: "comiss(?:ão|ões)", troca: "taxa de serviço" },
  { forma: "inquilino", padrao: "inquilin(?:o|a|os|as)", troca: "morador / moradora" },
];

const RE = new RegExp(`(?<![\\p{L}\\p{N}_-])(?:${FORMAS.map((f) => `(${f.padrao})`).join("|")})(?![\\p{L}\\p{N}_-])`, "giu");

/** `forma`: a palavra achada, em minúsculas; `base`: a entrada de FORMAS a que pertence (inquilina → inquilino). */
export type Achado = { forma: string; base: string; trecho: string; troca: string };

/** As formas acusadas num texto, na ordem em que aparecem. `forma` é a palavra encontrada em minúsculas. */
export function formasNoTexto(texto: string): Achado[] {
  const out: Achado[] = [];
  for (const m of texto.matchAll(RE)) {
    const i = m.slice(1).findIndex((g) => g !== undefined);
    out.push({ forma: m[0].toLowerCase(), base: FORMAS[i].forma, trecho: m[0], troca: FORMAS[i].troca });
  }
  return out;
}

export type TextoDaFonte = { texto: string; linha: number };

/** Atributos de JSX/HTML que nunca são texto de tela. */
const ATRIBUTOS_TECNICOS = /^(?:className|class|href|src|srcSet|id|key|type|name|role|rel|target|variant|size|as|htmlFor|for|method|action|autoComplete|inputMode|pattern|lang|style|value|defaultValue|form|sizes|media|charset|http-equiv|property|itemProp|data-[\w-]+|aria-(?:controls|describedby|labelledby|owns|current|hidden|live|haspopup|expanded|selected|checked|pressed|disabled))$/;
const TAGS_SEM_TEXTO = /^(?:sql|css|gql|graphql)$/;

function ehTextoDeTela(n: ts.Node, texto: string): boolean {
  const pai = n.parent;
  if (ts.isImportDeclaration(pai) || ts.isExportDeclaration(pai) || ts.isExternalModuleReference(pai)) return false;
  if (ts.isLiteralTypeNode(pai)) return false;
  if (ts.isJsxAttribute(pai)) return !ATRIBUTOS_TECNICOS.test(pai.name.getText());
  if (ts.isPropertyAssignment(pai) && pai.name === n) return false;
  if (ts.isElementAccessExpression(pai)) return false;
  for (let p: ts.Node | undefined = pai; p && !ts.isSourceFile(p); p = p.parent) {
    if (ts.isTaggedTemplateExpression(p) && TAGS_SEM_TEXTO.test(p.tag.getText())) return false;
    if (ts.isCallExpression(p)) {
      const quem = p.expression.getText();
      if (/^console\.\w+$/.test(quem) || quem === "require" || quem === "import") return false;
      break;
    }
  }
  const t = texto.trim();
  // Uma frase (tem espaço) ou um rótulo (começa por maiúscula). Uma palavra solta em minúsculas é identificador
  // ("inquilino" como papel, chave ou valor de enum), não texto de tela.
  return /\s/.test(t) || /^\p{Lu}/u.test(t);
}

function textosDeTs(fonte: string, nome: string): TextoDaFonte[] {
  const sf = ts.createSourceFile(nome, fonte, ts.ScriptTarget.Latest, true, nome.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const out: TextoDaFonte[] = [];
  const pega = (n: ts.Node, texto: string) => {
    if (texto.trim()) out.push({ texto: texto.trim(), linha: sf.getLineAndCharacterOfPosition(n.getStart(sf)).line + 1 });
  };
  const visita = (n: ts.Node): void => {
    if (ts.isJsxText(n)) pega(n, n.text);
    else if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) {
      // As partes de um template julgam-se pelo template inteiro (o pai do template é que diz se é import, log, etc.).
      const julgado = ts.isTemplateHead(n) ? n.parent : ts.isTemplateSpan(n.parent) ? n.parent.parent : n;
      if (ehTextoDeTela(julgado, n.text)) pega(n, n.text);
    }
    ts.forEachChild(n, visita);
  };
  visita(sf);
  return out;
}

function textosDeHtml(fonte: string): TextoDaFonte[] {
  const out: TextoDaFonte[] = [];
  const linhaDe = (i: number) => fonte.slice(0, i).split("\n").length;
  const limpo = fonte.replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, (m) => m.replace(/[^\n]/g, " ")).replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, " "));
  for (const m of limpo.matchAll(/>([^<]+)</g)) {
    const t = m[1].trim();
    if (t) out.push({ texto: t, linha: linhaDe(m.index! + 1) });
  }
  for (const m of limpo.matchAll(/\s(alt|title|placeholder|aria-label|content)="([^"]*)"/gi)) {
    if (m[2].trim()) out.push({ texto: m[2].trim(), linha: linhaDe(m.index!) });
  }
  return out;
}

/** O texto de tela de um arquivo do site (.ts, .tsx ou .html), com a linha onde começa. */
export function textosDaFonte(fonte: string, nome: string): TextoDaFonte[] {
  return nome.endsWith(".html") ? textosDeHtml(fonte) : textosDeTs(fonte, nome);
}
