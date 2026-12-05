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
