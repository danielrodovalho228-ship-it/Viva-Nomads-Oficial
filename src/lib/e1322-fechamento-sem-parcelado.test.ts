/* Roda: node --test src/lib/e1322-fechamento-sem-parcelado.test.ts
  E1322, dúvida 1 (ORDEM-DUET-1866 B / 1867 B): o fechamento deixa de oferecer "Parcelado no cartão". Tira-se a ESCOLHA,
  não a coluna: a tela e o servidor só conhecem a caução à vista; o banco continua a aceitar 'preauth_cartao' (check da
  0026, sem migração) e a área do dono continua a nomear as linhas antigas. Um fechamento novo nunca o grava.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { FORMA_CAUCAO_DO_FECHAMENTO } from "./caucao.ts";
import { linhasCaucaoPorBloco } from "./contratos/area-dono.ts";
import { estadoCaucao } from "./caucao-estado.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));
const FECHO = "src/app/(dashboard)/dashboard/fechamento/closing-flow.tsx";

/** O texto da tela para a busca da família: sem as linhas de import (o caminho "cartao-preco" não é texto), espaços juntos. */
function textoDaTela(fonte: string): string {
  return fonte.split("\n").filter((l) => !/^\s*import\s/.test(l)).join("\n").replace(/\s+/g, " ");
}

/** Os extensos dos números que dizem quantas vezes (até doze, e as dezenas comuns). */
const EXTENSO = "uma|um|duas|dois|tr[eê]s|quatro|cinco|seis|sete|oito|nove|dez|onze|doze|dezoito|vinte|trinta";

/**
 * ORDEM-DUET-1908 — a família do parcelado, insensível a maiúsculas: parcel- (parcele, parcelado, parcelada,
 * parcelamento…, mas não "parcela do mês", a divisão do aluguel), N parcelas, "vezes"/"x" junto a número ou extenso,
 * cartão e crédito (na tela do fechamento, crédito só aparece no contexto do pagamento).
 */
const FAMILIA_DO_PARCELADO: [string, RegExp][] = [
  ["parcel- (parcele, parcelado, parcelamento…)", /\bparcel(?:e|es|em|ado|ados|ada|adas|amento|amentos|ar|ável|áveis)\b/iu],
  ["N parcelas", new RegExp(`(?:\\d+|\\b(?:${EXTENSO}))\\s*parcelas?\\b`, "iu")],
  ["vezes/x junto a número ou extenso", new RegExp(`(?:\\b\\d+|\\b(?:${EXTENSO}))\\s*(?:x|vezes)\\b`, "iu")],
  ["cartão", /cart[aã]o/iu],
  ["crédito", /cr[eé]dito/iu],
];

test("P3b a família do parcelado apanha as variantes que fugiam (e não apanha a parcela do mês)", () => {
  for (const frase of ["ou em até doze vezes no crédito", "ou parcele no Cartão", "OU PARCELADO", "parcelamento sem juros", "em 12x", "em 12 X", "em 3 vezes", "em três vezes", "em 10 parcelas", "Cartão de Crédito", "no CREDITO", "ou em até\n   doze\n   vezes"]) {
    const t = textoDaTela(frase);
    assert.ok(FAMILIA_DO_PARCELADO.some(([, re]) => re.test(t)), `a família apanha: ${JSON.stringify(frase)}`);
  }
  for (const legitimo of ["parcelaDoMes(PRECO, \"Consumo\")", "PRECO_FECHAMENTO.parcelasMes.map", "as parcelas acima são do mês", "max-w-2xl", "import { rotuloPreco } from \"@/lib/cartao-preco\";"]) {
    const t = textoDaTela(legitimo);
    assert.ok(!FAMILIA_DO_PARCELADO.some(([, re]) => re.test(t)), `a família não apanha: ${JSON.stringify(legitimo)}`);
  }
});

test("P1 a forma da caução de um fechamento novo é à vista", () => {
  assert.equal(FORMA_CAUCAO_DO_FECHAMENTO, "avista");
});

test("P2 o servidor grava sempre a forma do fechamento: nunca 'preauth_cartao', venha o que vier do cliente", () => {
  const acoes = ler("src/lib/data/actions.ts");
  assert.equal((acoes.match(/caucao_forma: FORMA_CAUCAO_DO_FECHAMENTO,/g) ?? []).length, 1);
  assert.equal((acoes.match(/caucao_forma:/g) ?? []).length, 1, "um só sítio grava a forma");
  assert.doesNotMatch(acoes, /preauth_cartao/);
  assert.doesNotMatch(acoes, /input\.caucaoForma/, "o pedido do cliente não decide a forma");
  assert.match(acoes, /caucaoForma\?: "avista";/);
});

test("P3 a tela do fechamento não oferece o parcelado: sem escolha, sem parcelas, envia à vista", () => {
  const f = ler(FECHO);
  // ORDEM-DUET-1893 (F8): "cartão" e "12x" também — a frase "ou em até 12x no cartão" voltava sem nenhuma das outras.
  for (const proibido of ["Parcelado no cartão", "parcelado", "preauth_cartao", "caucaoParcelas", "setCaucaoForma", "MAX_PARCELAS", "valorParcela", "instituição emissora", "à vista ou parcelado", "cartão", "12x"]) {
    assert.ok(!f.includes(proibido), `ainda tem: ${proibido}`);
  }
  // ORDEM-DUET-1908 (F8, variantes): a família inteira, sem olhar a maiúsculas e com os espaços (e quebras do JSX) juntos.
  const tela = textoDaTela(f);
  for (const [nome, re] of FAMILIA_DO_PARCELADO) assert.doesNotMatch(tela, re, `a tela do fechamento ainda tem: ${nome}`);
  assert.match(f, /caucaoForma: FORMA_CAUCAO_DO_FECHAMENTO,/);
  // Fica: a pergunta (F42), a forma à vista e a frase do valor e do destino (poupança).
  assert.ok(f.includes("Como o morador vai pagar a caução?"));
  assert.ok(f.includes("À vista (Pix/boleto)"));
  assert.ok(f.includes("O valor é seu — devolvido ao"));
  assert.ok(f.includes("O depósito vai para uma <strong>conta poupança</strong>"));
});

test("P4 a coluna fica: o banco aceita 'preauth_cartao' (0026) e nenhuma migração tira o valor", () => {
  const m = readFileSync(join(process.cwd(), "supabase/migrations/0026_contrato_fracionado.sql"), "utf8");
  assert.match(m, /check \(caucao_forma in \('avista','preauth_cartao'\)\)/);
  const outras = readdirSync(join(process.cwd(), "supabase/migrations")).filter((n) => n.endsWith(".sql") && n !== "0026_contrato_fracionado.sql");
  for (const n of outras) {
    const sql = readFileSync(join(process.cwd(), "supabase/migrations", n), "utf8");
    assert.doesNotMatch(sql, /constraint[^;]*caucao_forma|caucao_forma[^;]*check/i, `${n} mexe no check da forma`);
  }
});

test("P5 as linhas antigas continuam nomeadas na área do dono", () => {
  const blocos = [{ id: "b1", numeroBloco: 1, caucao: 1600, caucaoForma: "preauth_cartao", caucaoStatus: "comprovada" }];
  const pagamentos: never[] = [];
  const l = linhasCaucaoPorBloco([{ id: "c1", propertyTitle: "Apto", blocos, pagamentos, caucao: estadoCaucao({ blocos, pagamentos }) }]);
  assert.equal(l[0].forma, "Pré-autorização no cartão");
});

test("P6 código morto sai: a biblioteca da caução não guarda parcelas nem o destino do parcelado (ORDEM-DUET-1879, 3)", () => {
  const c = ler("src/lib/caucao.ts");
  for (const morto of ["FormaPagamentoCaucao", "DestinoValor", "MAX_PARCELAS", "valorParcela", "destinoValor", "parcelado", "emissor"]) {
    assert.ok(!c.includes(morto), `caucao.ts ainda tem: ${morto}`);
  }
  // Ninguém no código os importa ou nomeia.
  const fontes: string[] = [];
  const andar = (d: string) => {
    for (const e of readdirSync(join(process.cwd(), d), { withFileTypes: true })) {
      const p = `${d}/${e.name}`;
      if (e.isDirectory()) andar(p);
      else if (/\.(ts|tsx)$/.test(e.name) && p !== "src/lib/e1322-fechamento-sem-parcelado.test.ts") fontes.push(p);
    }
  };
  andar("src");
  for (const p of fontes) {
    const f = ler(p);
    for (const morto of ["FormaPagamentoCaucao", "DestinoValor", "MAX_PARCELAS", "valorParcela", "destinoValor"]) {
      assert.ok(!f.includes(morto), `${p} ainda nomeia: ${morto}`);
    }
  }
});

// ORDEM-DUET-1884, dúvida 5 → E1334 (ORDEM-DUET-1899, já na main): a frase do destino partia-se em colunas estreitas
// a 390 e a 1280 px. A forma final é a do E1334 — parágrafo normal em largura cheia, o cadeado a correr com o texto —, com
// as palavras da caução à vista (sem o ramo do parcelado). A forma do parágrafo é guardada pela T5 do E1332/E1334.
const DESTINO_TEXTO =
  "O depósito vai para uma <strong>conta poupança</strong>, como manda o art. 38, §2º da Lei 8.245/91 — a plataforma não tem acesso — e é devolvido ao fim, com os rendimentos a favor do morador.{\" \"} A plataforma registra e documenta — <strong>nunca recebe nem retém o valor</strong>. O morador anexa o comprovante e o status fica “caução comprovada”.";

test("P7 a frase do destino é UM parágrafo com o cadeado a correr no texto, com as mesmas palavras (ORDEM-DUET-1884, 5; E1334)", () => {
  const f = ler(FECHO);
  const m = f.match(/<p className="text-muted">\s*<Lock className="mr-1 inline h-3\.5 w-3\.5 align-\[-2px\]" aria-hidden \/>([\s\S]*?)<\/p>/g) ?? [];
  assert.equal(m.length, 1, "um só parágrafo do destino, com o cadeado no texto");
  const dentro = m[0].replace(/^[\s\S]*?aria-hidden \/>/, "").replace(/<\/p>$/, "");
  assert.equal(dentro.replace(/\s+/g, " ").trim(), DESTINO_TEXTO, "nenhuma palavra muda e não há ramo do parcelado");
});

// ── ORDEM-DUET-1915 (delta 3): a trava da tela passa a LISTA DO QUE É PERMITIDO ─────────────────────────────────────
// A lista de proibidas sozinha deixava passar frases novas ("ou divida em vezes sem juros" não tem nenhuma palavra da
// família). Na área da caução e dos blocos (o ramo da caução no passo Garantia) só podem estar os textos aprovados,
// pela ordem, e só as expressões aprovadas; a família continua por cima, como segunda camada.

/** Os textos aprovados da área, pela ordem em que aparecem (o JSX com os espaços juntos). */
const TEXTOS_APROVADOS_DA_AREA = [
  "Bloco", "Aluguel", "Caução", "Desembolso",
  "(", "m)", "(", ")",
  "Total",
  "Para começar o morador paga só o", "1º bloco", ":",
  "(aluguel + caução). Os próximos blocos são contratados por renovação, sempre com o aceite das duas partes — nunca automática.",
  "Como o morador vai pagar a caução?",
  "À vista (Pix/boleto)",
  "O valor é seu — devolvido ao final, se estiver tudo certo com o imóvel.",
  "O depósito vai para uma", "conta poupança",
  ", como manda o art. 38, §2º da Lei 8.245/91 — a plataforma não tem acesso — e é devolvido ao fim, com os rendimentos a favor do morador.",
  "A plataforma registra e documenta —", "nunca recebe nem retém o valor",
  ". O morador anexa o comprovante e o status fica “caução comprovada”.",
];
/** As únicas expressões que a área mostra: os dois textos da fonte única e números (reais e percentagem). */
const EXPRESSOES_APROVADAS_DA_AREA = [
  "TITULO_CAUCAO_GARANTIA", "TEXTO_BLOCOS_GARANTIA(TAMANHO_BLOCO)",
  "b.numero", "b.meses", "formatBRL(b.valor)", "formatBRL(b.caucao)", "percentualCaucao(b.caucao, b.valor)", "formatBRL(b.desembolso)",
  "formatBRL(VALOR_ESTADIA)", "formatBRL(CAUCAO_50)", "formatBRL(VALOR_ESTADIA + CAUCAO_50)",
  '" "', "formatBRL(resumo.desembolsoPrimeiroBloco)", '" "',
];
/** Atributos que não mostram texto. title, aria-label, alt, placeholder… ficam de fora (seriam texto fora da lista). */
const ATRIBUTOS_SEM_TEXTO = new Set(["className", "data-testid", "key", "aria-hidden"]);
/** O que os dois textos da fonte única dizem, letra a letra (blocos de 2 e de 3 meses). */
const TITULO_APROVADO = "Caução (50% do aluguel da estadia)";
const BLOCOS_APROVADO = (n: number) =>
  `A caução é de 50% do aluguel da estadia, no máximo 3 vezes o valor mensal. O período é contratado em blocos de ${n} meses e cada bloco leva a sua parte da caução (a tabela mostra quanto): vai para a poupança da caução. A plataforma nunca recebe.`;
/** O teto da caução (REGRA_CAUCAO, E1061) diz "3 vezes o valor mensal": é o teto, não parcelas. É a ÚNICA expressão da
 *  família que a área pode dizer; sai antes da segunda camada, que segue a apanhar qualquer outro "N vezes". */
const TETO_APROVADO = "no máximo 3 vezes o valor mensal";

/** Lê a área da caução do fechamento pela árvore do JSX (compilador TypeScript), não por expressões regulares. */
async function areaDaCaucao(fonte: string) {
  const { default: ts } = await import("typescript");
  const sf = ts.createSourceFile("closing-flow.tsx", fonte, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const areas: import("typescript").Node[] = [];
  const achar = (n: import("typescript").Node) => {
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && n.left.getText() === 'selectedGarantia?.tipo === "caucao"') areas.push(n.right);
    ts.forEachChild(n, achar);
  };
  achar(sf);
  const textos: string[] = [];
  const expressoes: string[] = [];
  const atributos: string[] = [];
  const temJsx = (n: import("typescript").Node): boolean => ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n) || !!ts.forEachChild(n, (c) => (temJsx(c) ? true : undefined));
  const andar = (n: import("typescript").Node) => {
    if (ts.isJsxText(n)) {
      const t = n.getText().replace(/\s+/g, " ").trim();
      if (t) textos.push(t);
      return;
    }
    if (ts.isJsxAttribute(n)) {
      atributos.push(n.name.getText());
      return;
    }
    if (ts.isJsxExpression(n) && n.expression) {
      // Uma expressão com JSX dentro (o .map dos blocos) abre-se: os seus textos e expressões entram na lista.
      if (temJsx(n.expression)) ts.forEachChild(n.expression, andar);
      else expressoes.push(n.expression.getText().replace(/\s+/g, " "));
      return;
    }
    ts.forEachChild(n, andar);
  };
  for (const a of areas) andar(a);
  return { quantas: areas.length, textos, expressoes, atributos };
}

test("P9 a área da caução e dos blocos só tem os textos aprovados — a lista do permitido, a família por cima (ORDEM-DUET-1915)", async () => {
  // fonteSemComentarios: um comentário JSX não é texto da tela.
  const a = await areaDaCaucao(ler(FECHO));
  assert.equal(a.quantas, 1, "uma só área da caução no fechamento");
  assert.deepEqual(a.textos, TEXTOS_APROVADOS_DA_AREA, "só os textos aprovados, pela ordem — uma frase nova falha aqui");
  assert.deepEqual(a.expressoes, EXPRESSOES_APROVADAS_DA_AREA, "só as expressões aprovadas — um {\"texto\"} novo falha aqui");
  for (const at of a.atributos) assert.ok(ATRIBUTOS_SEM_TEXTO.has(at), `atributo com texto fora da lista: ${at}`);
  // Os dois textos da fonte única, letra a letra.
  const { TITULO_CAUCAO_GARANTIA, TEXTO_BLOCOS_GARANTIA } = await import("./fechamento-caucao-texto.ts");
  assert.equal(TITULO_CAUCAO_GARANTIA, TITULO_APROVADO);
  for (const n of [2, 3]) assert.equal(TEXTO_BLOCOS_GARANTIA(n), BLOCOS_APROVADO(n));
  // Segunda camada: a família das proibidas sobre tudo o que a área diz.
  const dito = [...a.textos, TITULO_CAUCAO_GARANTIA, TEXTO_BLOCOS_GARANTIA(2), TEXTO_BLOCOS_GARANTIA(3)].join(" ").split(TETO_APROVADO).join(" ");
  for (const [nome, re] of FAMILIA_DO_PARCELADO) assert.doesNotMatch(dito, re, `a área da caução tem: ${nome}`);
});

// ── ORDEM-DUET-1947 (delta 4): a lista do permitido cobre a TELA — também "Sua proteção" e a "Regra de ouro" ──────────
// Os dois quadros estão na mesma tela de fecho, logo acima da área da caução, e falam de garantias e de dinheiro.

/** Lê um nó de JSX: os textos, as expressões (abrindo as que têm JSX dentro, como um .map) e os nomes dos atributos. */
async function lerJsx(no: import("typescript").Node) {
  const { default: ts } = await import("typescript");
  const textos: string[] = [];
  const expressoes: string[] = [];
  const atributos: string[] = [];
  const temJsx = (n: import("typescript").Node): boolean => ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n) || !!ts.forEachChild(n, (c) => (temJsx(c) ? true : undefined));
  const andar = (n: import("typescript").Node) => {
    if (ts.isJsxText(n)) {
      const t = n.getText().replace(/\s+/g, " ").trim();
      if (t) textos.push(t);
      return;
    }
    if (ts.isJsxAttribute(n)) {
      atributos.push(n.name.getText());
      return;
    }
    if (ts.isJsxExpression(n) && n.expression) {
      if (temJsx(n.expression)) ts.forEachChild(n.expression, andar);
      else expressoes.push(n.expression.getText().replace(/\s+/g, " "));
      return;
    }
    // Uma string ou um template solto dentro do JSX (num .map, num ternário) também é texto da tela.
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateExpression(n)) {
      expressoes.push(n.getText());
      return;
    }
    ts.forEachChild(n, andar);
  };
  andar(no);
  return { textos, expressoes, atributos };
}

/** "Sua proteção": os textos do JSX, pela ordem. */
const TEXTOS_APROVADOS_SUA_PROTECAO = [
  "Sua proteção",
  "A lei permite uma garantia só. Compare antes de escolher:",
  "Caução", "Seguro-fiança",
  "Em qualquer opção, o morador responde pelos danos que causar.",
  "Desgaste normal e defeitos são do proprietário.",
  "Li e entendi.",
];
const EXPRESSOES_APROVADAS_SUA_PROTECAO = ["rotulo", "a", "b"];
/** As linhas da comparação (o array que a tabela mostra), elemento a elemento, tal como estão na fonte. */
const LINHAS_APROVADAS_SUA_PROTECAO = [
  ['"Quanto o morador paga"', "quantoOMoradorPaga({ caucao, valorMensal: aluguel })", '"O prêmio do seguro (valor de cotação da seguradora)"'],
  ['"Volta para o morador?"', '"Sim, no fim, com o rendimento da poupança, menos os descontos com prova"', '"Não"'],
  ['"O que cobre para o proprietário"', "`Aluguel e danos até ${formatBRL(caucao)}`", '"Aluguel e danos até o limite da apólice"'],
  ['"Se o morador quebrar algo"', '"O conserto é descontado da caução"', '"A seguradora paga o proprietário e cobra do morador"'],
];
/** O que quantoOMoradorPaga diz (fonte única), letra a letra, para uma caução de R$ 1.500 e um aluguel de R$ 2.000. */
const QUANTO_PAGA_APROVADO = "R$ 1.500 depositados na entrada (50% do aluguel da estadia, no máximo 3 vezes o valor mensal, que são R$ 6.000)";
const ATRIBUTOS_SEM_TEXTO_SUA_PROTECAO = new Set(["className", "data-testid", "key", "type", "checked", "onChange"]);
const REGRA_DE_OURO_APROVADA = "A plataforma conecta, verifica, documenta e registra — não é locadora, fiadora, garantidora nem executora.";

test("P10 'Sua proteção' e a 'Regra de ouro' só têm os textos aprovados — a lista do permitido na tela toda, a família por cima (ORDEM-DUET-1947)", async () => {
  const { default: ts } = await import("typescript");
  const fonte = ler(FECHO);
  const sf = ts.createSourceFile("closing-flow.tsx", fonte, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let funcao: import("typescript").FunctionDeclaration | undefined;
  const ouro: import("typescript").Node[] = [];
  const usos: string[] = [];
  const achar = (n: import("typescript").Node) => {
    if (ts.isFunctionDeclaration(n) && n.name?.text === "SuaProtecao") funcao = n;
    if (ts.isJsxElement(n) && n.children.some((c) => ts.isJsxExpression(c) && c.expression?.getText() === "REGRA_DE_OURO")) ouro.push(n);
    if ((ts.isJsxSelfClosingElement(n) || ts.isJsxOpeningElement(n)) && n.tagName.getText() === "SuaProtecao") usos.push(n.getText().replace(/\s+/g, " "));
    ts.forEachChild(n, achar);
  };
  achar(sf);

  // "Sua proteção": um só uso na tela, com os valores reais do contrato.
  assert.deepEqual(usos, ["<SuaProtecao caucao={CAUCAO_50} aluguel={PROPERTY.monthlyRent} ciente={cienteProtecao} onCiente={setCienteProtecao} />"]);
  assert.ok(funcao?.body, "a função SuaProtecao");
  // O corpo tem só duas instruções: as linhas da comparação e o return do JSX — nenhum texto escondido noutra constante.
  const corpo = funcao!.body!.statements;
  assert.equal(corpo.length, 2, "const linhas + return");
  const decl = (corpo[0] as import("typescript").VariableStatement).declarationList.declarations[0];
  assert.equal(decl.name.getText(), "linhas");
  const arr = decl.initializer as import("typescript").ArrayLiteralExpression;
  assert.ok(ts.isArrayLiteralExpression(arr));
  const linhas = arr.elements.map((l) => (l as import("typescript").ArrayLiteralExpression).elements.map((e) => e.getText().replace(/\s+/g, " ")));
  assert.deepEqual(linhas, LINHAS_APROVADAS_SUA_PROTECAO, "só as linhas aprovadas — uma linha ou um texto novo na comparação falha aqui");
  const ret = corpo[1] as import("typescript").ReturnStatement;
  assert.ok(ts.isReturnStatement(ret) && ret.expression);
  const sp = await lerJsx(ret.expression!);
  assert.deepEqual(sp.textos, TEXTOS_APROVADOS_SUA_PROTECAO, "só os textos aprovados, pela ordem");
  assert.deepEqual(sp.expressoes, EXPRESSOES_APROVADAS_SUA_PROTECAO, "só as expressões aprovadas — um {\"texto\"} novo falha aqui");
  for (const at of sp.atributos) assert.ok(ATRIBUTOS_SEM_TEXTO_SUA_PROTECAO.has(at), `atributo com texto fora da lista: ${at}`);
  const { quantoOMoradorPaga } = await import("./fechamento-caucao-texto.ts");
  const quantoPaga = quantoOMoradorPaga({ caucao: 1500, valorMensal: 2000 }).replace(/\s/g, " ");
  assert.equal(quantoPaga, QUANTO_PAGA_APROVADO, "o texto da fonte única, letra a letra");

  // "Regra de ouro": um só parágrafo, com o ícone e o texto canónico, e nada mais.
  assert.equal(ouro.length, 1, "uma só Regra de ouro na tela");
  const ro = await lerJsx(ouro[0]);
  assert.deepEqual(ro.textos, []);
  assert.deepEqual(ro.expressoes, ["REGRA_DE_OURO"]);
  for (const at of ro.atributos) assert.equal(at, "className", `atributo com texto fora da lista: ${at}`);
  const { REGRA_DE_OURO } = await import("./guarantees.ts");
  assert.equal(REGRA_DE_OURO, REGRA_DE_OURO_APROVADA, "o texto canónico, letra a letra");

  // Segunda camada: a família das proibidas sobre tudo o que os dois quadros dizem (o teto aprovado é a única exceção).
  const literais = linhas.flat().filter((x) => /^["`]/.test(x));
  const dito = [...sp.textos, ...literais, quantoPaga, REGRA_DE_OURO].join(" ").split(TETO_APROVADO).join(" ");
  for (const [nome, re] of FAMILIA_DO_PARCELADO) assert.doesNotMatch(dito, re, `os quadros da garantia têm: ${nome}`);
});

test("P8 o texto da regra dos blocos já não diz que a caução 'cabe no cartão' (ORDEM-DUET-1884, 6)", async () => {
  const { TEXTO_BLOCOS_GARANTIA } = await import("./fechamento-caucao-texto.ts");
  for (const n of [2, 3]) {
    const t = TEXTO_BLOCOS_GARANTIA(n);
    assert.ok(!/cart[aã]o/i.test(t), t);
    assert.ok(t.includes("(a tabela mostra quanto): vai para a poupança da caução. A plataforma nunca recebe."), t);
  }
});

// ── ORDEM-DUET-1959 (delta 5): D15, D8b e D10 ─────────────────────────────────────────────────────────────────────

test("P11 (D15) 'quanto o morador paga' tem um ramo só e diz o mesmo para todos os valores, também os que disparariam outro ramo", async () => {
  const { default: ts } = await import("typescript");
  const f = "src/lib/fechamento-caucao-texto.ts";
  const sf = ts.createSourceFile(f, ler(f), ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  let corpo: import("typescript").Node | undefined;
  const achar = (n: import("typescript").Node) => {
    if (ts.isVariableDeclaration(n) && n.name.getText() === "quantoOMoradorPaga" && n.initializer && ts.isArrowFunction(n.initializer)) corpo = n.initializer.body;
    ts.forEachChild(n, achar);
  };
  achar(sf);
  assert.ok(corpo, "quantoOMoradorPaga é uma arrow function");
  // Um ramo só: o corpo é UM template, com as três partes aprovadas e nada que decida (sem ?:, if, &&, ||, ??, switch, chamadas a outras funções).
  assert.ok(ts.isTemplateExpression(corpo!), "o corpo é um template, sem bloco nem ramos");
  const partes = (corpo as import("typescript").TemplateExpression).templateSpans.map((s) => s.expression.getText().replace(/\s+/g, " "));
  assert.deepEqual(partes, ["formatBRL(e.caucao)", "REGRA_CAUCAO", "formatBRL(e.valorMensal * REGRAS_CONTRATO.caucaoMaxAlugueis)"]);
  const texto = corpo!.getText();
  assert.doesNotMatch(texto, /\?|\bif\b|&&|\|\||\bswitch\b/, "nenhum ramo dentro do template");
  // O formatBRL também não ramifica: é um só Intl.NumberFormat.
  const utils = ler("src/lib/utils.ts");
  const fmt = utils.slice(utils.indexOf("export function formatBRL("), utils.indexOf("\n}\n", utils.indexOf("export function formatBRL(")));
  assert.doesNotMatch(fmt, /\?|\bif\b|&&|\|\||\bswitch\b/, "formatBRL sem ramos");

  // E a prova executada, numa grelha com os valores das fronteiras (0, 1, 999, 1.000, 4.999, 5.000, 5.001, 10.000, 1 milhão)
  // e com as frações: sempre a mesma frase, com os reais calculados à parte.
  const { quantoOMoradorPaga } = await import("./fechamento-caucao-texto.ts");
  const { REGRAS_CONTRATO } = await import("../config/planos.ts");
  const brl = (v: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }).format(v);
  const valores = [0, 1, 500, 999, 1000, 1500, 2000, 3000, 4999, 4999.99, 5000, 5000.01, 5001, 6000, 7500, 10000, 15000, 50000, 1_000_000];
  for (const caucao of valores) {
    for (const valorMensal of valores) {
      const t = quantoOMoradorPaga({ caucao, valorMensal }).replace(/\s/g, " ");
      const esperado = `${brl(caucao)} depositados na entrada (50% do aluguel da estadia, no máximo 3 vezes o valor mensal, que são ${brl(valorMensal * REGRAS_CONTRATO.caucaoMaxAlugueis)})`.replace(/\s/g, " ");
      assert.equal(t, esperado, `caução ${caucao}, aluguel ${valorMensal}`);
      for (const [nome, re] of FAMILIA_DO_PARCELADO) assert.doesNotMatch(t.split(TETO_APROVADO).join(" "), re, `caução ${caucao}: ${nome}`);
    }
  }
});

/** Os textos de um nó de JSX com os componentes filhos ABERTOS: cada <Componente> (maiúscula) da área é procurado no
 *  mesmo ficheiro e o JSX que devolve entra na lista, pela ordem. Um componente sem fonte no ficheiro entra como texto
 *  "componente sem fonte: X" — e a lista do permitido falha. */
async function lerJsxAbrindo(no: import("typescript").Node, sf: import("typescript").SourceFile, vistos = new Set<string>()) {
  const { default: ts } = await import("typescript");
  const textos: string[] = [];
  const expressoes: string[] = [];
  const atributos: string[] = [];
  const classes: string[] = [];
  const componentes: string[] = [];
  const definicao = (nome: string): import("typescript").Node[] => {
    const rets: import("typescript").Node[] = [];
    const juntarReturns = (n: import("typescript").Node) => {
      if (ts.isReturnStatement(n) && n.expression) rets.push(n.expression);
      if (!ts.isFunctionLike(n) || n === alvo) ts.forEachChild(n, juntarReturns);
    };
    let alvo: import("typescript").Node | undefined;
    const achar = (n: import("typescript").Node) => {
      if (ts.isFunctionDeclaration(n) && n.name?.text === nome) alvo = n;
      if (ts.isVariableDeclaration(n) && n.name.getText() === nome && n.initializer) alvo = n.initializer;
      ts.forEachChild(n, achar);
    };
    achar(sf);
    if (!alvo) return [];
    if (ts.isArrowFunction(alvo) && !ts.isBlock(alvo.body)) return [alvo.body];
    juntarReturns(alvo);
    return rets;
  };
  const visitar = async (n: import("typescript").Node): Promise<void> => {
    if (ts.isJsxText(n)) {
      const t = n.getText().replace(/\s+/g, " ").trim();
      if (t) textos.push(t);
      return;
    }
    if (ts.isJsxAttribute(n)) {
      atributos.push(n.name.getText());
      if (n.name.getText() === "className" && n.initializer) classes.push(n.initializer.getText());
      return;
    }
    if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && /^[A-Z]/.test(n.tagName.getText())) {
      const nome = n.tagName.getText();
      componentes.push(nome);
      // Os ícones (importados de lucide-react) desenham um SVG e não trazem texto; os seus atributos contam acima.
      const icones = new Set(
        sf.statements
          .filter((st) => ts.isImportDeclaration(st) && (st.moduleSpecifier as import("typescript").StringLiteral).text === "lucide-react")
          .flatMap((st) => {
            const nb = (st as import("typescript").ImportDeclaration).importClause?.namedBindings;
            return nb && ts.isNamedImports(nb) ? nb.elements.map((e) => e.name.text) : [];
          }),
      );
      if (!vistos.has(nome) && !icones.has(nome)) {
        vistos.add(nome);
        const rets = definicao(nome);
        if (!rets.length) textos.push(`componente sem fonte: ${nome}`);
        for (const r of rets) {
          const filho = await lerJsxAbrindo(r, sf, vistos);
          textos.push(...filho.textos);
          expressoes.push(...filho.expressoes);
          atributos.push(...filho.atributos);
          classes.push(...filho.classes);
          componentes.push(...filho.componentes);
        }
      }
    }
    if (ts.isJsxExpression(n) && n.expression) {
      const temJsx = (m: import("typescript").Node): boolean => ts.isJsxElement(m) || ts.isJsxSelfClosingElement(m) || ts.isJsxFragment(m) || !!ts.forEachChild(m, (c) => (temJsx(c) ? true : undefined));
      if (!temJsx(n.expression)) {
        expressoes.push(n.expression.getText().replace(/\s+/g, " "));
        return;
      }
    }
    if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateExpression(n)) {
      expressoes.push(n.getText());
      return;
    }
    const filhos: import("typescript").Node[] = [];
    ts.forEachChild(n, (c) => {
      filhos.push(c);
    });
    for (const c of filhos) await visitar(c);
  };
  await visitar(no);
  return { textos, expressoes, atributos, classes, componentes };
}

async function quadrosDaGarantia() {
  const { default: ts } = await import("typescript");
  const sf = ts.createSourceFile("closing-flow.tsx", ler(FECHO), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  let ret: import("typescript").Node | undefined;
  const ouro: import("typescript").Node[] = [];
  const area: import("typescript").Node[] = [];
  const achar = (n: import("typescript").Node) => {
    if (ts.isFunctionDeclaration(n) && n.name?.text === "SuaProtecao" && n.body) {
      const r = n.body.statements.find((s) => ts.isReturnStatement(s)) as import("typescript").ReturnStatement | undefined;
      ret = r?.expression;
    }
    if (ts.isJsxElement(n) && n.children.some((c) => ts.isJsxExpression(c) && c.expression?.getText() === "REGRA_DE_OURO")) ouro.push(n);
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken && n.left.getText() === 'selectedGarantia?.tipo === "caucao"') area.push(n.right);
    ts.forEachChild(n, achar);
  };
  achar(sf);
  assert.ok(ret && ouro.length === 1 && area.length === 1, "Sua proteção, a Regra de ouro e a área da caução");
  return { sf, sua: ret!, ouro: ouro[0], area: area[0] };
}

test("P12 (D8b) a lista do permitido abre os componentes filhos: o texto de um componente dentro de 'Sua proteção' ou da 'Regra de ouro' conta", async () => {
  const { sf, sua, ouro } = await quadrosDaGarantia();
  const sp = await lerJsxAbrindo(sua, sf);
  // Com os filhos abertos, a lista continua exatamente a aprovada: nenhum componente traz texto (hoje não há nenhum).
  assert.deepEqual(sp.textos, TEXTOS_APROVADOS_SUA_PROTECAO, "os textos da Sua proteção, com os componentes filhos abertos");
  assert.deepEqual(sp.expressoes, EXPRESSOES_APROVADAS_SUA_PROTECAO, "as expressões, com os componentes filhos abertos");
  for (const at of sp.atributos) assert.ok(ATRIBUTOS_SEM_TEXTO_SUA_PROTECAO.has(at), `atributo com texto fora da lista: ${at}`);
  assert.deepEqual(sp.componentes, [], "Sua proteção não tem componentes filhos hoje; um novo abre-se e o seu texto conta");
  const ro = await lerJsxAbrindo(ouro, sf);
  assert.deepEqual(ro.textos, []);
  assert.deepEqual(ro.expressoes, ["REGRA_DE_OURO"]);
  assert.deepEqual(ro.componentes, ["ShieldCheck"], "só o ícone (lucide-react, sem texto)");
  for (const at of ro.atributos) assert.equal(at, "className", `Regra de ouro: atributo com texto fora da lista: ${at}`);
  // O abridor funciona: um componente do ficheiro com texto é lido, e um de fora do ficheiro conta como texto.
  const { default: ts } = await import("typescript");
  const prova = ts.createSourceFile("p.tsx", 'function Nota(){ return <span>3x no cartão</span>; }\nconst Aviso = () => <b>{"x"}</b>;\nconst a = <div><Nota /><Aviso /><Fora /></div>;', ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const dec = prova.statements[2] as import("typescript").VariableStatement;
  const lido = await lerJsxAbrindo(dec.declarationList.declarations[0].initializer!, prova);
  assert.deepEqual(lido.textos, ["3x no cartão", "componente sem fonte: Fora"]);
  assert.deepEqual(lido.expressoes, ['"x"']);
});

/** Conteúdo gerado por estilo: o utilitário content-[…] (com before:/after:), a propriedade arbitrária [content:…] e a
 *  propriedade content: com texto. Só o conteúdo vazio (content-[''], content-none, content: "") é permitido. */
const CONTEUDO_POR_ESTILO = /content-\[(?!''\]|""\])|\[content:|content-\(|--tw-content/;

test("P13 (D10) nenhum texto escondido em conteúdo gerado por estilo: nem na tela do fecho, nem nas folhas que ela carrega", async () => {
  const { sf, sua, ouro, area } = await quadrosDaGarantia();
  for (const [nome, no] of [["Sua proteção", sua], ["Regra de ouro", ouro], ["área da caução", area]] as const) {
    const l = await lerJsxAbrindo(no, sf);
    for (const c of l.classes) assert.doesNotMatch(c, CONTEUDO_POR_ESTILO, `${nome}: ${c}`);
    assert.ok(!l.atributos.includes("style"), `${nome}: style em linha`);
  }
  // A tela inteira do fecho: nenhum conteúdo gerado com texto, nenhum style com content.
  const fonte = ler(FECHO);
  assert.doesNotMatch(fonte, CONTEUDO_POR_ESTILO, "closing-flow.tsx: conteúdo gerado por estilo");
  assert.doesNotMatch(fonte, /\bcontent\s*:/, "closing-flow.tsx: content: num style ou num <style>");
  // A folha global (a que a tela carrega): content só vazio.
  const css = fonteSemComentarios(readFileSync(join(process.cwd(), "src/app/globals.css"), "utf8"));
  const conteudos = [...css.matchAll(/(?<![\w-])content\s*:\s*([^;}]*)/g)].map((m) => m[1].trim());
  assert.ok(conteudos.length >= 2, "a âncora: os dois content vazios de hoje são vistos");
  assert.deepEqual(conteudos.filter((c) => !/^(?:""|''|none|normal)$/.test(c)), [], "globals.css: content com texto");
  // E o próprio padrão apanha as formas (e deixa passar o vazio).
  for (const s of ["after:content-['3x_no_cartão']", 'before:content-["x"]', "[content:'x']", "after:content-(--texto)"]) assert.match(s, CONTEUDO_POR_ESTILO, s);
  for (const s of ["after:content-['']", "after:content-none", "justify-content"]) assert.doesNotMatch(s, CONTEUDO_POR_ESTILO, s);
});
