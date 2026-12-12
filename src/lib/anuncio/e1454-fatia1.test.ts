/*
  E1454 fatia 1 — travas das regras puras da página do anúncio igual ao mockup aprovado (celular e computador):
   • B1 composição de custos aberta (rótulos do mockup, números só do cadastro, linha sem dado não aparece);
   • B2 regras da estadia num bloco único e completo (pets, crianças, silêncio "Das 22h às 7h", fumo, festas, visitas…);
   • B3 "Bom saber" sem regras e sem "Sem regras informadas ainda": o 1º tema é "Caução e pagamento";
   • B4 tempo de resposta junto ao preço só com dado real;
   • B5 "Disponível a partir de 11 de dezembro.";
   • B6 "Outros imóveis em {cidade}" só com imóveis da cidade.
  Roda: node --test src/lib/anuncio/e1454-fatia1.test.ts
*/
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Property } from "../types.ts";
import { SAMPLE_PROPERTIES } from "../properties.ts";
import { composicaoDeCustos, CONTAS_MEDIDAS, CONTAS_NAO_INFORMADAS, NOTA_COMPOSICAO } from "./composicao-custos.ts";
import { regrasDaEstadia } from "./regras-estadia.ts";
import { linhasBomSaber, CAUCAO_PAGAMENTO_DETALHE, CAUCAO_PAGAMENTO_RESUMO } from "./resumos-imovel.ts";
import { linhaRespostaJuntoAoPreco, primeiroNome } from "./resposta-junto-preco.ts";
import { fraseDisponivelAPartirDe } from "./disponivel-a-partir.ts";
import { outrosImoveis } from "./outros-imoveis.ts";

const base = SAMPLE_PROPERTIES.find((p) => p.id === "ube-003")!;
const com = (o: Partial<Property>): Property => ({ ...base, ...o }) as Property;
/** formatBRL usa o espaço fino do Intl entre "R$" e o número. */
const n = (s: string) => s.replace(/\s/g, " ");

test("B1: composição com os rótulos do mockup e os números do cadastro", () => {
  const c = composicaoDeCustos(
    com({ monthlyPrice: 3600, condoFee: 300, utilitiesMode: "fixed", utilitiesEstimate: 200, prepFee: 250, checkoutCleaningEnabled: false, minPeriodDays: 60, limpezaEstadia: undefined }),
  );
  assert.deepEqual(
    c.mensais.map((l) => [l.rotulo, n(l.valor)]),
    [["Aluguel", "R$ 3.600"], ["Condomínio", "R$ 300"], ["Contas (valor fixo por mês)", "R$ 200"]],
  );
  assert.equal(n(c.totalMes), "R$ 4.100");
  assert.equal(c.rotuloPeriodo, "Total por 2 meses (estadia mínima)");
  assert.equal(n(c.totalPeriodo), "R$ 8.200");
  assert.deepEqual(c.foraDoMes.map((l) => l.rotulo), ["Limpeza de preparo (uma vez só, fora do mês)", "Caução (devolvida na saída)"]);
  assert.equal(n(c.foraDoMes[0].valor), "R$ 250");
  assert.match(n(c.foraDoMes[1].valor), /^R\$ [\d.]+$/);
  assert.deepEqual(c.taxaViva, { chave: "viva", rotulo: "Taxa da Viva", valor: "Paga pelo proprietário" });
  assert.equal(c.nota, NOTA_COMPOSICAO);
  assert.equal(c.contasAParte, null, "contas de valor fixo estão no total");
});

test("B1: linha sem dado não aparece; contas medidas e não informadas ficam honestas", () => {
  const sem = composicaoDeCustos(com({ condoFee: undefined, utilitiesMode: "real" as Property["utilitiesMode"], prepFee: 0, checkoutCleaningEnabled: false, limpezaEstadia: undefined }));
  assert.deepEqual(sem.mensais.map((l) => l.chave), ["aluguel"]);
  assert.ok(!sem.foraDoMes.some((l) => l.chave === "preparo"));
  assert.equal(sem.contasAParte, CONTAS_MEDIDAS);
  const naoInf = composicaoDeCustos(com({ utilitiesMode: "fixed", utilitiesEstimate: 0 }));
  assert.equal(naoInf.contasAParte, CONTAS_NAO_INFORMADAS);
  const saida = composicaoDeCustos(com({ checkoutCleaningEnabled: true, checkoutCleaningFee: 180 }));
  const s = saida.foraDoMes.find((l) => l.chave === "saida")!;
  assert.deepEqual([s.rotulo, n(s.valor)], ["Limpeza de saída (uma vez só, no fim)", "R$ 180"]);
  const um = composicaoDeCustos(com({ minPeriodDays: 30, monthlyPrice: 2000, condoFee: undefined, utilitiesMode: "real" as Property["utilitiesMode"], limpezaEstadia: undefined }));
  assert.equal(um.rotuloPeriodo, "Total por 1 mês (estadia mínima)");
  assert.equal(n(um.totalPeriodo), "R$ 2.000");
});

test("B1: o total do mês é o MESMO do cartão (calcularTotalMensal), nunca refeito", async () => {
  const { calcularTotalMensal } = await import("../precos.ts");
  const { formatBRL } = await import("../utils.ts");
  for (const p of SAMPLE_PROPERTIES) assert.equal(composicaoDeCustos(p).totalMes, formatBRL(calcularTotalMensal(p).total), p.id);
});

test("B2: regras num bloco único — rótulo curto e valor, como no mockup", () => {
  const r = regrasDaEstadia(
    com({
      minPeriodDays: 60,
      petsAllowed: true,
      petsRegras: undefined,
      childrenAllowed: true,
      regrasCasa: { silencio: { inicio: "22:00", fim: "07:00" }, festas: "proibido", visitas: { permitidas: true, ate: "22:00", pernoite: false }, outras: "Tirar os sapatos" },
    } as Partial<Property>),
  );
  const m = Object.fromEntries(r.map((x) => [x.rotulo, x.valor]));
  assert.equal(r[0].rotulo, "Duração");
  assert.equal(m["Duração"], "De 60 a 180 dias");
  assert.equal(m["Pets"], "Aceita");
  assert.equal(m["Crianças"], "Aceita");
  assert.equal(m["Silêncio"], "Das 22h às 7h");
  assert.equal(m["Festas"], "Festas não são permitidas");
  assert.equal(m["Visitas"], "Visitas até às 22h · não podem pernoitar");
  assert.equal(m["Outras regras"], "Tirar os sapatos");
  assert.ok(!("Mobília" in m), "mobiliado já está no Tem: não se repete");
  const nao = Object.fromEntries(regrasDaEstadia(com({ petsAllowed: false, childrenAllowed: false, furnished: false, smokingAllowed: false })).map((x) => [x.rotulo, x.valor]));
  assert.equal(nao["Pets"], "Não aceita");
  assert.equal(nao["Crianças"], "Não aceita");
  assert.equal(nao["Mobília"], "Sem mobília");
  assert.equal(nao["Fumo"], "Não é permitido fumar");
});

test("B3: Bom saber — 1º tema Caução e pagamento; regras e 'Sem regras informadas ainda' fora", () => {
  for (const p of SAMPLE_PROPERTIES) {
    const l = linhasBomSaber(p);
    assert.deepEqual(l.map((x) => x.chave), ["caucao", "cancelamento", "seguranca", "manutencao"], p.id);
    assert.equal(l[0].titulo, "Caução e pagamento");
    assert.equal(l[0].resumo, CAUCAO_PAGAMENTO_RESUMO);
    assert.equal(l[0].detalhe[0], CAUCAO_PAGAMENTO_DETALHE);
    const tudo = l.map((x) => x.resumo + x.detalhe.join(" ")).join(" ");
    assert.doesNotMatch(tudo, /Sem regras informadas ainda/);
  }
});

test("B4: tempo de resposta junto ao preço só com dado real", () => {
  assert.equal(linhaRespostaJuntoAoPreco("Lúcia B.", "Costuma responder em até 12 horas"), "Lúcia costuma responder em até 12 horas");
  assert.equal(linhaRespostaJuntoAoPreco("Ana Souza", "em cerca de 3 horas"), "Ana costuma responder em cerca de 3 horas");
  assert.equal(linhaRespostaJuntoAoPreco("Ana", "sem respostas ainda"), null);
  assert.equal(linhaRespostaJuntoAoPreco("Ana", null), null);
  assert.equal(linhaRespostaJuntoAoPreco(null, "em cerca de 3 horas"), null);
  assert.equal(primeiroNome("  ---  "), null);
  assert.equal(linhaRespostaJuntoAoPreco("Proprietário", "em cerca de 3 horas"), null, "sem nome real, sem linha");
});

test("B5: 'Disponível a partir de 11 de dezembro.'", () => {
  assert.equal(fraseDisponivelAPartirDe("2026-12-11", "2026-12-01"), "Disponível a partir de 11 de dezembro.");
  assert.equal(fraseDisponivelAPartirDe("2027-01-05T00:00:00Z", "2026-12-01"), "Disponível a partir de 5 de janeiro de 2027.");
  assert.equal(fraseDisponivelAPartirDe("2026-11-30", "2026-12-01"), "Disponível agora.");
  assert.equal(fraseDisponivelAPartirDe(null, "2026-12-01"), null);
  assert.equal(fraseDisponivelAPartirDe("amanhã", "2026-12-01"), null);
});

test("B6: 'Outros imóveis em {cidade}' só com os da cidade; sem nenhum, o título de sempre", () => {
  const a = { id: "a", city: "Uberlândia" };
  const lista = [a, { id: "b", city: "Uberlândia" }, { id: "c", city: "Goiânia" }];
  assert.deepEqual(outrosImoveis(lista, a), { titulo: "Outros imóveis em Uberlândia", imoveis: [lista[1]] });
  const so = outrosImoveis([a, lista[2]], a);
  assert.equal(so.titulo, "Imóveis parecidos");
  assert.deepEqual(so.imoveis, [lista[2]]);
});
