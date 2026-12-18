/*
  Mensagens, fatia 1 (mockups aprovados pelo Daniel, 12/12: mensagens-sequencia-completa-celular.html, telas 5, 6, 12 e
  13) — os cartões dentro da conversa, montados por uma regra PURA a partir do que o servidor leu:
  - o pedido fixo no topo (tela 5): período, pessoas e o motivo SÓ quando partilhado (a mesma leitura do cartão do
    interessado, motivoParaDono);
  - o cartão da proposta (tela 6): número, período, total por mês, limpeza de preparo (uma vez) e caução (a conta única
    do contrato, caucaoDaProposta), com "Ver a proposta" e de quem é a vez;
  - a contraproposta DENTRO do cartão da proposta (tela 12): a versão vigente com o "Era" da anterior;
  - a ficha "Sobre esta conversa" (tela 13): a mesma para os dois lados, só com o que passou pelos cartões.
  Roda: node --test --experimental-strip-types src/lib/mensagens/cartoes-conversa.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dadosDaConversaAtual,
  montarPedidoFixo,
  montarCartaoProposta,
  montarFicha,
  type LeadDaConversa,
  type PropostaDaConversa,
  type DadosDosCartoes,
} from "./cartoes-conversa.ts";
import type { TermosProposta } from "../propostas/regras.ts";

/** O cartão de uma proposta COM versões (o caso sem versões dá null: CC-16). */
const cartaoDe = (...a: Parameters<typeof montarCartaoProposta>) => montarCartaoProposta(...a)!;
const LEAD: LeadDaConversa = { id: "lead-1", criadoEm: "2026-12-10T13:05:00Z", inicio: "2026-12-10", fim: "2027-04-09", ocupantes: 3, motivo: "relocacao_corporativa" };

const termos = (o: Partial<TermosProposta> = {}): TermosProposta => ({
  valorBase: 3500,
  descontoPct: 0,
  descontoValor: 0,
  motivoDesconto: null,
  descontoEstadiaPct: 0,
  meses: 4,
  dias: 120,
  dataEntrada: "2026-12-10",
  condominio: 400,
  consumo: 200,
  limpezasMes: 0,
  valorLimpeza: 0,
  taxaPet: 0,
  limpezaUnica: 250,
  ...o,
});

const V1 = { versao: 1, autor: "owner" as const, termos: termos(), pessoas: 3 };
const PROPOSTA: PropostaDaConversa = { id: "prop-1", numero: "ORC-2026-0087", status: "enviada", versoes: [V1] };

test("CC-1: o pedido fixo do morador: 'O seu pedido', período com meses, pessoas, motivo partilhado e o link da candidatura", () => {
  const p = montarPedidoFixo(LEAD, "morador");
  assert.equal(p.titulo, "O seu pedido");
  assert.equal(p.periodo, "10 de dezembro a 9 de abril · 4 meses");
  assert.deepEqual(p.detalhes, ["3 pessoas"]);
  assert.equal(p.motivo, "Relocação corporativa");
  assert.equal(p.href, "/dashboard/candidaturas#candidatura-lead-1");
});

test("CC-2: o mesmo pedido do lado do dono: 'O pedido' e o link do interessado; saúde nunca vira diagnóstico", () => {
  const p = montarPedidoFixo({ ...LEAD, motivo: "tratamento_medico", ocupantes: 1 }, "dono");
  assert.equal(p.titulo, "O pedido");
  assert.deepEqual(p.detalhes, ["1 pessoa"]);
  assert.equal(p.motivo, "Saúde");
  assert.equal(p.href, "/dashboard/leads/lead-1");
});

test("CC-3: sem motivo partilhado, nada de motivo; sem saída, 'A partir de'; sem datas, sem período; estadia fora de meses cheios em dias", () => {
  assert.equal(montarPedidoFixo({ ...LEAD, motivo: null }, "morador").motivo, null);
  assert.equal(montarPedidoFixo({ ...LEAD, motivo: "texto-que-nao-e-motivo" }, "morador").motivo, null);
  assert.equal(montarPedidoFixo({ ...LEAD, fim: null }, "morador").periodo, "A partir de 10 de dezembro");
  assert.equal(montarPedidoFixo({ ...LEAD, inicio: null, fim: null }, "morador").periodo, null);
  assert.equal(montarPedidoFixo({ ...LEAD, fim: "2027-01-24" }, "morador").periodo, "10 de dezembro a 24 de janeiro · 45 dias");
  assert.deepEqual(montarPedidoFixo({ ...LEAD, ocupantes: null }, "morador").detalhes, []);
});

test("CC-4: o cartão da proposta (v1, do dono): número, período, total por mês, limpeza uma vez, caução e a vez da moradora", () => {
  const c = cartaoDe(PROPOSTA, "dono", "Marina");
  assert.equal(c.rotulo, "Proposta · ORC-2026-0087");
  assert.equal(c.contraproposta, false);
  assert.deepEqual(
    c.linhas.map((l) => [l.rotulo, l.valor]),
    [
      ["Período", "10/12 a 09/04"],
      ["Total por mês", "R$ 4.100"],
      ["Limpeza de preparo", "R$ 250 · uma vez"],
      ["Caução", "R$ 7.000"],
    ],
  );
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.equal(c.nota, "Aguardando a resposta de Marina.");
  assert.equal(c.href, "/dashboard/propostas/prop-1");
  assert.equal(c.minhaVez, false);
});

test("CC-5: a moradora vê a mesma proposta com a vez dela", () => {
  const c = cartaoDe(PROPOSTA, "morador", "Paulo");
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.equal(c.nota, "Aguardando a sua resposta.");
  assert.equal(c.minhaVez, true);
});

test("CC-6: a contraproposta da moradora DENTRO do cartão: a oferta vigente com o 'Era' da versão anterior", () => {
  const v2 = { versao: 2, autor: "tenant" as const, termos: termos({ valorBase: 3300, meses: 6, dias: 180 }), pessoas: 3 };
  const p: PropostaDaConversa = { ...PROPOSTA, status: "contraproposta", versoes: [V1, v2] };
  const minha = cartaoDe(p, "morador", "Paulo");
  assert.equal(minha.rotulo, "Contraproposta · a sua oferta");
  assert.equal(minha.contraproposta, true);
  assert.deepEqual(
    minha.linhas.map((l) => [l.rotulo, l.valor]),
    [
      ["Período", "10/12 a 08/06 · 6 meses"],
      ["Total por mês", "R$ 3.900"],
      ["Era", "R$ 4.100 por 4 meses"],
      ["Limpeza de preparo", "R$ 250 · uma vez"],
      ["Caução", "R$ 9.900"],
    ],
  );
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.equal(minha.nota, "Aguardando a resposta de Paulo. Pode aceitar ou fazer outra contraproposta.");
  const doDono = cartaoDe(p, "dono", "Marina");
  assert.equal(doDono.rotulo, "Contraproposta · oferta de Marina");
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.equal(doDono.nota, "Aguardando a sua resposta.");
  assert.equal(doDono.minhaVez, true);
});

test("CC-7: na última rodada a nota diz que é aceitar ou recusar; proposta fechada diz o desfecho e ninguém tem a vez", () => {
  const v2 = { versao: 2, autor: "tenant" as const, termos: termos({ valorBase: 3300 }), pessoas: 3 };
  const v3 = { versao: 3, autor: "owner" as const, termos: termos({ valorBase: 3400 }), pessoas: 3 };
  const ultima = cartaoDe({ ...PROPOSTA, status: "contraproposta", versoes: [V1, v2, v3] }, "dono", "Marina");
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.equal(ultima.nota, "Aguardando a resposta de Marina. Agora é aceitar ou recusar.");
  for (const [status, nota] of [
    ["aceita", "Proposta aceita."],
    ["recusada", "Proposta recusada."],
    ["expirada", "O prazo da proposta acabou."],
    ["em_contrato", "Proposta aceita · contrato em preparação."],
    ["contrato_assinado", "Contrato assinado."],
  ] as const) {
    const c = cartaoDe({ ...PROPOSTA, status }, "morador", "Paulo");
    assert.equal(c.nota, nota, status);
    assert.equal(c.minhaVez, false, status);
  }
});

test("CC-8: sem limpeza de preparo, sem a linha; a versão vigente é a de número maior, venha na ordem que vier", () => {
  const sem = cartaoDe({ ...PROPOSTA, versoes: [{ ...V1, termos: termos({ limpezaUnica: 0 }) }] }, "dono", "Marina");
  assert.equal(sem.linhas.some((l) => l.rotulo === "Limpeza de preparo"), false);
  const v2 = { versao: 2, autor: "tenant" as const, termos: termos({ valorBase: 3300 }), pessoas: 3 };
  const fora = cartaoDe({ ...PROPOSTA, status: "contraproposta", versoes: [v2, V1] }, "dono", "Marina");
  assert.equal(fora.rotulo, "Contraproposta · oferta de Marina");
});

const DADOS: DadosDosCartoes = { lado: "morador", imovel: { titulo: "Casa 3 quartos · Tibery", cidade: "Uberlândia" }, pedido: LEAD, proposta: null };

test("CC-9: a ficha 'Sobre esta conversa': o imóvel, os passos e o combinado só do pedido quando ainda não há proposta", () => {
  const f = montarFicha(DADOS, { nomeOutro: "Paulo", contratoFechado: false });
  assert.deepEqual(f.imovel, ["Casa 3 quartos · Tibery, Uberlândia", "Anúncio de Paulo"]);
  assert.deepEqual(f.passos, [
    { rotulo: "Pedido", estado: "Enviado em 10/12" },
    { rotulo: "Proposta", estado: "Ainda não" },
    { rotulo: "Contrato", estado: "Ainda não" },
  ]);
  assert.deepEqual(f.combinado, ["10 de dezembro a 9 de abril · 4 meses", "3 pessoas · motivo: Relocação corporativa"]);
});

test("CC-10: a mesma ficha dos dois lados (só muda de quem é o anúncio); com contraproposta, 'Em negociação' e a oferta vigente no combinado", () => {
  const v2 = { versao: 2, autor: "tenant" as const, termos: termos({ valorBase: 3300, meses: 6, dias: 180 }), pessoas: 3 };
  const comProposta: DadosDosCartoes = { ...DADOS, proposta: { ...PROPOSTA, status: "contraproposta", versoes: [V1, v2] } };
  const morador = montarFicha(comProposta, { nomeOutro: "Paulo", contratoFechado: false });
  const dono = montarFicha({ ...comProposta, lado: "dono" }, { nomeOutro: "Marina", contratoFechado: false });
  assert.deepEqual(dono.imovel, ["Casa 3 quartos · Tibery, Uberlândia", "O seu anúncio"]);
  assert.deepEqual(dono.passos, morador.passos);
  assert.deepEqual(dono.combinado, morador.combinado);
  assert.deepEqual(morador.passos[1], { rotulo: "Proposta", estado: "Em negociação" });
  assert.deepEqual(morador.combinado, [
    "10 de dezembro a 9 de abril · 4 meses",
    "3 pessoas · motivo: Relocação corporativa",
    "Proposta ORC-2026-0087, rodada 2: 10/12 a 08/06 · 6 meses · R$ 3.900 por mês",
  ]);
});

test("CC-11: os passos acompanham o desfecho: enviada, aceita, em contrato e assinado (pelo contrato fechado da conversa)", () => {
  const com = (status: PropostaDaConversa["status"]) => ({ ...DADOS, proposta: { ...PROPOSTA, status } });
  assert.equal(montarFicha(com("enviada"), { nomeOutro: "P", contratoFechado: false }).passos[1].estado, "Enviada");
  assert.equal(montarFicha(com("vista"), { nomeOutro: "P", contratoFechado: false }).passos[1].estado, "Enviada");
  assert.deepEqual(montarFicha(com("aceita"), { nomeOutro: "P", contratoFechado: false }).passos.slice(1).map((p) => p.estado), ["Aceita", "Em preparação"]);
  assert.deepEqual(montarFicha(com("em_contrato"), { nomeOutro: "P", contratoFechado: false }).passos.slice(1).map((p) => p.estado), ["Aceita", "Em preparação"]);
  assert.deepEqual(montarFicha(com("contrato_assinado"), { nomeOutro: "P", contratoFechado: false }).passos.slice(1).map((p) => p.estado), ["Aceita", "Assinado"]);
  assert.equal(montarFicha(DADOS, { nomeOutro: "P", contratoFechado: true }).passos[2].estado, "Assinado");
  assert.equal(montarFicha(com("recusada"), { nomeOutro: "P", contratoFechado: false }).passos[1].estado, "Recusada");
  assert.equal(montarFicha(com("expirada"), { nomeOutro: "P", contratoFechado: false }).passos[1].estado, "Expirada");
  assert.equal(montarFicha({ ...DADOS, pedido: null }, { nomeOutro: "P", contratoFechado: false }).passos[0].estado, "Sem pedido");
  assert.deepEqual(montarFicha({ ...DADOS, pedido: null }, { nomeOutro: "P", contratoFechado: false }).combinado, []);
});

test("CC-12 (tela 12): 'Retirar a contraproposta' só para quem a fez, com ela aberta e antes da resposta; nunca na 1.ª versão", () => {
  const V2m = { versao: 2, autor: "tenant" as const, termos: termos(), pessoas: 3 };
  const contra: PropostaDaConversa = { ...PROPOSTA, status: "contraproposta", versoes: [V1, V2m] };
  assert.equal(cartaoDe(contra, "morador", "Paulo").podeRetirar, true);
  assert.equal(cartaoDe(contra, "dono", "Marina").podeRetirar, false);
  assert.equal(cartaoDe(PROPOSTA, "dono", "Marina").podeRetirar, false);
  for (const status of ["aceita", "recusada", "expirada", "em_contrato", "contrato_assinado"] as const)
    assert.equal(cartaoDe({ ...contra, status }, "morador", "Paulo").podeRetirar, false, status);
});

test("CC-13 (Pista 3, K1): os cartões só valem para a conversa de onde vieram — dados de outra conversa dão nada", () => {
  const dados: DadosDosCartoes = { lado: "morador", imovel: { titulo: "Casa A", cidade: null }, pedido: LEAD, proposta: null };
  const daA = { chave: "imovel-a:pessoa-a", dados };
  assert.equal(dadosDaConversaAtual(daA, "imovel-a:pessoa-a"), dados);
  // Trocou para a conversa B e a resposta de B ainda não chegou: nada de A aparece em B.
  assert.equal(dadosDaConversaAtual(daA, "imovel-b:pessoa-b"), null);
  assert.equal(dadosDaConversaAtual(daA, "imovel-a:pessoa-b"), null);
  assert.equal(dadosDaConversaAtual(daA, null), null);
  assert.equal(dadosDaConversaAtual(null, "imovel-a:pessoa-a"), null);
});

test("CC-14 (Pista 3, P5): 30 dias é '1 mês', no pedido e na contraproposta", () => {
  assert.equal(montarPedidoFixo({ ...LEAD, fim: "2027-01-09" }, "morador").periodo, "10 de dezembro a 9 de janeiro · 1 mês");
  const v2 = { versao: 2, autor: "tenant" as const, termos: termos({ dias: 30, meses: 1 }), pessoas: 3 };
  const c = cartaoDe({ ...PROPOSTA, status: "contraproposta", versoes: [V1, v2] }, "morador", "Paulo");
  assert.match(c.linhas.find((l) => l.rotulo === "Período")!.valor, / · 1 mês$/);
});

test("CC-15 (Pista 3, P4): o fim antes do começo não vira dias negativos — fica 'A partir de'", () => {
  assert.equal(montarPedidoFixo({ ...LEAD, inicio: "2026-12-20", fim: "2026-12-10" }, "morador").periodo, "A partir de 20 de dezembro");
  // O mesmo dia de entrada e saída (zero dias) também.
  assert.equal(montarPedidoFixo({ ...LEAD, inicio: "2026-12-20", fim: "2026-12-20" }, "morador").periodo, "A partir de 20 de dezembro");
});

test("CC-16 (Pista 3, S9): proposta sem versões não monta cartão (nunca rebenta a conversa)", () => {
  assert.equal(montarCartaoProposta({ ...PROPOSTA, versoes: [] }, "morador", "Paulo"), null);
});
