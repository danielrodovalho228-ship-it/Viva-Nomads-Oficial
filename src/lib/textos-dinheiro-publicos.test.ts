/*
  ORDEM-DUET-1786/1790/1791 — o item "os textos de dinheiro nas páginas públicas" (achados do Zeus, Z-001 e Z-002, na
  classificação do coordenador de 03/12). Uma trava por item:
   P2 a caução: a regra é FIXA (50% do aluguel da estadia, teto de 3 mensalidades; E1061/E1225). Nenhuma página pública diz
      que a caução é "combinada"; as páginas dizem a regra lida de REGRA_CAUCAO (a mesma constante do anúncio), sem número
      escrito à mão; nada de prazo de devolução nem de retenções (o prazo está atrás de CAUCAO_PRAZOS_ATIVA, desligada).
   P3 a taxa do exemplo "Quanto você paga": o valor em reais (R$ 1.555,20) e quando é cobrada, pela função das faixas;
      sem "≈" no exemplo da Viva (a faixa dos 12% é exata); "taxa de serviço", nunca "comissão".
   A2 o perfil do avaliador: os valores do quadro são de referência da Viva na cidade; o avaliador define o valor em cada
      pedido (a distinção do E1291).
   A3 "Como é pago" no credenciamento: o que vale nesta fase, pelas chaves que já existem.
   A5 o perfil do avaliador não se diz "Independente" (o selo do sócio é "Avaliador sócio da Viva").
  Roda: node --test src/lib/textos-dinheiro-publicos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { REGRA_CAUCAO } from "./caucao-regra.ts";
import { REGRAS_CONTRATO } from "../config/planos.ts";
import * as faixas from "./faixas.ts";
import * as precosPagina from "./precos-pagina.ts";
import * as regra from "./cobranca/regra.ts";
import * as compare from "../config/compare-precos.ts";
import * as vitrine from "./vistoria/vitrine-avaliadores.ts";
import * as parceiros from "../config/taxa-servico-parceiros.ts";
import { perguntasCidade } from "./seo/anuncio-cidade.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(join(process.cwd(), "src", rel), "utf8"));
const f = faixas as unknown as Record<string, unknown>;
const r = regra as unknown as Record<string, unknown>;
const c = compare as unknown as Record<string, unknown>;
const v = vitrine as unknown as Record<string, unknown>;
const p = parceiros as unknown as Record<string, unknown>;

/** As páginas públicas que falam da caução (e os textos que elas leem). */
const PAGINAS_CAUCAO = [
  "app/(public)/page.tsx",
  "app/(public)/empresas/page.tsx",
  "app/(public)/como-funciona/page.tsx",
  "app/(public)/para-proprietarios/page.tsx",
  "lib/precos-pagina.ts",
  "lib/seo/anuncio-cidade.ts",
  "lib/guias/guias.ts",
];
/** ORDEM-DUET-1813, dúvida 2: a varredura do "combinada" inclui a resposta do assistente. */
const FONTES_SEM_COMBINADA = [...PAGINAS_CAUCAO, "lib/atendimento/faq.ts"];

const CAUCAO_COMBINADA = /cau[çc][ãa]o[^.;\n]{0,60}combinad|combinad[^.;\n]{0,60}cau[çc][ãa]o|garantia[^.;\n]{0,30}combinad/i;

test("P2: nenhuma página pública diz que a caução é combinada", () => {
  for (const arq of FONTES_SEM_COMBINADA) assert.doesNotMatch(ler(arq), CAUCAO_COMBINADA, arq);
});

test("P2: a frase pública da regra (CAUCAO_REGRA_PUBLICA) vem de REGRA_CAUCAO, diz quando vence e não diz prazo nem retenção", () => {
  const frase = f.CAUCAO_REGRA_PUBLICA;
  assert.equal(typeof frase, "string", "falta CAUCAO_REGRA_PUBLICA em faixas.ts");
  // ORDEM-DUET-1826 (coordenador, mensagem 137): paga bloco a bloco (E1225), até ao teto (asserção alterada, declarada).
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2139): antes "em partes"; a caução lê-se à vista, no início de cada bloco.
  // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): a devolução passa a ser dita pela decisão — a Viva devolve depois da conferência
  // de saída, com desconto só do que essa conferência provar. "descont" sai da lista proibida por isso (a decisão diz o
  // princípio do desconto); prazo em dias, retenção e a mecânica da guarda (conta, prazos) continuam proibidos.
  assert.equal(frase, `A caução é de ${REGRA_CAUCAO}, paga à vista, no início de cada bloco do contrato, até chegar a esse teto. A Viva devolve a caução no fim da estadia, depois da conferência de saída, com desconto só do que essa conferência provar.`);
  // Só os números da regra: nenhum prazo de devolução em dias (atrás de CAUCAO_PRAZOS_ATIVA) nem percentual à mão.
  assert.deepEqual(String(frase).match(/\d+/g), [String(Math.round(REGRAS_CONTRATO.caucaoFracaoBloco * 100)), String(REGRAS_CONTRATO.caucaoMaxAlugueis)]);
  assert.doesNotMatch(String(frase), /ret[ée]m|reten[çc]|dias|conta (vinculada|banc|separad)|poupan/i);
  // A microcópia do cadastro diz a mesma frase, pela mesma constante.
  assert.match(readFileSync(join(process.cwd(), "src/lib/faixas.ts"), "utf8"), /microtext: `\$\{CAUCAO_FRASE\} \$\{CAUCAO_REGRA_PUBLICA\}`/);
});

test("P2: cada página pública da caução diz a regra pela constante (REGRA_CAUCAO ou CAUCAO_REGRA_PUBLICA), sem '50%' escrito à mão", () => {
  for (const arq of PAGINAS_CAUCAO) {
    const s = ler(arq);
    assert.match(s, /\$?\{REGRA_CAUCAO\}|\$?\{CAUCAO_REGRA_PUBLICA\}|\bCAUCAO_REGRA_PUBLICA\b/, `${arq}: a regra da caução vem da constante`);
    assert.doesNotMatch(s, /50 ?%[^\n]{0,40}(aluguel|estadia)/, `${arq}: sem a regra escrita à mão`);
  }
});

test("P2: home passo 3, empresas, para-proprietários (passo e benefício), como-funciona e preços — a frase de cada sítio", () => {
  const home = ler("app/(public)/page.tsx");
  // Asserções alteradas (decisão do Daniel de 11/12/2026, varredura pública de 12/12): antes "paga direto ao proprietário" na home e em /empresas, e "caução de … e o
  // valor mensal direto na sua conta" em /para-proprietarios; agora a caução é paga dentro da Viva, que a guarda.
  assert.match(home, /title="Assine com segurança" text=\{`Caução de \$\{REGRA_CAUCAO\}, paga dentro da Viva, que a guarda durante a estadia e a devolve no fim, e contrato assinado digitalmente, com validade jurídica\.`\}/);
  assert.match(ler("app/(public)/empresas/page.tsx"), /`Caução de \$\{REGRA_CAUCAO\}, paga dentro da Viva, que a guarda durante a estadia, e conversa direta pela plataforma\.`/);
  const prop = ler("app/(public)/para-proprietarios/page.tsx");
  assert.match(prop, /d: `Contrato digital de 30 a 180 dias, caução de \$\{REGRA_CAUCAO\} paga dentro da Viva, que a guarda durante a estadia, e o valor mensal direto na sua conta\.`/);
  for (const s of [home, ler("app/(public)/empresas/page.tsx"), prop]) assert.doesNotMatch(s, /cau[çc][ãa]o[^.]{0,60}paga direto ao propriet/i);
  // ASSERÇÃO ALTERADA (corte de textos, coordenador 04/12): sai a promessa "em breve" sem parceiro; a regra fica, da constante.
  assert.match(prop, /text=\{`Caução documentada\. \$\{CAUCAO_FRASE\} \$\{CAUCAO_REGRA_PUBLICA\} A plataforma organiza e documenta; não é a garantidora\.`\}/);
  const cf = ler("app/(public)/como-funciona/page.tsx");
  assert.match(cf, /text: `\$\{CAUCAO_FRASE\} \$\{CAUCAO_REGRA_PUBLICA\} A Viva não é garantidora\.`/);
  // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): "A caução fica guardada pela Viva durante a estadia e segue a mesma regra…".
  assert.match(cf, /A caução fica guardada pela Viva\s+durante a estadia e segue a mesma regra em todo contrato: \{REGRA_CAUCAO\}\./);
  // ORDEM-DUET-1826: o momento do pagamento, bloco a bloco (asserção alterada, declarada).
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2139): antes "em partes"; a caução lê-se à vista, no início de cada bloco.
  assert.equal(precosPagina.SUBTITULO_OPCIONAIS, `Opcionais, contratados no momento certo do fluxo. Caução: ${REGRA_CAUCAO}, paga à vista, no início de cada bloco do contrato.`);
});

test("P2: a pergunta da garantia nas páginas de cidade diz a regra; o guia da caução também", () => {
  const faq = perguntasCidade("Uberlândia").find((q) => q.pergunta === "Como funciona a garantia?");
  assert.ok(faq, "a pergunta da garantia continua");
  // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): antes "paga direto ao proprietário. A Viva Nomads não recebe nem guarda a caução.".
  assert.equal(faq!.resposta, `A garantia é a caução, de ${REGRA_CAUCAO}, paga dentro da Viva, que a guarda durante toda a estadia e a devolve no fim, depois da conferência de saída, com desconto só do que essa conferência provar.`);
  assert.match(ler("lib/guias/guias.ts"), /paragrafos: \[CAUCAO_FRASE, CAUCAO_REGRA_PUBLICA\]/);
});

test("P3: o exemplo da Viva em reais pela função das faixas — R$ 1.555,20, cobrada uma vez no fechamento do contrato", () => {
  const ex = c.EXEMPLO_TAXA_VIVA as { pct: string; valor: number; texto: string } | undefined;
  assert.ok(ex, "falta EXEMPLO_TAXA_VIVA em config/compare-precos.ts");
  const faixa = regra.faixaPorImoveisAtivos(1);
  assert.equal(ex!.valor, regra.comissaoSobreContrato(compare.COMPARE_ALUGUEL, compare.COMPARE_MESES, faixa.taxa));
  assert.equal(ex!.valor, 1555.2);
  assert.equal(ex!.pct, regra.pctTexto(faixa.taxa));
  assert.equal(r.MOMENTO_DA_TAXA_PUBLICO, "cobrada uma vez, no fechamento do contrato");
  // Asserção alterada (varredura pública de 12/12/2026: o eixo da escada dito com todas as letras, imóveis ATIVOS).
  assert.equal(ex!.texto, `R$ 1.555,20 de taxa de serviço, ${r.MOMENTO_DA_TAXA_PUBLICO}. A porcentagem diminui para quem tem mais imóveis ativos.`);
  // Pista 3 (mordida do 4347): o exemplo SAI da função na fonte — um número escrito à mão igual ao de hoje passaria nas
  // igualdades acima e ficaria para trás em silêncio quando as faixas ou o contrato de exemplo mudarem.
  const fonte = fonteSemComentarios(readFileSync(join(process.cwd(), "src/config/compare-precos.ts"), "utf8"));
  assert.match(fonte, /const FAIXA_DO_EXEMPLO = faixaPorImoveisAtivos\(1\);/);
  assert.match(fonte, /const VALOR_DO_EXEMPLO = comissaoSobreContrato\(COMPARE_ALUGUEL, COMPARE_MESES, FAIXA_DO_EXEMPLO\.taxa\);/);
  assert.match(fonte, /pct: pctTexto\(FAIXA_DO_EXEMPLO\.taxa\),\s*valor: VALOR_DO_EXEMPLO,\s*texto: `\$\{brlTaxa\(VALOR_DO_EXEMPLO\)\} de taxa de serviço, \$\{MOMENTO_DA_TAXA_PUBLICO\}\./);
  const bloco = fonte.slice(fonte.indexOf("const VALOR_DO_EXEMPLO"), fonte.indexOf("} as const;", fonte.indexOf("export const EXEMPLO_TAXA_VIVA")));
  assert.ok(bloco.includes("export const EXEMPLO_TAXA_VIVA"), "o bloco do exemplo foi encontrado");
  assert.doesNotMatch(bloco, /\d/, "nenhum número escrito à mão no exemplo (a faixa de 1 imóvel já se confere na linha da FAIXA_DO_EXEMPLO)");
});

test("P3: o cartão da Viva no 'Quanto você paga' mostra o exemplo exato, sem '≈'; a página diz 'taxa de serviço', nunca 'comissão'", () => {
  const comp = ler("components/precos/comparativo-precos.tsx");
  const curto = comp.slice(comp.indexOf('variante === "curto"'), comp.indexOf('data-testid="comparativo-curto"') + 2000);
  const viva = curto.slice(curto.indexOf("Viva Nomads (contrato de 3 meses)"), curto.indexOf("{airbnb &&"));
  assert.match(viva, /\{EXEMPLO_TAXA_VIVA\.pct\}/);
  assert.match(viva, /data-testid="exemplo-taxa-viva"[^>]*>\{EXEMPLO_TAXA_VIVA\.texto\}/);
  assert.doesNotMatch(viva, /aprox\(|≈/);
  for (const arq of ["app/(public)/para-proprietarios/page.tsx", "components/precos/comparativo-precos.tsx", "config/compare-precos.ts"]) {
    assert.doesNotMatch(ler(arq), /comiss[ãÃ]o/i, arq); // os nomes do código (comissao…) não têm til; o texto, sim
  }
});

test("A2: o quadro do perfil do avaliador diz que são valores de referência da Viva na cidade (os dois desenhos)", () => {
  const nota = v.notaValoresDeReferencia as ((cidade: string) => string) | undefined;
  assert.equal(typeof nota, "function", "falta notaValoresDeReferencia em vitrine-avaliadores.ts");
  assert.equal(nota!("Uberlândia"), "Valores de referência da Viva em Uberlândia. O avaliador define o valor em cada pedido.");
  const pag = ler("app/(public)/avaliadores/[numero]/page.tsx");
  const quadros = pag.split('data-testid="avaliador-preco"').slice(1);
  assert.equal(quadros.length, 2, "os dois desenhos do perfil têm o quadro");
  assert.match(quadros[0].slice(0, 600), /<p className="mt-1 text-sm text-muted" data-testid="avaliador-preco-referencia">\{notaValoresDeReferencia\(vista\.cidade\)\}<\/p>/);
  assert.match(quadros[1].slice(0, 600), /<p className="mt-1 text-sm text-muted" data-testid="avaliador-preco-referencia">\{notaValoresDeReferencia\(perfil\.cidade\)\}<\/p>/);
});

test("A3: 'Como é pago' diz o que vale nesta fase, pelas chaves PAGAMENTO_PARCEIROS_ATIVO e VISTORIA_ATIVA", () => {
  const fase = p.textoComoEPagoNestaFase as ((pagamentoAtivo: boolean, vistoriaAtiva: boolean) => string) | undefined;
  assert.equal(typeof fase, "function", "falta textoComoEPagoNestaFase em config/taxa-servico-parceiros.ts");
  const PEDIDOS = "Os pedidos reais de avaliação ainda não estão abertos: o credenciamento prepara a rede antes do lançamento.";
  const DIRETO = `Nesta fase, o proprietário paga a avaliação direto a você, e a Viva só registra. A taxa de serviço de ${parceiros.PCT_TAXA_SERVICO_PARCEIROS} fica registrada e não é cobrada enquanto o pagamento pela plataforma não estiver ativo.`;
  assert.equal(fase!(false, false), `${PEDIDOS} ${DIRETO}`);
  assert.equal(fase!(false, true), DIRETO);
  assert.equal(fase!(true, true), "");
  assert.equal(fase!(true, false), PEDIDOS);
  // 90/10 só como futuro: com o pagamento desligado, a divisão vem marcada "Quando ... estiver ativo".
  const linha = parceiros.textoTaxaServicoParceiros(false);
  assert.match(linha, /Quando o pagamento pela plataforma estiver ativo, o valor é dividido na origem: 90%/);
  const pag = ler("app/(public)/parceiros/avaliadores/page.tsx");
  const bloco = pag.slice(pag.indexOf('data-testid="recrutamento-pagamento"'), pag.indexOf("Um só pedido"));
  assert.match(bloco, /\{textoComoEPagoNestaFase\(PAGAMENTO_PARCEIROS_ATIVO, VISTORIA_ATIVA\)\}/);
  assert.ok(bloco.indexOf("textoComoEPagoNestaFase(") < bloco.indexOf("textoTaxaServicoParceiros("), "a fase vem antes da taxa");
});

test("A5: o perfil do avaliador não se diz independente (nenhum dos dois desenhos)", () => {
  const pag = readFileSync(join(process.cwd(), "src/app/(public)/avaliadores/[numero]/page.tsx"), "utf8");
  assert.doesNotMatch(pag, /independente/i);
  assert.doesNotMatch(String(vitrine.TEXTO_NOVO_NA_VIVA), /independente/i);
});

/* ORDEM-DUET-1813, dúvida 2: a regra fixa da caução chega ao assistente — a resposta lê a mesma constante pública. */
test("P2 (assistente): a resposta sobre a taxa do morador não diz que a caução é 'combinada'", async () => {
  const { FAQ } = (await import("./atendimento/faq.ts")) as unknown as { FAQ: { id: string; resposta: string }[] };
  const r = FAQ.find((q) => q.id === "inquilino-paga");
  assert.ok(r, "a pergunta inquilino-paga continua");
  assert.doesNotMatch(r!.resposta, CAUCAO_COMBINADA);
  // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): antes "O valor mensal e a caução não passam pela plataforma.".
  assert.match(r!.resposta, /O valor mensal não passa pela plataforma; a caução é paga dentro da Viva, que a guarda até o fim da estadia\.$/);
});

/* ORDEM-DUET-1826, decisão 3: o assistente ganha a regra pública, mas só pela constante. */
// ASSERÇÃO ALTERADA (ORDEM-DUET-2139): antes "em partes"; a caução lê-se à vista, no início de cada bloco.
test("P2 (assistente): a resposta da caução diz a regra por REGRA_CAUCAO, paga à vista, no início de cada bloco", async () => {
  const { FAQ } = (await import("./atendimento/faq.ts")) as unknown as { FAQ: { id: string; resposta: string }[] };
  const c = FAQ.find((q) => q.id === "caucao");
  assert.ok(c, "a pergunta da caução continua");
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2139): antes "em partes"; a caução lê-se à vista, no início de cada bloco.
  // Asserção alterada (decisão do Daniel de 11/12/2026, varredura pública de 12/12): antes "paga direto ao proprietário, à vista, …".
  assert.equal(c!.resposta, `A caução é de ${REGRA_CAUCAO}, paga dentro da Viva, à vista, no início de cada bloco do contrato. A Viva guarda a caução durante toda a estadia e a devolve no fim, depois da conferência de saída, com desconto só do que essa conferência provar.`);
  assert.match(ler("lib/atendimento/faq.ts"), /resposta: `A caução é de \$\{REGRA_CAUCAO\}, paga dentro da Viva, à vista, no início de cada bloco do contrato\. A Viva guarda a caução/);
});

/* ORDEM-DUET-1826, decisão 2: o caso do teto — um contrato que chega ao teto antes do último bloco não cobra caução no bloco seguinte. */
test("P2 (teto): chegado o teto antes do último bloco, o bloco seguinte não cobra caução — e o texto 1 diz 'até chegar a esse teto'", async () => {
  const { caucaoDoBloco } = await import("./contrato-blocos.ts");
  const aluguel = 2000;
  const teto = aluguel * REGRAS_CONTRATO.caucaoMaxAlugueis; // 6.000
  const bloco = aluguel * 4; // blocos de 4 meses: 50% = 4.000
  const b1 = caucaoDoBloco(bloco, aluguel, 0);
  const b2 = caucaoDoBloco(bloco, aluguel, b1);
  const b3 = caucaoDoBloco(bloco, aluguel, b1 + b2);
  assert.deepEqual([b1, b2, b3], [4000, 2000, 0]);
  assert.equal(b1 + b2, teto, "o teto chega no 2.º de 3 blocos");
  assert.equal(b3, 0, "o bloco seguinte ao teto não cobra caução");
  assert.match(String(f.CAUCAO_REGRA_PUBLICA), /no início de cada bloco do contrato, até chegar a esse teto\./);
});
