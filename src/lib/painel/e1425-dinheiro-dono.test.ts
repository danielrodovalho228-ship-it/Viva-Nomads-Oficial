/*
  E1425, fatia 1 — o cartão do dinheiro do Painel do proprietário (a nova forma do Início do dono). Três linhas, com
  estes nomes exactos: "Total contratado", "Taxa da Viva", "Fica para você".
   • Total contratado: a soma CONGELADA do contrato, como foi assinado — aluguel dos blocos assinados + outros custos e
     limpeza do pacote congelados no contrato (ou o total da proposta acordada). Nunca o imóvel de hoje.
   • Taxa da Viva: a soma das cobranças REAIS da taxa de cada mês (cobranca_mensal_parcelas.taxa_viva). Nunca a escada
     de percentagens. Contrato sem cobrança lançada não vira "R$ 0".
   • Fica para você: a diferença — só quando a taxa de todos os contratos está lançada.
  Cerca: a Viva não toca no dinheiro do aluguel; o cartão nunca diz "recebido".
  Roda: node --test src/lib/painel/e1425-dinheiro-dono.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { criarBanco } from "../testes/banco-falso.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { formatBRL } from "../utils.ts";
import { ROTULOS_DINHEIRO, cartaoDoDinheiro, entraNoCartao, extrasMesCongelados, totalContratadoDoContrato, type ContratoParaDinheiro } from "./dinheiro-dono.ts";

register("./e1425-harness/loader.mjs", import.meta.url);
const { contratosParaDinheiro, lerCartaoDoDinheiro } = await import("../data/dinheiro-dono.ts");
const { CartaoDinheiro } = await import("../../components/painel/cartao-dinheiro.tsx");

const G = globalThis as { __e1425Sessao?: unknown; __e1425Admin?: unknown };
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));

/** 2 blocos de 1 mês (prazo de 60 dias), aluguel de 3.000 por bloco. */
const contrato = (extra: Partial<ContratoParaDinheiro> = {}): ContratoParaDinheiro => ({
  id: "c1",
  status: "ativo",
  assinadoPelasDuas: true,
  prazoTotalDias: 60,
  blocos: [
    { meses: 1, inicio: "2027-01-01", fim: "2027-01-30", valor: 3000, status: "agendado" },
    { meses: 1, inicio: "2027-01-31", fim: "2027-03-01", valor: 3000, status: "agendado" },
  ],
  proposta: null,
  congeladas: null,
  taxasCobradas: [300, 300],
  ...extra,
});

// ── Os nomes ────────────────────────────────────────────────────────────────────────────────────────────────────────

test("os três nomes, exactos", () => {
  assert.deepEqual(ROTULOS_DINHEIRO, { total: "Total contratado", taxa: "Taxa da Viva", fica: "Fica para você" });
});

// ── Total contratado: a soma congelada ──────────────────────────────────────────────────────────────────────────────

test("Total contratado sem proposta: aluguel dos blocos + (outros custos + limpeza do pacote congelados) × meses", () => {
  const congeladas = { outrosCustosMes: 400, limpezaEstadia: { valorMes: 200 } };
  assert.equal(extrasMesCongelados(congeladas), 600);
  assert.equal(totalContratadoDoContrato(contrato({ congeladas })), 6000 + 600 * 2);
});

test("Total contratado com proposta acordada: o total do contrato que as partes aceitaram", () => {
  assert.equal(totalContratadoDoContrato(contrato({ proposta: { totalContrato: 7450 }, congeladas: { outrosCustosMes: 9999 } })), 7450);
  // Mesmo quando o aluguel dos blocos não bate com o acordado: vale o total aceite, nunca uma soma acima dele.
  assert.equal(totalContratadoDoContrato(contrato({ proposta: { totalContrato: 5000 } })), 5000);
  // Proposta sem total (lixo) não vira R$ 0: cai na soma congelada do contrato.
  assert.equal(totalContratadoDoContrato(contrato({ proposta: { totalContrato: 0 } })), 6000);
});

test("contrato assinado antes do congelamento (sem outrosCustosMes): só o aluguel, como foi assinado", () => {
  assert.equal(extrasMesCongelados(null), 0);
  assert.equal(extrasMesCongelados({ limpezaEstadia: null }), 0);
  assert.equal(totalContratadoDoContrato(contrato()), 6000);
});

test("bloco de renovação não aceito ou à espera de aceite não entra no Total contratado", () => {
  const c = contrato({
    prazoTotalDias: 90,
    blocos: [
      { meses: 1, inicio: "2027-01-01", fim: "2027-01-30", valor: 3000, status: "ativo" },
      { meses: 1, inicio: "2027-01-31", fim: "2027-03-01", valor: 3000, status: "pendente_aceite" },
      { meses: 1, inicio: "2027-03-02", fim: "2027-03-31", valor: 3000, status: "nao_aceito" },
    ],
    congeladas: { outrosCustosMes: 100 },
  });
  assert.equal(totalContratadoDoContrato(c), 3000 + 100);
});

test("valores de lixo (negativo, texto) não somam", () => {
  assert.equal(extrasMesCongelados({ outrosCustosMes: -50, limpezaEstadia: { valorMes: "abc" } }), 0);
});

// ── Que contratos entram ────────────────────────────────────────────────────────────────────────────────────────────

test("entram só os contratos em vigor ou a começar, assinados pelas duas partes", () => {
  assert.equal(entraNoCartao(contrato()), true);
  assert.equal(entraNoCartao(contrato({ assinadoPelasDuas: false })), false);
  for (const status of ["cancelado", "concluido", "encerrado_sem_renovacao", "encerrado_em_acerto"]) assert.equal(entraNoCartao(contrato({ status })), false, status);
});

// ── O cartão ────────────────────────────────────────────────────────────────────────────────────────────────────────

test("sem contrato que entre, o cartão fica vazio (não aparece)", () => {
  assert.deepEqual(cartaoDoDinheiro([]), { estado: "vazio" });
  assert.deepEqual(cartaoDoDinheiro([contrato({ status: "cancelado" })]), { estado: "vazio" });
});

test("Taxa da Viva é a soma das cobranças reais; Fica para você é a diferença", () => {
  const cartao = cartaoDoDinheiro([contrato({ taxasCobradas: [300, 300] }), contrato({ id: "c2", taxasCobradas: [150.5] })]);
  assert.deepEqual(cartao, { estado: "pronto", total: 12000, taxa: 750.5, fica: 11249.5, contratos: 2, semCobranca: 0 });
});

test("taxa de 0% lançada é taxa lançada (R$ 0), não 'sem cobrança'", () => {
  assert.deepEqual(cartaoDoDinheiro([contrato({ taxasCobradas: [0, 0] })]), { estado: "pronto", total: 6000, taxa: 0, fica: 6000, contratos: 1, semCobranca: 0 });
});

test("nenhuma cobrança lançada: a taxa é desconhecida (null, nunca R$ 0) e o Fica para você também", () => {
  assert.deepEqual(cartaoDoDinheiro([contrato({ taxasCobradas: [] })]), { estado: "pronto", total: 6000, taxa: null, fica: null, contratos: 1, semCobranca: 1 });
});

test("parte dos contratos sem cobrança: a taxa soma o lançado, conta os que faltam e não calcula o Fica para você", () => {
  const cartao = cartaoDoDinheiro([contrato({ taxasCobradas: [300] }), contrato({ id: "c2", taxasCobradas: [] })]);
  assert.deepEqual(cartao, { estado: "pronto", total: 12000, taxa: 300, fica: null, contratos: 2, semCobranca: 1 });
});

test("somas sem erro de vírgula flutuante", () => {
  const cartao = cartaoDoDinheiro([contrato({ blocos: [{ meses: 1, inicio: null, fim: null, valor: 0.1, status: "ativo" }, { meses: 1, inicio: null, fim: null, valor: 0.2, status: "ativo" }], taxasCobradas: [0.1, 0.2] })]);
  assert.equal(cartao.estado === "pronto" && cartao.total, 0.3);
  assert.equal(cartao.estado === "pronto" && cartao.taxa, 0.3);
  assert.equal(cartao.estado === "pronto" && cartao.fica, 0);
  const diferenca = cartaoDoDinheiro([contrato({ blocos: [{ meses: 1, inicio: null, fim: null, valor: 0.3, status: "ativo" }], taxasCobradas: [0.1] })]);
  assert.equal(diferenca.estado === "pronto" && diferenca.fica, 0.2, "0,3 − 0,1 = 0,2 (não 0,19999…)");
});

// ── O leitor (fontes reais, banco falso) ────────────────────────────────────────────────────────────────────────────

const DONO = "11111111-1111-4111-8111-111111111111";
const OUTRO = "22222222-2222-4222-8222-222222222222";

function bancoBase() {
  return criarBanco({
    properties: [
      { id: "p1", owner_id: DONO, prep_fee: 999, rent: 99999, commission_rate: 0.5 },
      { id: "p2", owner_id: OUTRO, prep_fee: 0 },
    ],
    contratos: [
      { id: "c1", property_id: "p1", status: "ativo", prazo_total_dias: 60, proposta_id: null, pets_regras_congeladas: { outrosCustosMes: 400, limpezaEstadia: { valorMes: 200 } }, assinado_proprietario_em: "2026-12-01T10:00:00Z", assinado_inquilino_em: "2026-12-01T11:00:00Z", comissao_percent: 0.5, comissao_valor: 99999 },
      { id: "c2", property_id: "p1", status: "ativo", prazo_total_dias: 30, proposta_id: "pr1", pets_regras_congeladas: null, assinado_proprietario_em: "2026-12-01T10:00:00Z", assinado_inquilino_em: "2026-12-01T11:00:00Z" },
      { id: "c4", property_id: "p1", status: "ativo", prazo_total_dias: 30, proposta_id: null, pets_regras_congeladas: null, assinado_proprietario_em: "2026-12-01T10:00:00Z", assinado_inquilino_em: null },
      { id: "c3", property_id: "p1", status: "cancelado", prazo_total_dias: 30, proposta_id: null, pets_regras_congeladas: null, assinado_proprietario_em: "2026-12-01T10:00:00Z", assinado_inquilino_em: "2026-12-01T11:00:00Z" },
      { id: "c9", property_id: "p2", status: "ativo", prazo_total_dias: 30, proposta_id: null, pets_regras_congeladas: null, assinado_proprietario_em: "2026-12-01T10:00:00Z", assinado_inquilino_em: "2026-12-01T11:00:00Z" },
    ],
    contrato_blocos: [
      { id: "b1", contrato_id: "c1", numero_bloco: 1, meses: 1, inicio: "2027-01-01", fim: "2027-01-30", valor: 3000, status: "agendado" },
      { id: "b2", contrato_id: "c1", numero_bloco: 2, meses: 1, inicio: "2027-01-31", fim: "2027-03-01", valor: 3000, status: "agendado" },
      { id: "b2r", contrato_id: "c1", numero_bloco: 3, meses: 1, inicio: "2027-03-02", fim: "2027-03-31", valor: 3000, status: "nao_aceito" },
      { id: "b3", contrato_id: "c2", numero_bloco: 1, meses: 1, inicio: "2027-02-01", fim: "2027-03-02", valor: 2000, status: "agendado" },
      { id: "b9", contrato_id: "c9", numero_bloco: 1, meses: 1, inicio: "2027-02-01", fim: "2027-03-02", valor: 5000, status: "agendado" },
    ],
    propostas: [{ id: "pr1", versao_atual: 2 }],
    proposta_versoes: [
      { proposta_id: "pr1", versao: 1, total_contrato: 1, limpeza_unica: 0 },
      { proposta_id: "pr1", versao: 2, total_contrato: 2450, limpeza_unica: 150 },
      { proposta_id: "pr1", versao: 3, total_contrato: 8888, limpeza_unica: 0 },
    ],
    cobranca_mensal_parcelas: [
      { contrato_id: "c1", numero: 1, taxa_viva: 300 },
      { contrato_id: "c1", numero: 2, taxa_viva: 300 },
      { contrato_id: "c2", numero: 1, taxa_viva: 200 },
      { contrato_id: "c9", numero: 1, taxa_viva: 777 },
    ],
  });
}

const sessao = (id: string | null) => ({ auth: { getUser: async () => ({ data: { user: id ? { id } : null }, error: null }) } });

test("leitor: só os contratos do dono, das fontes congeladas e das cobranças reais (nunca o imóvel de hoje)", async () => {
  const b = bancoBase();
  const lidos = await contratosParaDinheiro(b.admin as never, DONO);
  assert.deepEqual(lidos.map((c) => c.id).sort(), ["c1", "c2", "c4"], "o cancelado e o contrato de outro dono ficam de fora");
  assert.equal(lidos.find((c) => c.id === "c4")!.assinadoPelasDuas, false, "só o dono assinou");
  const c2 = lidos.find((c) => c.id === "c2")!;
  assert.deepEqual(c2.proposta, { totalContrato: 2450 }, "a versão ATUAL da proposta");
  assert.deepEqual(lidos.find((c) => c.id === "c1")!.taxasCobradas.sort(), [300, 300]);
  assert.deepEqual(cartaoDoDinheiro(lidos), { estado: "pronto", total: 7200 + 2450, taxa: 800, fica: 9650 - 800, contratos: 2, semCobranca: 0 });
});

test("leitor: dono sem imóvel não lê contratos; falha de leitura LANÇA (nunca vira 'R$ 0')", async () => {
  const b = bancoBase();
  b.falhas.add("contratos:select");
  assert.deepEqual(await contratosParaDinheiro(b.admin as never, "33333333-3333-4333-8333-333333333333"), [], "sem imóvel, nem chega a pedir contratos");
  for (const tabela of ["properties", "contratos", "contrato_blocos", "propostas", "proposta_versoes", "cobranca_mensal_parcelas"]) {
    const f = bancoBase();
    f.falhas.add(`${tabela}:select`);
    await assert.rejects(contratosParaDinheiro(f.admin as never, DONO), /cartão do dinheiro/, tabela);
  }
});

test("lerCartaoDoDinheiro: a sessão diz quem é o dono; sem sessão, vazio; falha → lança", async () => {
  const b = bancoBase();
  G.__e1425Admin = b.admin;
  G.__e1425Sessao = sessao(DONO);
  assert.equal((await lerCartaoDoDinheiro()).estado, "pronto");
  G.__e1425Sessao = sessao(OUTRO);
  const outro = await lerCartaoDoDinheiro();
  assert.equal(outro.estado === "pronto" && outro.total, 5000, "o outro dono vê só o dele");
  G.__e1425Sessao = sessao(null);
  assert.deepEqual(await lerCartaoDoDinheiro(), { estado: "vazio" });
  G.__e1425Sessao = sessao(DONO);
  b.falhas.add("cobranca_mensal_parcelas:select");
  await assert.rejects(lerCartaoDoDinheiro());
  G.__e1425Admin = null;
  await assert.rejects(lerCartaoDoDinheiro(), "sem cliente de serviço não há leitura (nunca 'vazio')");
});

test("cerca: o leitor não lê a escada de percentagens, a taxa do contrato nem o preço/limpeza do imóvel de hoje", () => {
  const fonte = ler("lib/data/dinheiro-dono.ts") + ler("lib/painel/dinheiro-dono.ts");
  for (const proibido of ["taxa-matriz", "comissao_percent", "comissao_valor", "commission", "prep_fee", "rent", "taxaDaFaixa", "escada"]) assert.ok(!new RegExp(`\\b${proibido}\\b`).test(fonte), proibido);
  assert.match(fonte, /cobranca_mensal_parcelas/);
  assert.match(fonte, /taxa_viva/);
});

// ── O cartão desenhado ──────────────────────────────────────────────────────────────────────────────────────────────

const desenhar = (cartao: Parameters<typeof CartaoDinheiro>[0]["cartao"]) => renderToStaticMarkup(h(CartaoDinheiro, { cartao }));
const linha = (html: string, id: string) => html.match(new RegExp(`data-testid="${id}"[^>]*>(.*?)</div>`))?.[1] ?? "";

test("desenho: as três linhas, nesta ordem, com os nomes exactos e os valores em reais", () => {
  const html = desenhar({ estado: "pronto", total: 12000, taxa: 750.5, fica: 11249.5, contratos: 2, semCobranca: 0 });
  const i = [ROTULOS_DINHEIRO.total, ROTULOS_DINHEIRO.taxa, ROTULOS_DINHEIRO.fica].map((r) => html.indexOf(`>${r}<`));
  assert.ok(i.every((x) => x > -1) && i[0] < i[1] && i[1] < i[2], html);
  assert.ok(linha(html, "dinheiro-total").includes(formatBRL(12000)));
  assert.ok(linha(html, "dinheiro-taxa").includes(formatBRL(750.5)));
  assert.ok(linha(html, "dinheiro-fica").includes(formatBRL(11249.5)));
  assert.match(html, /data-testid="cartao-dinheiro"/);
  assert.match(html, /href="\/dashboard\/contratos"/);
});

test("desenho: taxa desconhecida e Fica não calculado aparecem como '—', com o porquê (nunca R$ 0)", () => {
  const html = desenhar({ estado: "pronto", total: 6000, taxa: null, fica: null, contratos: 1, semCobranca: 1 });
  assert.ok(linha(html, "dinheiro-taxa").includes("—"));
  assert.ok(linha(html, "dinheiro-fica").includes("—"));
  assert.ok(!linha(html, "dinheiro-taxa").includes("R$"));
  assert.match(html, /data-testid="dinheiro-sem-cobranca"/);
});

test("desenho: parte sem cobrança mostra o lançado e quantos faltam", () => {
  const html = desenhar({ estado: "pronto", total: 12000, taxa: 300, fica: null, contratos: 2, semCobranca: 1 });
  assert.ok(linha(html, "dinheiro-taxa").includes(formatBRL(300)));
  assert.ok(linha(html, "dinheiro-fica").includes("—"));
  assert.match(html, /1 de 2 contratos/);
});

test("desenho: sem leitura, '—' nas três linhas e o aviso; vazio não desenha nada", () => {
  const html = desenhar({ estado: "sem_leitura" });
  for (const id of ["dinheiro-total", "dinheiro-taxa", "dinheiro-fica"]) assert.ok(linha(html, id).includes("—") && !linha(html, id).includes("R$"), id);
  assert.match(html, /role="status"/);
  assert.equal(desenhar({ estado: "vazio" }), "");
});

test("cerca: nada no cartão diz 'recebido' (a Viva não toca no aluguel; só uma confirmação registada diria isso)", () => {
  const fonte = ler("components/painel/cartao-dinheiro.tsx");
  assert.ok(!/receb/i.test(fonte), "o cartão não fala em receber");
  for (const c of [{ estado: "pronto", total: 1, taxa: 0, fica: 1, contratos: 1, semCobranca: 0 }, { estado: "pronto", total: 1, taxa: null, fica: null, contratos: 1, semCobranca: 1 }, { estado: "sem_leitura" }] as const)
    assert.ok(!/receb/i.test(desenhar(c)));
});

// ── O Início do dono ────────────────────────────────────────────────────────────────────────────────────────────────

test("o cartão mora no Início do dono (não num ecrã novo nem na Conta), lido no servidor só para quem tem imóvel", () => {
  const dados = ler("app/(dashboard)/dashboard/inicio-dados.tsx");
  assert.match(dados, /lerCartaoDoDinheiro\(\)/);
  assert.match(dados, /imoveisDono\.length\s*\?\s*comLimite\(lerCartaoDoDinheiro\(\)/);
  assert.match(dados, /\.catch\(\(\): CartaoDoDinheiro => \(\{ estado: "sem_leitura" \}\)\)/, "a falha vira 'sem leitura', nunca 'vazio'");
  const inicio = ler("components/painel/inicio-dono.tsx");
  assert.match(inicio, /<CartaoDinheiro cartao=\{dinheiro\} \/>/);
  const visao = ler("app/(dashboard)/dashboard/visao-geral-client.tsx");
  assert.match(visao, /dinheiro=\{inicioDono\.dinheiro\}/);
  assert.match(dados, /hoje,\s*dinheiro,/, "o cartão lido segue para o Início do dono");
});
