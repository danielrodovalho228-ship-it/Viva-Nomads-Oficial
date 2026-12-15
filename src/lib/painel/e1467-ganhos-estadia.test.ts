/*
  E1467, fatia 3 (painéis da área logada, desenho aprovado em 12/12/2026): Ganhos e a estadia a chegar.
  Vermelho antes (sem estadia-a-chegar.ts e ganhos.ts: os testes das regras caem no import; os das telas não acham o
  que procuram); verde depois.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { checklistAntesDaEntrada, type EstadoChecklist } from "../estadia/estadia.ts";
import { CAUCAO_FRASE } from "../../config/textos-regulados.ts";

const chegar = () => import("./estadia-a-chegar.ts");
const ganhos = () => import("./ganhos.ts");
const RAIZ = new URL("../../../", import.meta.url);
const fonte = (p: string) => fonteSemComentarios(readFileSync(new URL(p, RAIZ), "utf8"));
const VG = "src/app/(dashboard)/dashboard/visao-geral-client.tsx";
const ESTADIA = "src/lib/data/estadia.ts";
const GANHOS = "src/app/(dashboard)/dashboard/ganhos/page.tsx";

const estado = (o: Partial<EstadoChecklist> = {}): EstadoChecklist => ({
  assinadoProprietario: true,
  assinadoInquilino: true,
  primeiroPagamento: true,
  primeiroPagamentoRegistrado: true,
  caucao: "recebida",
  conferencia: { estado: null, prazo: null },
  ocupantes: { preenchidos: 1, previstos: 1 },
  instrucoesPublicadas: false,
  ...o,
});

test("K1: a contagem dos dias e o dia da entrada", async () => {
  const { tituloDaContagem, diaPorExtenso } = await chegar();
  assert.equal(tituloDaContagem(12), "A sua estadia começa em 12 dias");
  assert.equal(tituloDaContagem(1), "A sua estadia começa amanhã");
  assert.equal(tituloDaContagem(0), "A sua estadia começa hoje");
  assert.equal(diaPorExtenso("2027-02-10"), "10 de fevereiro");
});

test("K2: o cartão da estadia a chegar — entrada paga, caução e conferência, pelo checklist do contrato", async () => {
  const { cartaoAChegar } = await chegar();
  const c = cartaoAChegar({ dias: 12, inicio: "2027-02-10", numeroContrato: "VN-CT-ABCD1234", assinadoPelasDuas: true, valorEntrada: 8450, valorCaucao: 4100, checklist: checklistAntesDaEntrada(estado(), "inquilino") });
  assert.ok(c);
  assert.equal(c.titulo, "A sua estadia começa em 12 dias");
  assert.equal(c.quando, "Entrada em 10 de fevereiro");
  assert.equal(c.contrato, "Contrato VN-CT-ABCD1234, assinado pelas duas partes");
  assert.deepEqual(c.linhas.map((l) => [l.id, l.rotulo, l.feito]), [
    ["entrada", "Entrada paga", true],
    ["caucao", "Caução", true],
    // ASSERÇÃO ALTERADA (Zeus, prova das 18h): o rótulo do checklist passa a "Vistoria de entrada" (a mesma fonte).
    ["conferencia", "Vistoria de entrada", false],
  ]);
  assert.match(c.linhas[0].valor ?? "", /8\.450,00/);
  assert.match(c.linhas[1].valor ?? "", /4\.100,00/);
  // A caução diz o que o contrato diz (paga direto ao proprietário), nunca "guardada na Viva".
  assert.equal(c.linhas[1].detalhe, "Recebida pelo proprietário.");
  for (const l of c.linhas) assert.doesNotMatch(`${l.rotulo} ${l.detalhe}`, /guardad[ao] na Viva|dentro da Viva/i);
  // Sem o 1º pagamento: "1º pagamento", com o estado real; depois da entrada (dias < 0), sem cartão.
  const sem = cartaoAChegar({ dias: 3, inicio: "2027-02-10", numeroContrato: "X", assinadoPelasDuas: false, valorEntrada: null, valorCaucao: 0, checklist: checklistAntesDaEntrada(estado({ primeiroPagamento: false, primeiroPagamentoRegistrado: false, caucao: "dispensada" }), "inquilino") });
  assert.equal(sem?.linhas[0].rotulo, "1º pagamento");
  assert.equal(sem?.linhas[0].detalhe, "Ainda não registrado e confirmado.");
  assert.equal(sem?.linhas[1].valor, null);
  assert.equal(sem?.contrato, "Contrato X");
  assert.equal(cartaoAChegar({ dias: -1, inicio: "2027-02-10", numeroContrato: "X", assinadoPelasDuas: true, valorEntrada: null, valorCaucao: 0, checklist: [] }), null);
});

test("K3: o checklist sai de uma função só — a página da estadia e o cartão do Início", () => {
  const s = fonte(ESTADIA);
  assert.match(s, /export function checklistDoContrato\(/);
  assert.equal((s.match(/checklistDoContrato\(c, papel, \{/g) ?? []).length, 2);
  assert.equal((s.match(/checklistAntesDaEntrada\(/g) ?? []).length, 1, "só dentro de checklistDoContrato");
  // Só antes da entrada, e a conferência não lida não vira "Ainda não começou".
  // ASSERÇÃO ALTERADA (E1467, cura da ronda de produção, 12/12): o cartão também é do proprietário (o Início dele não o tinha).
  assert.match(s, /if \(topo\.fase === "antes" && topo\.dias != null && periodo\.inicio && !lConfs\.error\)/);
});

test("K4: o Início do morador mostra o cartão da estadia a chegar, depois da decisão e da porta", () => {
  const s = fonte(VG);
  const morador = s.slice(s.indexOf('data-testid="inicio-so-morador"'));
  const i = (x: string) => morador.indexOf(x);
  assert.ok(i("<CartaoDecisao") < i('data-testid="inicio-porta"'));
  assert.ok(i('data-testid="inicio-porta"') < i('<CartaoEstadiaAChegar estadias={estadiasDoModo(estadias, "tenant")} />'));
  assert.ok(i("<CartaoEstadiaAChegar") > 0 && i("<CartaoEstadiaAChegar") < i("<CartaoEstadias "));
  assert.match(s, /data-testid="inicio-estadia-a-chegar"/);
  assert.match(s, /href=\{`\/dashboard\/estadia\/\$\{e\.contratoId\}`\}[^>]*data-testid="a-chegar-abrir"/);
});

test("K5: Ganhos lê os valores do aceite — o valor mensal do contrato e a taxa gravada nele, com o momento público da cobrança", async () => {
  const { linhaDaTaxa, mesDeGanhos, SUBTITULO_GANHOS } = await ganhos();
  assert.equal(mesDeGanhos("2026-12-12"), "Dezembro");
  // Correcção de texto do Gerente (12/12, veredito da Pista 3 ao #4613): sem o final "da sua parte"; o momento da taxa é o
  // texto público que o código já publica (MOMENTO_DA_TAXA_PUBLICO).
  // Asserção alterada (ordem do Gerente de 12/12/2026, Auditoria Pública 2 do Astra: a base é o valor mensal × os meses do período e a renovação não se omite): antes "…, cobrada uma vez, no fechamento do contrato." (MOMENTO_DA_TAXA_PUBLICO passou a dizer a renovação).
  assert.equal(linhaDaTaxa({ valor: 1536, percentual: 0.12 }), "Taxa de serviço do contrato: R$ 1.536 (12% sobre o valor mensal × meses), cobrada uma vez no fechamento do contrato e uma vez em cada renovação.");
  assert.doesNotMatch(linhaDaTaxa({ valor: 1536, percentual: 0.12 }) ?? "", /da sua parte/);
  assert.match(fonte("src/lib/painel/ganhos.ts"), /\$\{MOMENTO_DA_TAXA_PUBLICO\}/);
  assert.equal(linhaDaTaxa(null), null);
  assert.equal(linhaDaTaxa({ valor: 0, percentual: 0.12 }), null);
  const p = fonte(GANHOS);
  // ASSERÇÃO ALTERADA (Pista 4, ronda 7: na tela 5 do mockup o subtítulo diz o mês e as casas; o SUBTITULO_GANHOS fica para quando os contratos não foram lidos).
  assert.match(p, /subtitle=\{doMes \? subtituloDoMes\(doMes\.mes, doMes\.casas\.length\) : SUBTITULO_GANHOS\}/);
  assert.match(SUBTITULO_GANHOS, /valores do aceite/);
  assert.match(p, /data-testid="ganhos-mes"/);
  assert.match(p, /linhaDaTaxa\(l\.taxa\) && \(\s*<span[^>]*data-testid="ganhos-taxa"/);
  const c = fonte("src/lib/data/carteira.ts");
  assert.match(c, /taxa: c\.comissaoValor > 0 \? \{ valor: c\.comissaoValor, percentual: c\.comissaoPercent \} : null/);
  assert.match(c, /valorMensal: c\.aluguelMensal/);
});

test("K6: a nota do dinheiro segue o texto regulado — a frase do desenho não entra (relatado no PR)", () => {
  const p = fonte(GANHOS);
  assert.match(p, /data-testid="ganhos-nota"/);
  assert.match(p, /A Viva não recebe esse valor; a taxa de serviço é cobrada à parte\./);
  assert.doesNotMatch(p, /dentro da Viva|guardad[ao] na Viva|sai da sua parte/i);
  assert.match(CAUCAO_FRASE, /a Viva não recebe nem segura esse dinheiro/);
});
