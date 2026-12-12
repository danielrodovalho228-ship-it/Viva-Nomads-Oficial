/*
  E1415 (ORDEM-DUET-2370, adendas 2374 e 2376; ordem formal 2378) — as travas do lado do site.
   A1  um dono com DOIS imóveis compatíveis recebe UM aviso que mostra os dois (2374);
   A2  até 3 nomes e depois "e mais N"; o de maior nota primeiro; um imóvel nunca aparece duas vezes;
   A3  o orçamento corta a 100%: 105% não avisa; 100% avisa; sem o total do cartão lido, não avisa (falha fechada);
   A4  o total é o do CARTÃO (calcularTudoIncluido, por totalMesDaLinha): a limpeza durante a estadia entra; a caução e
       as limpezas avulsas (preparação, saída) não entram;
   A5  só 'compativel' avisa ('quase' fica no mural); o dono com os avisos de pedidos desligados não é avisado;
   A6  a duração (M10): "quanto tempo quero ficar" = X; o anúncio serve se mínimo ≤ X ≤ máximo, pela MESMA função dos
       pedidos (cabeNoPrazo), na busca e no contador da tela; o grupo chama-se "Quanto tempo você quer ficar?".
  A regra do banco (cidade, período pela ocupação única, orçamento, opcionais, apagados, teste/real) tem a prova
  EXECUTADA da 0388: tests/e2e/fixtures/prova-0388.ts (laboratório, T2380) e scripts locais de mutantes.
  Roda: node --test src/lib/pedidos/e1415-aviso-pedido.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { avisosDoPedido, cabeNoOrcamento, listaDosImoveis, textoDoAviso, MAX_IMOVEIS_NO_AVISO } from "./aviso-dono.ts";
import type { ParCompat } from "./compatibilidade.ts";
import { totalMesDaLinha } from "../precos.ts";
import { cabeNoPrazo, MAX_DIAS_PADRAO, MIN_DIAS_PADRAO } from "./prazo.ts";
import { CASOS_PRAZO, CASOS_TOTAL } from "./casos-e1415.ts";
import { cabeNaEstadia, OPCOES_ESTADIA } from "../busca/painel-filtros.ts";
import { avaliarImovel, type ImovelDaCidade } from "./contador.ts";

const DONO = "d0000000-0000-4000-8000-000000000001";
const OUTRO = "d0000000-0000-4000-8000-000000000002";

function par(imovel: string, dono: string, extra: Partial<ParCompat> = {}): ParCompat {
  return {
    pedido_id: "p0000000-0000-4000-8000-000000000001", imovel_id: imovel, dono_id: dono, titulo: `Imóvel ${imovel}`,
    situacao: "compativel", nota: 50, motivo: null, total_mensal: 2800, orcamento: 3500, vagas: 4, ocupantes: 2,
    prazo_dias: 60, min_dias: 30, max_dias: 180, entrada: "2027-02-01", disponivel_desde: null, ...extra,
  };
}
const totais = (m: Record<string, number>) => new Map(Object.entries(m));
const porta = (t: Record<string, number>, desligados: string[] = []) => ({ totalDoCartao: totais(t), donosDesligados: new Set(desligados) });

test("A1 (2374). dono com dois imóveis compatíveis → UM aviso que mostra os dois", () => {
  // O caso da prova ao vivo: R$ 3.100 (nota maior) e R$ 2.800 do mesmo dono; antes só o primeiro aparecia.
  const pares = [par("caro", DONO, { titulo: "Central 3100", nota: 70 }), par("barato", DONO, { titulo: "Saraiva 2800", nota: 60 })];
  const avisos = avisosDoPedido(pares, porta({ caro: 3100, barato: 2800 }));
  assert.equal(avisos.length, 1, "um aviso por dono");
  assert.deepEqual(avisos[0].imoveis.map((i) => i.imovel_id), ["caro", "barato"], "os dois imóveis no mesmo aviso");
  assert.equal(textoDoAviso(avisos[0].imoveis.map((i) => i.titulo)), "Combina com “Central 3100” e “Saraiva 2800”");
});

test("A2 (2374). até 3 nomes, depois 'e mais N'; maior nota primeiro; donos separados; sem repetidos", () => {
  assert.equal(MAX_IMOVEIS_NO_AVISO, 3);
  assert.equal(listaDosImoveis(["A"]), "“A”");
  assert.equal(listaDosImoveis(["A", "B", "C"]), "“A”, “B” e “C”");
  assert.equal(listaDosImoveis(["A", "B", "C", "D", "E"]), "“A”, “B”, “C” e mais 2");
  const pares = [
    par("i1", DONO, { nota: 10 }), par("i2", DONO, { nota: 90 }), par("i3", DONO, { nota: 50 }), par("i4", DONO, { nota: 70 }),
    par("i2", DONO, { nota: 90 }), par("j1", OUTRO, { nota: 40 }),
  ];
  const avisos = avisosDoPedido(pares, porta({ i1: 1, i2: 1, i3: 1, i4: 1, j1: 1 }));
  assert.equal(avisos.length, 2);
  const meu = avisos.find((a) => a.dono_id === DONO)!;
  assert.deepEqual(meu.imoveis.map((i) => i.imovel_id), ["i2", "i4", "i3", "i1"], "ordem pela nota; o i2 uma vez só");
  assert.match(textoDoAviso(meu.imoveis.map((i) => i.titulo)), /e mais 1$/);
});

test("A3. o orçamento corta a 100% pelo total do cartão: 105% não avisa, 100% avisa, sem total não avisa", () => {
  assert.equal(cabeNoOrcamento(3500, 3500), true, "100%");
  assert.equal(cabeNoOrcamento(3675, 3500), false, "105%");
  assert.equal(cabeNoOrcamento(3500.01, 3500), false, "um centavo acima");
  assert.equal(cabeNoOrcamento(undefined, 3500), false, "sem o total lido");
  assert.equal(cabeNoOrcamento(100, 0), false, "pedido sem orçamento");
  const pares = [par("a105", DONO), par("a100", OUTRO), par("semTotal", OUTRO)];
  const avisos = avisosDoPedido(pares, porta({ a105: 3675, a100: 3500 }));
  assert.deepEqual(avisos.map((a) => [a.dono_id, a.imoveis.map((i) => i.imovel_id)]), [[OUTRO, ["a100"]]]);
});

test("A4. o total é o do cartão: limpeza durante a estadia entra; caução e limpezas avulsas não", () => {
  const linha = {
    monthly_price: 2400, condo_fee: 300, utilities_mode: "fixed", utilities_estimate: 100,
    limpeza_estadia: { porMes: 2, inclui: "", valorMes: 200 },
    // Fora do total por mês: a caução e as limpezas de uma vez só.
    deposit_amount: 5000, prep_fee: 250, checkout_cleaning_fee: 300, checkout_cleaning_enabled: true,
  };
  assert.equal(totalMesDaLinha(linha), 3000, "2.400 + 300 + 100 + 200");
  assert.equal(totalMesDaLinha({ ...linha, utilities_mode: "measured" }), 2900, "contas medidas não entram");
  assert.equal(totalMesDaLinha({ ...linha, limpeza_estadia: null }), 2800, "sem pacote de limpeza");
  assert.equal(totalMesDaLinha({ ...linha, limpeza_estadia: { porMes: 3, valorMes: 200 } }), 2800, "pacote inválido (3/mês) não entra, como no cartão");
  // A mesma tabela corre no banco (total_mes_do_cartao, prova da 0388).
  for (const c of CASOS_TOTAL) assert.equal(totalMesDaLinha(c.linha), c.total, c.nome);
});

test("A5. só 'compativel' avisa; o dono com os avisos de pedidos desligados fica fora", () => {
  const pares = [par("q", DONO, { situacao: "quase" }), par("d", DONO, { situacao: "demais" }), par("ok", OUTRO)];
  assert.deepEqual(avisosDoPedido(pares, porta({ q: 1, d: 1, ok: 1 })).map((a) => a.dono_id), [OUTRO]);
  assert.deepEqual(avisosDoPedido(pares, porta({ q: 1, d: 1, ok: 1 }, [OUTRO])), [], "desligado: nenhum aviso");
});

test("A6 (M10). a duração: mínimo ≤ X ≤ máximo, pela função dos pedidos, na busca e no contador", () => {
  assert.equal(MIN_DIAS_PADRAO, 30);
  assert.equal(MAX_DIAS_PADRAO, 180);
  for (const c of CASOS_PRAZO) {
    assert.equal(cabeNoPrazo({ minDias: c.min, maxDias: c.max }, c.dias), c.cabe, c.nome);
    // Na busca, X é a opção escolhida; o anúncio sem mínimo/máximo usa os mesmos padrões.
    assert.equal(cabeNaEstadia({ minPeriodDays: c.min ?? undefined, maxPeriodDays: c.max }, c.dias), c.cabe, `busca: ${c.nome}`);
  }
  // O defeito de antes: máximo de 90 dias aparecia para "3–4 meses" (120), pela folga de 30 dias.
  assert.equal(cabeNaEstadia({ minPeriodDays: 30, maxPeriodDays: 90 }, 120), false);
  assert.deepEqual(OPCOES_ESTADIA.map((o) => o.valor), [60, 120, 180]);
  const im: ImovelDaCidade = {
    total: 1000, minDias: 30, maxDias: 90, maxHospedes: 4, aceitaPets: true, aceitaCriancas: true, faixasAceitas: [],
    disponivelDesde: null, disponivelAte: null, ocupadoNoPeriodo: false,
  } as ImovelDaCidade;
  const rasc = { dataInicio: "2027-02-01", ocupantes: 2, orcamento: 2000, pets: false, criancas: false };
  assert.equal(avaliarImovel({ ...rasc, prazoMeses: 3 }, im).ok.prazo, true, "90 dias cabe no máximo de 90");
  assert.equal(avaliarImovel({ ...rasc, prazoMeses: 4 }, im).ok.prazo, false, "120 dias não cabe");
  // O contador é puro (E1116): a cópia da regra bate com cabeNoPrazo em todos os casos (padrões aplicados pela leitura).
  for (const c of CASOS_PRAZO.filter((x) => x.dias % 30 === 0)) {
    const lido = { ...im, minDias: c.min ?? MIN_DIAS_PADRAO, maxDias: c.max ?? MAX_DIAS_PADRAO };
    assert.equal(avaliarImovel({ ...rasc, prazoMeses: c.dias / 30 }, lido).ok.prazo, c.cabe, `contador: ${c.nome}`);
  }
  const folha = readFileSync(new URL("../../components/busca/folha-busca.tsx", import.meta.url), "utf8");
  assert.match(folha, />Quanto tempo você quer ficar\?</, "o rótulo do grupo (proposta do coordenador)");
  assert.doesNotMatch(folha, />Por quanto tempo\?</);
});

test("A3/contador. a estimativa da tela corta o orçamento a 100%, como o aviso", () => {
  const im = {
    total: 3675, minDias: 30, maxDias: 180, maxHospedes: 4, aceitaPets: true, aceitaCriancas: true, faixasAceitas: [],
    disponivelDesde: null, disponivelAte: null, ocupadoNoPeriodo: false,
  } as ImovelDaCidade;
  const rasc = { dataInicio: "2027-02-01", prazoMeses: 2, ocupantes: 2, orcamento: 3500, pets: false, criancas: false };
  assert.equal(avaliarImovel(rasc, im).ok.orcamento, false, "105%");
  assert.equal(avaliarImovel(rasc, { ...im, total: 3500 }).ok.orcamento, true, "100%");
});
