/*
  Mapa da transformação do modelo do dinheiro, passo 1 (docs/mapa-transformacao-modelo-do-dinheiro.md, ordem de
  construção, 1): o que se prepara atrás de chaves DESLIGADAS, sem nada mudar no que o público vê e sem chamada nova ao
  Asaas. Três peças:
   (a) os dois lugares novos das cláusulas, só o lugar, sem texto jurídico;
   (b) a ordem de libertação da caução, só como estado (não move dinheiro);
   (c) o cronograma da E641 reaproveitado como plano das parcelas com a divisão na origem (não cobra).
  Roda: node --test src/lib/modelo-dinheiro/passo1.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { CLAUSULAS_PLACEHOLDER, CLAUSULAS_MODELO_NOVO, clausulasPrevistas } from "../modelos-contrato.ts";
import { ordemDeLibertacao } from "../caucao/ordem-libertacao.ts";
import { parcelasComDivisaoNaOrigem } from "../cobranca-mensal/parcelas-na-origem.ts";
import { cronogramaMensal } from "../cobranca-mensal/regras.ts";
import * as flags from "../flags.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { CHAVES_AMBIENTE } from "../../config/chaves-ambiente.ts";

const ler = (p: string) => readFileSync(p, "utf8");
const centavos = (n: number) => Math.round(n * 100);

// ── as chaves ─────────────────────────────────────────────────────────────────────────────
test("as duas chaves novas existem, desligadas por omissão, e aparecem na lista só de leitura do admin", () => {
  assert.equal(flags.CAUCAO_CUSTODIA_ATIVA, false);
  assert.equal(flags.DIVISAO_NA_ORIGEM_ATIVA, false);
  const f = ler("src/lib/flags.ts");
  assert.match(f, /CAUCAO_CUSTODIA_ATIVA = process\.env\.NEXT_PUBLIC_CAUCAO_CUSTODIA_ATIVA === "on"/);
  assert.match(f, /DIVISAO_NA_ORIGEM_ATIVA = process\.env\.NEXT_PUBLIC_DIVISAO_NA_ORIGEM_ATIVA === "on"/);
  const nomes = CHAVES_AMBIENTE.map((c) => c.nome);
  assert.ok(nomes.includes("CAUCAO_CUSTODIA_ATIVA"));
  assert.ok(nomes.includes("DIVISAO_NA_ORIGEM_ATIVA"));
});

// ── (a) as cláusulas ──────────────────────────────────────────────────────────────────────
test("(a) as cinco cláusulas de hoje ficam iguais; os dois lugares novos têm as chaves certas", () => {
  assert.deepEqual(CLAUSULAS_PLACEHOLDER.map((c) => c.key), ["ocupacao", "posse", "mobilia", "sublocacao", "lgpd"]);
  assert.deepEqual(
    CLAUSULAS_MODELO_NOVO.map((c) => [c.key, c.titulo, c.chave]),
    [
      ["caucao_custodia", "Caução: custódia e devolução", "CAUCAO_CUSTODIA_ATIVA"],
      ["pagamento_divisao", "Pagamento pela plataforma e divisão na origem", "DIVISAO_NA_ORIGEM_ATIVA"],
    ],
  );
});

test("(a) com as chaves desligadas, a lista prevista é exatamente a de hoje (nada muda na tela)", () => {
  assert.deepEqual(clausulasPrevistas({ custodia: false, divisao: false }), CLAUSULAS_PLACEHOLDER);
  assert.deepEqual(clausulasPrevistas(), CLAUSULAS_PLACEHOLDER);
});

test("(a) cada chave traz só o seu lugar, no fim da lista", () => {
  assert.deepEqual(clausulasPrevistas({ custodia: true, divisao: false }).map((c) => c.key).slice(5), ["caucao_custodia"]);
  assert.deepEqual(clausulasPrevistas({ custodia: false, divisao: true }).map((c) => c.key).slice(5), ["pagamento_divisao"]);
  assert.deepEqual(clausulasPrevistas({ custodia: true, divisao: true }).map((c) => c.key).slice(5), ["caucao_custodia", "pagamento_divisao"]);
});

test("(a) os lugares novos não trazem texto jurídico: a nota diz que o texto é da advogada", () => {
  for (const c of CLAUSULAS_MODELO_NOVO) assert.match(c.nota, /texto .*advogada/i, c.key);
  assert.doesNotMatch(ler("src/lib/modelos-contrato.ts"), /comiss|taxa de servi/i);
});

test("(a) a tela do fechamento lê a lista pela função, com as duas chaves", () => {
  const s = ler("src/app/(dashboard)/dashboard/fechamento/closing-flow.tsx");
  assert.match(s, /clausulasPrevistas\(\{ custodia: CAUCAO_CUSTODIA_ATIVA, divisao: DIVISAO_NA_ORIGEM_ATIVA \}\)\.map/);
  assert.doesNotMatch(s, /CLAUSULAS_PLACEHOLDER\.map/);
});

// ── (b) a ordem de libertação ─────────────────────────────────────────────────────────────
const base = { caucao: 3000, itens: [] as { valor: number; status: string }[], fim: null, respostasEm: null, avisoParecerEm: null, agora: new Date("2027-03-10T12:00:00Z") };

test("(b) chave desligada: não há ordem (null), seja qual for o acerto", () => {
  assert.equal(ordemDeLibertacao({ ...base, parecer: "sem_desconto" }), null);
  assert.equal(ordemDeLibertacao({ ...base, parecer: "sem_desconto" }, false), null);
});

test("(b) sem parecer: aguarda o termo", () => {
  assert.deepEqual(ordemDeLibertacao({ ...base, parecer: null }, true), { estado: "aguardando_termo" });
});

test("(b) sem desconto ou silêncio do dono: tudo ao morador", () => {
  for (const parecer of ["sem_desconto", "silencio"] as const) {
    assert.deepEqual(ordemDeLibertacao({ ...base, parecer }, true), { estado: "pronta", caucao: 3000, aoMorador: 3000, aoProprietario: 0, origem: parecer });
  }
});

test("(b) descontos com a janela de resposta aberta: aguarda o termo", () => {
  const itens = [{ valor: 400, status: "pedido" }];
  assert.deepEqual(ordemDeLibertacao({ ...base, parecer: "com_descontos", itens, avisoParecerEm: "2027-03-09T12:00:00Z" }, true), { estado: "aguardando_termo" });
});

test("(b) descontos aceitos (respostas enviadas): só o dano provado vai ao dono; o retirado não conta", () => {
  const itens = [{ valor: 400.1, status: "aceito" }, { valor: 200, status: "retirado" }, { valor: 99.95, status: "sem_resposta" }];
  const o = ordemDeLibertacao({ ...base, parecer: "com_descontos", itens, respostasEm: "2027-03-09T12:00:00Z" }, true);
  assert.deepEqual(o, { estado: "pronta", caucao: 3000, aoMorador: 2499.95, aoProprietario: 500.05, origem: "aceitos" });
});

test("(b) item contestado sem fim da disputa: aguarda o termo; com o fim, vale o valor fixado", () => {
  const itens = [{ valor: 800, status: "contestado" }];
  assert.deepEqual(ordemDeLibertacao({ ...base, parecer: "com_descontos", itens, respostasEm: "2027-03-09T12:00:00Z" }, true), { estado: "aguardando_termo" });
  const fim = { saida: "acordo" as const, valor: 2600 };
  assert.deepEqual(ordemDeLibertacao({ ...base, parecer: "com_descontos", itens, fim }, true), { estado: "pronta", caucao: 3000, aoMorador: 2600, aoProprietario: 400, origem: "acordo" });
});

test("(b) as duas partes somam sempre a caução, ao centavo, e nenhuma é negativa", () => {
  const casos = [0, 0.01, 1234.56, 2999.99, 3000, 3500];
  for (const v of casos) {
    const o = ordemDeLibertacao({ ...base, parecer: "com_descontos", itens: [{ valor: v, status: "aceito" }], respostasEm: "x" }, true);
    assert.ok(o && o.estado === "pronta");
    assert.equal(centavos(o.aoMorador) + centavos(o.aoProprietario), centavos(3000), String(v));
    assert.ok(o.aoMorador >= 0 && o.aoProprietario >= 0, String(v));
  }
});

test("(b) um valor fixado acima da caução nunca liberta mais do que a caução", () => {
  const fim = { saida: "juizado" as const, valor: 3200 };
  assert.deepEqual(ordemDeLibertacao({ ...base, parecer: "com_descontos", itens: [{ valor: 500, status: "contestado" }], fim }, true), { estado: "pronta", caucao: 3000, aoMorador: 3000, aoProprietario: 0, origem: "juizado" });
});

// ── (c) o cronograma com a divisão ────────────────────────────────────────────────────────
const contrato = { checkin: "2027-01-10", checkout: "2027-05-25", aluguelMensal: 3333.33, taxa: 0.12 };

test("(c) chave desligada: não há plano (null)", () => {
  assert.equal(parcelasComDivisaoNaOrigem(contrato), null);
  assert.equal(parcelasComDivisaoNaOrigem(contrato, {}, false), null);
});

test("(c) reaproveita o cronograma da E641 parcela a parcela (mesmas datas, valores e taxa)", () => {
  const plano = parcelasComDivisaoNaOrigem(contrato, {}, true);
  const c = cronogramaMensal(contrato, { minDias: 30 });
  assert.ok(plano && plano.ok && c.ok);
  assert.deepEqual(plano.parcelas.map((p) => [p.numero, p.venceEm, p.tipo, p.valor, p.parteViva]), c.parcelas.map((p) => [p.numero, p.venceEm, p.tipo, p.valor, p.taxaViva]));
});

test("(c) em cada parcela, a parte da Viva + a do proprietário = o valor, ao centavo", () => {
  const plano = parcelasComDivisaoNaOrigem(contrato, {}, true);
  assert.ok(plano && plano.ok);
  for (const p of plano.parcelas) {
    assert.equal(centavos(p.parteViva) + centavos(p.parteProprietario), centavos(p.valor), String(p.numero));
    assert.ok(p.parteProprietario > 0);
  }
  assert.equal(plano.parcelas[0].parteViva, 400);
  assert.equal(plano.parcelas[0].parteProprietario, 2933.33);
});

test("(c) a parte do proprietário é exata ao centavo, sem resto de vírgula flutuante", () => {
  const plano = parcelasComDivisaoNaOrigem({ ...contrato, aluguelMensal: 4321.09 }, {}, true);
  assert.ok(plano && plano.ok);
  assert.equal(plano.parcelas[0].parteViva, 518.53);
  assert.equal(plano.parcelas[0].parteProprietario, 3802.56);
});

// ASSERÇÃO ALTERADA (resposta 4 do Gerente ao #4728): o plano das parcelas vale para TODAS as estadias, de 30 a 180 dias,
// como a forma de pagamento do dono (E647). Antes, uma estadia de 50 dias era recusada como no padrão da E641 (91).
test("(c) o plano vale a partir de 30 dias (como a E647), não só de 91 a 180", () => {
  const curto = { ...contrato, checkout: "2027-03-01" };
  const p = parcelasComDivisaoNaOrigem(curto, {}, true);
  assert.ok(p && p.ok, "uma estadia de 50 dias tem plano");
  assert.deepEqual(p, parcelasComDivisaoNaOrigem(curto, { minDias: 30 }, true));
  const trinta = parcelasComDivisaoNaOrigem({ ...contrato, checkout: "2027-02-09" }, {}, true);
  assert.ok(trinta && trinta.ok, "30 dias tem plano");
  assert.deepEqual(parcelasComDivisaoNaOrigem({ ...contrato, checkout: "2027-02-08" }, {}, true), cronogramaMensal({ ...contrato, checkout: "2027-02-08" }, { minDias: 30 }));
  assert.equal(cronogramaMensal(curto).ok, false, "o padrão da E641 (91) não mudou");
});

test("(c) a recusa do cronograma passa igual (acima do teto de 180 dias)", () => {
  const longo = { ...contrato, checkout: "2027-12-31" };
  const r = parcelasComDivisaoNaOrigem(longo, {}, true);
  assert.ok(r && !r.ok);
  assert.deepEqual(r, cronogramaMensal(longo, { minDias: 30 }));
});

// ── nada de dinheiro novo ─────────────────────────────────────────────────────────────────
test("nenhuma das peças chama o Asaas, faz fetch ou escreve no banco", () => {
  for (const f of ["src/lib/caucao/ordem-libertacao.ts", "src/lib/cobranca-mensal/parcelas-na-origem.ts"]) {
    const s = fonteSemComentarios(ler(f));
    assert.doesNotMatch(s, /asaas|fetch\(|supabase|\.insert\(|\.update\(|\.rpc\(|"use server"/i, f);
  }
});

test("nenhuma tela usa ainda a ordem de libertação nem o plano das parcelas", () => {
  const todos = (d: string): string[] =>
    readdirSync(d).flatMap((n) => {
      const p = join(d, n);
      return statSync(p).isDirectory() ? todos(p) : /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
    });
  const usos = todos("src").filter((f) => /ordemDeLibertacao|parcelasComDivisaoNaOrigem/.test(ler(f))).sort();
  assert.deepEqual(usos, ["src/lib/caucao/ordem-libertacao.ts", "src/lib/cobranca-mensal/parcelas-na-origem.ts"]);
});
