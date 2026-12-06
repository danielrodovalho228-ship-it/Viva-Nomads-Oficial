/* Roda: node --test src/lib/i3-total-cartao-taxa.test.ts
  I3 — delta da Charlie (ORDEM-DUET-1998, validado pelo coordenador em 05/12; reforçado nas ORDEM-DUET-2000/2001):
    1. "Sem taxa de plataforma para você." uma vez só, na caixa de preço do ANÚNCIO, logo abaixo do "Total por mês";
       nunca nos cartões.
    2. O total do cartão = o "Total por mês" do anúncio (aluguel + encargos do morador, a MESMA função) × a duração.
       Com duração na busca: "Total por {duração}: R$ {valor}"; sem ela, o mínimo do anúncio, dito como tal.
       Encargos estimados → "aprox." ao lado do valor. A caução NUNCA entra em total nenhum; fica só na página do
       anúncio, em linha separada: "Caução: {REGRA_CAUCAO}".
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { calcularTotalMensal, calcularTudoIncluido } from "./precos.ts";
import { modeloDoCartao, totalDoCartao } from "./cartao-modelo.ts";
import { caucaoDoPrimeiroBloco, LINHA_CAUCAO } from "./reserva-imovel.ts";
import { REGRA_CAUCAO } from "./caucao-regra.ts";
import { TEXTO_SEM_TAXA_PLATAFORMA } from "./precos.ts";
import { formatBRL } from "./utils.ts";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import type { Property } from "./types.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(join(process.cwd(), p), "utf8"));

/** Anúncio com tudo o que pode tentar entrar no total: condomínio, contas estimadas, pacote de limpeza, limpezas únicas e caução. */
const COMPLETO = {
  id: "i3-completo",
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

/** Contas medidas à parte: nenhum encargo estimado no total. */
const MEDIDAS = { ...COMPLETO, id: "i3-medidas", utilitiesMode: "metered", utilitiesEstimate: 0, limpezaEstadia: null } as unknown as Property;

const MENSAL = calcularTotalMensal(COMPLETO).total;

test("T0 o total por mês do cartão é o da caixa de preço do anúncio (a mesma função)", () => {
  assert.equal(MENSAL, 3200 + 480 + 280 + 300);
  assert.equal(MENSAL, calcularTudoIncluido(COMPLETO).total);
});

test("T1 total do cartão = total por mês × duração, em três durações escolhidas na busca", () => {
  for (const meses of [1, 3, 6]) {
    const t = totalDoCartao(COMPLETO, meses);
    assert.equal(t.valor, MENSAL * meses, `${meses} meses`);
    assert.equal(t.meses, meses);
    assert.equal(t.minimo, false);
    const dur = meses === 1 ? "1 mês" : `${meses} meses`;
    assert.equal(t.texto, `Total por ${dur}: ${formatBRL(MENSAL * meses)} aprox.`);
  }
});

test("T2 sem duração na busca: o mínimo do anúncio, dito como tal", () => {
  const t = totalDoCartao(COMPLETO);
  assert.equal(t.meses, 3);
  assert.equal(t.minimo, true);
  assert.equal(t.valor, MENSAL * 3);
  assert.equal(t.texto, `Total por 3 meses (estadia mínima): ${formatBRL(MENSAL * 3)} aprox.`);
  const semMinimo = totalDoCartao({ ...MEDIDAS, minPeriodDays: null } as unknown as Property);
  assert.equal(semMinimo.meses, 1);
  assert.match(semMinimo.texto, /^Total por 1 mês \(estadia mínima\): /);
  // O cartão sem duração na busca diz o mínimo COMO mínimo (o modelo não passa o mínimo como se fosse a duração escolhida).
  assert.deepEqual(modeloDoCartao(COMPLETO).totalCartao, totalDoCartao(COMPLETO));
  assert.equal(modeloDoCartao(COMPLETO).totalCartao.minimo, true);
});

test("T3 'aprox.' só com encargos estimados (contas fixas por estimativa)", () => {
  assert.match(totalDoCartao(COMPLETO, 3).texto, / aprox\.$/);
  assert.equal(totalDoCartao(COMPLETO, 3).aprox, true);
  const m = totalDoCartao(MEDIDAS, 3);
  assert.equal(m.aprox, false);
  assert.doesNotMatch(m.texto, /aprox/);
  assert.equal(m.valor, calcularTotalMensal(MEDIDAS).total * 3);
});

test("T4 a caução NUNCA entra no total (nem as limpezas únicas, que são da página)", () => {
  const caucao = caucaoDoPrimeiroBloco(COMPLETO.monthlyPrice, COMPLETO.minPeriodDays)!;
  assert.ok(caucao.valor > 0, "o anúncio tem caução");
  for (const meses of [1, 3, 6]) {
    const t = totalDoCartao(COMPLETO, meses);
    assert.notEqual(t.valor, MENSAL * meses + caucao.valor);
    assert.equal(t.valor, MENSAL * meses);
  }
  // O modelo do cartão expõe o mesmo total, e a fonte do total do cartão não lê caução nenhuma.
  assert.deepEqual(modeloDoCartao(COMPLETO, 3).totalCartao, totalDoCartao(COMPLETO, 3));
  const fonte = ler("src/lib/cartao-modelo.ts");
  const corpo = fonte.slice(fonte.indexOf("export function totalDoCartao"), fonte.indexOf("export function modeloDoCartao"));
  assert.doesNotMatch(corpo, /cau[cç][aã]o|deposit/i);
});

test("T5 a frase da taxa: uma vez só, na caixa de preço do anúncio, logo abaixo do Total por mês; nunca no cartão", () => {
  assert.equal(TEXTO_SEM_TAXA_PLATAFORMA, "Sem taxa de plataforma para você.");
  const caixa = ler("src/components/property/price-card.tsx");
  assert.equal(caixa.split("TEXTO_SEM_TAXA_PLATAFORMA}").length - 1, 1, "uma vez só na caixa");
  // Logo abaixo do "Total por mês" (o fecho da lista total-mensal) e antes da nota do IPTU.
  const iTotal = caixa.indexOf('data-testid="total-por-mes"');
  const iFrase = caixa.indexOf("TEXTO_SEM_TAXA_PLATAFORMA}");
  const iIptu = caixa.indexOf('data-testid="iptu-nota"');
  assert.ok(iTotal > 0 && iTotal < iFrase && iFrase < iIptu, "a frase fica entre o Total por mês e a nota do IPTU");
  assert.doesNotMatch(caixa, /R\$ 0 de taxa para você: o morador não paga nada à plataforma/, "sem a frase antiga repetida");
  for (const arq of ["src/components/property-card.tsx", "src/lib/cartao-modelo.ts"]) {
    const f = ler(arq);
    assert.doesNotMatch(f, /TEXTO_SEM_TAXA_PLATAFORMA|Sem taxa de plataforma/, `${arq} não tem a frase`);
  }
});

test("T6 o cartão escreve o total pelo modelo (totalCartao) e não fala de caução; a página tem a linha 'Caução: {REGRA}'", () => {
  const cartao = ler("src/components/property-card.tsx");
  assert.match(cartao, /\{m\.totalCartao\.texto\}/);
  assert.doesNotMatch(cartao, /\{m\.totalEstadia\.texto\}/);
  assert.doesNotMatch(cartao, /cau[cç][aã]o/i);
  // Asserção alterada (I3 regra final, ORDEM-DUET-2004): a linha da caução leva o texto aprovado inteiro (i3-regra-final R4).
  assert.ok(LINHA_CAUCAO.startsWith(`Caução: ${REGRA_CAUCAO}, `));
  const caixa = ler("src/components/property/price-card.tsx");
  assert.match(caixa, /data-testid="linha-caucao"[^>]*>\s*\{LINHA_CAUCAO\}/);
});
