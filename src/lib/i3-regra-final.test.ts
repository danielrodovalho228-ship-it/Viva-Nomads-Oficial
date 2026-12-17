/* Roda: node --test src/lib/i3-regra-final.test.ts
  I3 — regra final do coordenador (ORDEM-DUET-2004, dúvida 1 decidida: opção (a) com um acrescento no cartão):
    R1 o mesmo rótulo dá o mesmo número em todo o lado: "Total por N meses" = mensal × N no cartão, no cartão de preço da
       página e na barra do celular (três durações);
    R2 na página, logo abaixo do total, a linha à parte "Limpezas de entrada e saída (uma vez): R$ X" — fora do total,
       sem um terceiro total;
    R3 no cartão, "+ limpezas de entrada e saída" (sem valor) só quando as limpezas únicas são obrigatórias. Confirmado no
       código: são definidas pelo proprietário no anúncio (prepFee; checkoutCleaningEnabled + checkoutCleaningFee) e
       entram sozinhas nos termos da proposta (termosDaEstadiaDoImovel → limpezaUnica) — o morador não escolhe. Logo,
       havendo limpeza única no anúncio, ela é obrigatória;
    R4 a linha da caução: "Caução: {REGRA_CAUCAO}, paga à vista, no início de cada bloco. A devolução acontece no fim,
       depois da vistoria de saída." (Asserção alterada (decisão do Gerente de 13/12/2026, dúvidas do #4733: a "conferência de saída" do texto da caução cai na regra da vistoria; a frase diz "vistoria de saída").)
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { calcularTudoIncluido } from "./precos.ts";
import { limpezasUnicasDoAnuncio, modeloDoCartao, totalDaPagina, totalDoCartao } from "./cartao-modelo.ts";
import { mesesDoCartao } from "./cartao-preco.ts";
import { barraFixaImovel } from "./barra-fixa-imovel.ts";
import { LINHA_CAUCAO } from "./reserva-imovel.ts";
import { REGRA_CAUCAO } from "./caucao-regra.ts";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { formatBRL } from "./utils.ts";
import type { Property } from "./types.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));

const COMPLETO = {
  id: "i3f-completo",
  monthlyPrice: 3200,
  condoFee: 480,
  utilitiesMode: "fixed",
  utilitiesEstimate: 280,
  limpezaEstadia: { porMes: 2, valorMes: 300 },
  prepFee: 450,
  checkoutCleaningEnabled: true,
  checkoutCleaningFee: 250,
  minPeriodDays: 90,
} as unknown as Property;
const SEM_LIMPEZAS = { ...COMPLETO, id: "i3f-sem", prepFee: 0, checkoutCleaningEnabled: false, checkoutCleaningFee: 0 } as unknown as Property;
const SO_ENTRADA = { ...COMPLETO, id: "i3f-entrada", checkoutCleaningEnabled: false } as unknown as Property;
const SO_SAIDA = { ...COMPLETO, id: "i3f-saida", prepFee: 0 } as unknown as Property;
const MENSAL = calcularTudoIncluido(COMPLETO).total;
const MINIMO = mesesDoCartao(undefined, COMPLETO.minPeriodDays ?? undefined);

test("R1 o mesmo total no cartão, no cartão de preço da página e na barra do celular, em três durações", () => {
  for (const meses of [1, 3, 6]) {
    const cartao = totalDoCartao(COMPLETO, meses);
    const pagina = totalDaPagina(COMPLETO, meses);
    assert.equal(cartao.valor, MENSAL * meses, `cartão ${meses}`);
    assert.equal(pagina.valor, cartao.valor, `página = cartão, ${meses} meses`);
    assert.match(pagina.texto, new RegExp(`^Total por ${meses} (mês|meses)`));
    const barra = barraFixaImovel({ monthlyPrice: COMPLETO.monthlyPrice, totalMensal: MENSAL, meses, textoDoTotal: pagina.texto, exemplo: false, candidatouSe: false });
    assert.equal(barra.estadia, pagina.texto, `barra = página, ${meses} meses`);
  }
  // Sem datas, a página abre na estadia mínima e di-lo como o cartão sem duração.
  assert.equal(MINIMO, 3);
  assert.deepEqual(totalDaPagina(COMPLETO, MINIMO), totalDoCartao(COMPLETO));
  assert.equal(totalDaPagina(COMPLETO, MINIMO).texto, `Total por 3 meses (estadia mínima): ${totalDoCartao(COMPLETO).texto.split(": ")[1]}`);
  // A página e a barra escrevem o total por esta função (nunca o resumo da estadia com as limpezas somadas).
  // Asserções alteradas (4420 delta 2): o topo da caixa mudou-se para o componente partilhado com a prévia do Passo 10
  // (caixa-do-total.tsx), e com datas usa a mesma função (totalDaPagina com dias); a barra recebe o texto em textoDoTotal.
  const caixa = ler("src/components/property/caixa-do-total.tsx");
  // Asserção alterada (A20, 16/12): a caixa lê valorETotalDoAnuncio (que usa totalDaPagina por dentro) para o "Valor por …" e o "Total da estadia, com as limpezas".
  assert.match(caixa, /const total = temTotal \? valorETotalDoAnuncio\(property, meses, dias\) : null;/);
  // O span do total só leva o total (a linha das limpezas é outro elemento, R2): fecha logo depois do texto.
  // Asserção alterada (4420 delta 3, t1603): o span do total leva SÓ o texto (o "·" ficou fora, num span aria-hidden).
  // Antes: /data-testid="cartao-lateral-estadia">\s*\{" "\}\s*· \{total\.texto\}\s*<\/span>/.
  // Asserção alterada (A20, 16/12): o span leva o "Valor por …" (total.valor.texto); o total da estadia vem por baixo.
  assert.match(caixa, /<span data-testid="cartao-lateral-estadia">\{total\.valor\.texto\}<\/span>/);
  assert.doesNotMatch(caixa, /resumoEmMeses\(estadia/);
  const pagina = ler("src/app/(public)/imoveis/[id]/property-detail.tsx");
  // Asserção alterada (A20, 16/12): a barra recebe o "Valor por …" da função do anúncio.
  assert.match(pagina, /textoDoTotal: valorETotalDoAnuncio\(property, meses, estadiaSelecao\?\.dias \?\? null\)\.valor\.texto/);
  assert.doesNotMatch(pagina, /totalPeriodo: estadiaSelecao \? estadiaSelecao\.total : estadiaDoImovel/);
});

test("R2 a linha das limpezas únicas fica à parte, logo abaixo do total, e fora dele (sem um terceiro total)", () => {
  assert.deepEqual(limpezasUnicasDoAnuncio(COMPLETO), {
    valor: 700,
    linha: `Limpezas de entrada e saída (uma vez): ${formatBRL(700)}`,
    aviso: "+ limpezas de entrada e saída",
  });
  assert.deepEqual(limpezasUnicasDoAnuncio(SO_ENTRADA), { valor: 450, linha: `Limpeza de entrada (uma vez): ${formatBRL(450)}`, aviso: "+ limpeza de entrada" });
  assert.deepEqual(limpezasUnicasDoAnuncio(SO_SAIDA), { valor: 250, linha: `Limpeza de saída (uma vez): ${formatBRL(250)}`, aviso: "+ limpeza de saída" });
  assert.equal(limpezasUnicasDoAnuncio(SEM_LIMPEZAS), null);
  // Fora do total: o total da página é mensal × N, sem os 700.
  for (const meses of [1, 3, 6]) assert.equal(totalDaPagina(COMPLETO, meses).valor, MENSAL * meses);
  // Asserções alteradas (4420 delta 2): o topo mudou-se para caixa-do-total.tsx (partilhado com a prévia do Passo 10);
  // a ordem total → limpezas → "não segura dinheiro" lê-se no componente e no sítio onde a caixa o põe.
  const caixa = ler("src/components/property/caixa-do-total.tsx");
  assert.match(caixa, /const limpezas = total \? limpezasUnicasDoAnuncio\(property\) : null;/);
  assert.match(caixa, /data-testid="linha-limpezas-unicas"[^>]*>\s*\{limpezas\.linha\}/);
  const iTotal = caixa.indexOf('data-testid="cartao-lateral-estadia">');
  const iLinha = caixa.indexOf('data-testid="linha-limpezas-unicas"');
  assert.ok(iTotal > 0 && iTotal < iLinha, "a linha das limpezas logo abaixo do total");
  const card = ler("src/components/property/price-card.tsx");
  const iCaixa = card.indexOf("<CaixaDoTotal");
  const iNaoSegura = card.indexOf('data-testid="cartao-nao-segura"');
  assert.ok(iCaixa > 0 && iCaixa < iNaoSegura, "a caixa do total antes do resto");
  // Sem um terceiro total: a conta do período não soma as limpezas (fica N × o mês; com datas, a conta sem elas).
  assert.match(caixa, /<FormulaDoTotal conta=\{total\.conta\} testid="cartao-lateral-estadia-conta" \/>/);
  assert.equal(totalDaPagina(COMPLETO, 3).conta, `3 × ${formatBRL(MENSAL)}`);
  assert.doesNotMatch(caixa, /<FormulaDoTotal conta=\{estadia\.conta\}/);
});

test("R3 o aviso do cartão só com limpezas obrigatórias (as do anúncio), sem valor", () => {
  assert.equal(modeloDoCartao(COMPLETO, 3).avisoLimpezas, "+ limpezas de entrada e saída");
  assert.equal(modeloDoCartao(SO_ENTRADA, 3).avisoLimpezas, "+ limpeza de entrada");
  assert.equal(modeloDoCartao(SEM_LIMPEZAS, 3).avisoLimpezas, null);
  const cartao = ler("src/components/property-card.tsx");
  // Asserção alterada (E1358, decisão do Daniel de 07/12: cartão da /buscar no padrão Furnished Finder): a linha "+ limpezas" saiu do cartão; o
  // aviso segue no modelo (e na página do imóvel). A função não mudou.
  assert.doesNotMatch(cartao, /cartao-limpezas-unicas|avisoLimpezas/);
  for (const p of [COMPLETO, SO_ENTRADA, SO_SAIDA]) assert.doesNotMatch(modeloDoCartao(p, 3).avisoLimpezas ?? "", /R\$|\d/, "o aviso não leva valor");
  // O total do cartão continua sem as limpezas.
  assert.equal(modeloDoCartao(COMPLETO, 3).totalCartao.valor, MENSAL * 3);
});

test("R4 a linha da caução, com o texto aprovado", () => {
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2139): antes "em partes"; a caução lê-se à vista, no início de cada bloco.
  // Asserção alterada (decisão do Gerente de 13/12/2026, dúvidas do #4733: a "conferência de saída" do texto da caução cai na regra da vistoria; a frase diz "vistoria de saída").
  // ASSERÇÃO ALTERADA (vistoria em tudo, decisão do Daniel de 13/12): a linha diz vistoria de saída.
  assert.equal(LINHA_CAUCAO, `Caução: ${REGRA_CAUCAO}, paga à vista, no início de cada bloco. A devolução acontece no fim, depois da vistoria de saída.`);
  const caixa = ler("src/components/property/price-card.tsx");
  assert.match(caixa, /data-testid="linha-caucao"[^>]*>\{LINHA_CAUCAO\}/);
  assert.doesNotMatch(caixa, /NOTA_CAUCAO_DEVOLUCAO/, "a devolução já vai na linha da caução (sem repetir)");
});
