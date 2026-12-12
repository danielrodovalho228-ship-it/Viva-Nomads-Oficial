/*
  E1365 — textos da FAQ e da Central de Ajuda com a definição validada pelo coordenador (Gerente, 09/12/2026).
  Limpeza: "A limpeza é do proprietário. Ele define se há limpeza de entrada e de saída, ou durante a estadia, e o que cada
  uma inclui. A Viva não oferece limpeza nem inclui no preço."
  Avaliador: avalia o imóvel ANTES de o anúncio ganhar o selo. A verificação do estado à entrada é entre morador e
  proprietário — nenhum texto diz que o avaliador verifica a entrada.
  A trava varre TODAS as respostas da FAQ e os ficheiros da Ajuda, para a limpeza e para o avaliador (cura do Canal, 09/12/2026).
  E1378 (coordenador, 10/12/2026): a definição da limpeza é corrigida — o acréscimo "nem inclui no preço" não foi aprovado.
  Passa a ser, à letra: "A limpeza é do proprietário. Ele define se há limpeza de entrada e de saída ou durante a estadia,
  o que cada uma inclui e quanto custa: à parte ou já dentro do valor mensal. Tudo aparece no anúncio antes de você pedir
  para morar. A Viva não faz limpeza." A trava continua a proibir a limpeza como serviço da Viva, mas deixa de proibir a
  limpeza incluída no valor mensal. No anúncio e na proposta, a linha da limpeza começa "Limpeza durante a estadia, feita
  pelo proprietário — " (o resto sai de textoLimpezaEstadia); a linha do resumo do contrato NÃO muda (contratos assinados
  geram esse texto de dados congelados).
  Roda: node --test src/lib/e1365-limpeza-e-avaliador-textos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { FAQ, LIMPEZA_DO_PROPRIETARIO, respostaPara, type PerfilAjuda } from "./atendimento/faq.ts";
import { INICIO_LINHA_LIMPEZA, linhaLimpezaEstadia, linhaLimpezaResumo, textoLimpezaEstadia } from "./anuncio/limpeza-estadia.ts";
import { linhasDeTaxas, resumoSolicitacao } from "./reserva-imovel.ts";

const PERFIS: PerfilAjuda[] = ["visitante", "sem_contrato", "com_contrato"];
// Asserção alterada (E1378, 10/12): a definição corrigida pelo coordenador, à letra.
const DEFINICAO =
  "A limpeza é do proprietário. Ele define se há limpeza de entrada e de saída ou durante a estadia, o que cada uma inclui e quanto custa: à parte ou já dentro do valor mensal. Tudo aparece no anúncio antes de você pedir para morar. A Viva não faz limpeza.";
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
    // Asserção alterada (E1378, 10/12): "incluída no valor" deixa de ser proibido; a limpeza como serviço da Viva continua.
    assert.doesNotMatch(r, /entra no total|valor do pacote|a Viva (oferece|faz|cuida da) limpeza/i, perfil);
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
    // Asserção alterada (E1378, 10/12): saiu a proibição da limpeza "incluída no valor/preço" (o dono pode pô-la no mensal).
    new RegExp(`${LIMPEZA}[^.]{0,80}\\b(entra|entram) no (total|preço|valor)`, "i"),
    new RegExp(`(valor|preço) do pacote[^.]{0,80}${LIMPEZA}|${LIMPEZA}[^.]{0,80}(valor|preço) do pacote`, "i"),
  ];
  const ruins = textosDaAjuda().filter(({ texto }) => CONTRADIZ.some((re) => re.test(texto)));
  assert.deepEqual(ruins.map((r) => r.onde), []);
});

/*
  Asserção alterada (E1378, 10/12): saiu a cura de 09/12 que apanhava a limpeza dita como incluída no preço ("O preço já
  inclui a limpeza.", "limpeza inclusa no valor"…). O coordenador deixou de proibir a limpeza dentro do valor mensal: é o
  dono que decide, e a definição nova di-lo ("à parte ou já dentro do valor mensal").
*/
test("E1378 — a limpeza como serviço da Viva continua proibida; dentro do valor mensal passa", () => {
  const LIMPEZA = "(limpeza|limpezas|faxina|faxinas)";
  const servico = new RegExp(`\\ba Viva (oferece|faz|cuida da|contrata|providencia|organiza|agenda|inclui)( a| uma)? ${LIMPEZA}`, "i");
  for (const f of ["A Viva faz a limpeza.", "A Viva oferece limpeza semanal.", "A Viva organiza a faxina de saída."]) assert.match(f, servico, f);
  for (const f of [DEFINICAO, "A limpeza já está incluída no valor mensal.", "2 limpezas por mês — incluídas no valor mensal"]) assert.doesNotMatch(f, servico, f);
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
// Asserção alterada (E1378, 10/12): as frases da definição corrigida (2 a 5); a 4.ª não fala de limpeza, mas é da definição.
const FRASES_APROVADAS_LIMPEZA = [
  "Quem cuida da limpeza do imóvel?",
  "A limpeza é do proprietário.",
  "Ele define se há limpeza de entrada e de saída ou durante a estadia, o que cada uma inclui e quanto custa: à parte ou já dentro do valor mensal.",
  "Tudo aparece no anúncio antes de você pedir para morar.",
  "A Viva não faz limpeza.",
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

test("E1365 (lista fechada) — toda a frase sobre limpeza na FAQ e na Ajuda é uma das aprovadas", () => {
  assert.equal(APROVADAS.size, 6); // Asserção alterada (E1378, 10/12): a definição tem agora 4 frases.
  assert.ok(FRASES_APROVADAS_LIMPEZA.slice(1, 5).join(" ") === DEFINICAO, "as frases 2 a 5 são a definição validada");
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

/* ── E1378 (coordenador, 10/12/2026): a linha da limpeza no anúncio e na proposta ─────────────────────────────────────── */
const PACOTE = { porMes: 2, inclui: "Pisos e banheiro", valorMes: 180 };
const NO_MENSAL = { porMes: 1, inclui: "", valorMes: 0 };

test("E1378 — o começo fixo da linha: 'Limpeza durante a estadia, feita pelo proprietário — ' e o resto de textoLimpezaEstadia", () => {
  assert.equal(INICIO_LINHA_LIMPEZA, "Limpeza durante a estadia, feita pelo proprietário — ");
  for (const l of [PACOTE, NO_MENSAL]) assert.equal(linhaLimpezaEstadia(l), INICIO_LINHA_LIMPEZA + textoLimpezaEstadia(l));
  // "incluída no valor mensal" deixa de ser proibido: é o que o dono escolheu.
  assert.match(linhaLimpezaEstadia(NO_MENSAL), /incluída no valor mensal$/);
});

test("E1378 — no anúncio (cartão de preço e regras da estadia) e na proposta, a linha começa assim", () => {
  const base = { monthlyPrice: 2500, minPeriodDays: 30 } as Parameters<typeof linhasDeTaxas>[0];
  const taxa = linhasDeTaxas({ ...base, limpezaEstadia: PACOTE }).find((x) => x.chave === "limpeza")!;
  assert.ok(taxa.rotulo.startsWith(INICIO_LINHA_LIMPEZA), taxa.rotulo);
  const proposta = resumoSolicitacao({ monthlyPrice: 2500, hoje: "2026-10-16", limpezaEstadia: PACOTE }).linhas.find((x) => x.rotulo === "Limpeza")!;
  assert.ok(proposta.valor.startsWith(INICIO_LINHA_LIMPEZA), proposta.valor);
  // Asserção alterada (E1454 fatia 1, 12/12): as linhas das Regras saem de regrasDaEstadia (bloco único do mockup).
  const regras = fonteSemComentarios(readFileSync(join(SRC, "lib/anuncio/regras-estadia.ts"), "utf8"));
  assert.match(regras, /\{ chave: "limpeza", rotulo: "Limpeza", valor: linhaLimpezaEstadia\(p\.limpezaEstadia\) \}/);
  assert.doesNotMatch(regras, /textoLimpezaEstadia/, "as regras da estadia não montam a linha à mão");
});

test("E1378 — a linha do resumo do contrato NÃO muda (contratos assinados geram-na de dados congelados)", () => {
  assert.equal(linhaLimpezaResumo(PACOTE), `Limpeza durante a estadia — ${textoLimpezaEstadia(PACOTE)}`);
  assert.ok(!linhaLimpezaResumo(PACOTE).startsWith(INICIO_LINHA_LIMPEZA));
});
