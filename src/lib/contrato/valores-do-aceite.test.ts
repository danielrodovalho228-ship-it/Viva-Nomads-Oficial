/*
  ORDEM-2403, adendo (classe B; decisão do coordenador de 11/12/2026) — os valores fixam-se na ACEITAÇÃO, não na primeira
  assinatura. Correm o módulo REAL valores-do-aceite-servidor.ts sobre o banco falso (só o "server-only" é dublê, pelo
  harness do e1283) e as funções puras do resumo:
    A1  com proposta: a 1.ª assinatura congela os extras da VERSÃO ACEITE; editar o anúncio entre a aceitação e a
        assinatura não muda o total congelado, e o leitor do anúncio nem é chamado;
    A2  com os extras vindos da proposta, o total assinado ("Total por mês") é o da proposta (aluguel + condomínio +
        contas + limpezas), não o do anúncio;
    A3  proposta só com o aluguel (extras a zero): vale o que o morador aceitou — sem extras, mesmo que o anúncio os tenha;
    A4  sem proposta: o aceite da candidatura guarda a cópia do anúncio (uma vez; a primeira fica); depois de editar o
        anúncio, o contrato leva o aluguel da cópia e a assinatura congela os extras da cópia;
    A5  contrato anterior à regra (sem proposta e sem cópia): como antes, os do anúncio;
    A6  leitura que falha: lança (nada se congela de outra fonte); tabela ainda sem a 0390: como antes;
    A7  a limpeza da proposta pode ter 3, 5 a 8 limpezas por mês: o resumo congelado mantém-na;
    A8  o aviso do editor: o texto exacto, e só quando um valor do anúncio muda; a contagem das aceites por assinar;
    A9  as ligações: a assinatura, o fecho, o aceite da candidatura e o editor usam estas funções.
  Roda: node --test src/lib/contrato/valores-do-aceite.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { pathToFileURL } from "node:url";
import { criarBanco } from "../testes/banco-falso.ts";
import { calcularTotais, type TermosProposta } from "../propostas/regras.ts";
import { limpezaDoContrato, outrosCustosDoContrato, resumoContrato, totalMensalDoResumo } from "../contrato-assinar.ts";
import { TEXTO_AVISO_ACEITES, avisoDosAceites, copiaDoAnuncio, valoresDaCopia, valoresDaVersao } from "./valores-do-aceite.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

register(pathToFileURL("src/lib/contrato/e1283-harness/loader.mjs"));
const S = await import("./valores-do-aceite-servidor.ts");

const IMOVEL = "11111111-0000-4000-8000-000000000001";
const LEAD = "22222222-0000-4000-8000-000000000002";
const PROPOSTA = "33333333-0000-4000-8000-000000000003";
const CONTRATO = "44444444-0000-4000-8000-000000000004";

/** O anúncio no dia da aceitação: 2.400 + condomínio 350 + contas fixas 200 + 2 limpezas de 90. */
const ANUNCIO = { id: IMOVEL, monthly_price: 2400, condo_fee: 350, utilities_mode: "fixed", utilities_estimate: 200, limpeza_estadia: { porMes: 2, inclui: "cozinha e banheiros", valorMes: 180 } };
/** O mesmo anúncio editado pelo dono DEPOIS da aceitação (tudo mais caro). */
const EDITADO = { monthly_price: 3100, condo_fee: 999, utilities_mode: "fixed", utilities_estimate: 450, limpeza_estadia: { porMes: 4, inclui: "tudo", valorMes: 800 } };

function banco(o: { versao?: Record<string, unknown>; copia?: Record<string, unknown> | null } = {}) {
  return criarBanco({
    properties: [{ ...ANUNCIO }],
    propostas: [{ id: PROPOSTA, property_id: IMOVEL, lead_id: LEAD, status: "aceita", versao_atual: 2 }],
    proposta_versoes: [
      // A versão 1 (a primeira oferta) nunca vale: vale a versão ATUAL, a aceite.
      { proposta_id: PROPOSTA, versao: 1, condominio: 1, consumo: 1, limpezas_mes: 1, valor_limpeza: 1 },
      { proposta_id: PROPOSTA, versao: 2, condominio: 300, consumo: 150, limpezas_mes: 2, valor_limpeza: 80, ...(o.versao ?? {}) },
    ],
    valores_do_aceite: o.copia ? [{ lead_id: LEAD, ...o.copia }] : [],
    contratos: [],
    leads: [{ id: LEAD, property_id: IMOVEL, status: "accepted" }],
  });
}

/** O leitor do anúncio (o caminho de antes), contado: a regra nova não o pode chamar quando há aceite. */
function leitorDoAnuncio(db: ReturnType<typeof criarBanco>) {
  const chamadas = { n: 0 };
  const ler = async () => {
    chamadas.n++;
    const c = copiaDoAnuncio(db.banco.properties[0] as Record<string, unknown>);
    return { outrosCustosMes: (c?.condominio ?? 0) + (c?.contas_fixas ?? 0), limpezaEstadia: c?.limpeza_estadia ?? null };
  };
  return { chamadas, ler };
}

const editarAnuncio = (db: ReturnType<typeof criarBanco>) => Object.assign(db.banco.properties[0], EDITADO);

const dadosResumo = { contratoId: CONTRATO, imovel: "Casa", prazoDias: 60, ocupantes: 1, criadoEm: "2026-12-11" };

test("A1 com proposta: editar o anúncio entre a aceitação e a assinatura não muda o total congelado", async () => {
  const db = banco();
  const leitor = leitorDoAnuncio(db);
  const antes = await S.extrasParaCongelar(db.admin, { lead_id: LEAD, proposta_id: PROPOSTA }, leitor.ler);
  editarAnuncio(db);
  const depois = await S.extrasParaCongelar(db.admin, { lead_id: LEAD, proposta_id: PROPOSTA }, leitor.ler);
  assert.deepEqual(depois, antes);
  assert.equal(depois.fonte, "proposta");
  assert.equal(depois.outrosCustosMes, 450);
  assert.deepEqual(depois.limpezaEstadia, { porMes: 2, inclui: "", valorMes: 160 });
  assert.equal(leitor.chamadas.n, 0, "com a proposta aceite, o anúncio nem se lê");
});

test("A2 com os extras vindos da proposta, o total assinado é o da proposta", async () => {
  const db = banco();
  editarAnuncio(db);
  const leitor = leitorDoAnuncio(db);
  const ex = await S.extrasParaCongelar(db.admin, { lead_id: LEAD, proposta_id: PROPOSTA }, leitor.ler);
  // O congelado, lido como o resumo o lê depois da 1.ª assinatura.
  const congeladas = { outrosCustosMes: ex.outrosCustosMes, limpezaEstadia: ex.limpezaEstadia };
  const outros = outrosCustosDoContrato({ algumaAssinatura: true, vivo: 99999, congeladas });
  const limpeza = limpezaDoContrato({ algumaAssinatura: true, viva: EDITADO.limpeza_estadia, congeladas });
  const total = totalMensalDoResumo({ aluguelMensal: 2400, outrosCustosMes: outros, limpezaEstadia: limpeza });
  const termos = { valorBase: 2400, descontoPct: 0, descontoValor: 0, motivoDesconto: null, descontoEstadiaPct: 0, meses: 2, dias: 60, dataEntrada: "2027-01-10", condominio: 300, consumo: 150, limpezasMes: 2, valorLimpeza: 80, taxaPet: 0, limpezaUnica: 0 } as TermosProposta;
  assert.equal(total, calcularTotais(termos).totalMensal);
  assert.equal(total, 2400 + 300 + 150 + 160);
  const linhas = resumoContrato({ ...dadosResumo, aluguelMensal: 2400, outrosCustosMes: outros, limpezaEstadia: limpeza });
  assert.ok(linhas.some((l) => /^Total por mês: R\$\s3\.010,00$/.test(l)), linhas.join(" | "));
});

test("A3 proposta só com o aluguel: vale o aceite (sem extras), mesmo com o anúncio cheio de extras", async () => {
  const db = banco({ versao: { condominio: 0, consumo: 0, limpezas_mes: 0, valor_limpeza: 0 } });
  const leitor = leitorDoAnuncio(db);
  const ex = await S.extrasParaCongelar(db.admin, { lead_id: LEAD, proposta_id: PROPOSTA }, leitor.ler);
  assert.deepEqual(ex, { fonte: "proposta", outrosCustosMes: 0, limpezaEstadia: null });
  assert.equal(leitor.chamadas.n, 0);
  assert.equal(totalMensalDoResumo({ aluguelMensal: 2400, outrosCustosMes: ex.outrosCustosMes, limpezaEstadia: ex.limpezaEstadia }), null);
});

test("A4 sem proposta: o aceite da candidatura guarda a cópia do anúncio; editar depois não muda o contrato", async () => {
  const db = banco();
  assert.equal(await S.guardarCopiaDoAceite(db.admin, LEAD, IMOVEL), true);
  assert.deepEqual(db.banco.valores_do_aceite.map(({ lead_id, aluguel_mensal, condominio, contas_fixas, limpeza_estadia }) => ({ lead_id, aluguel_mensal, condominio, contas_fixas, limpeza_estadia })), [
    { lead_id: LEAD, aluguel_mensal: 2400, condominio: 350, contas_fixas: 200, limpeza_estadia: { porMes: 2, inclui: "cozinha e banheiros", valorMes: 180 } },
  ]);
  editarAnuncio(db);
  // Uma segunda gravação (o mesmo aceite repetido) não troca a cópia: a primeira fica.
  assert.equal(await S.guardarCopiaDoAceite(db.admin, LEAD, IMOVEL), true);
  assert.equal(db.banco.valores_do_aceite.length, 1);
  assert.equal(db.banco.valores_do_aceite[0].aluguel_mensal, 2400);
  const leitor = leitorDoAnuncio(db);
  assert.equal(await S.aluguelSemProposta(db.admin, LEAD, 3100), 2400);
  const ex = await S.extrasParaCongelar(db.admin, { lead_id: LEAD, proposta_id: null }, leitor.ler);
  assert.deepEqual(ex, { fonte: "aceite", outrosCustosMes: 550, limpezaEstadia: { porMes: 2, inclui: "cozinha e banheiros", valorMes: 180 } });
  assert.equal(leitor.chamadas.n, 0);
  assert.equal(totalMensalDoResumo({ aluguelMensal: 2400, outrosCustosMes: ex.outrosCustosMes, limpezaEstadia: ex.limpezaEstadia }), 3130);
});

test("A4b a cópia só se grava com o anúncio lido; contas por consumo não entram", async () => {
  const db = banco();
  db.banco.properties[0].utilities_mode = "real";
  assert.equal(await S.guardarCopiaDoAceite(db.admin, LEAD, IMOVEL), true);
  assert.equal(db.banco.valores_do_aceite[0].contas_fixas, 0);
  const sem = banco();
  assert.equal(await S.guardarCopiaDoAceite(sem.admin, LEAD, "99999999-0000-4000-8000-000000000009"), false);
  assert.equal(sem.banco.valores_do_aceite.length, 0);
  const falha = banco();
  falha.falhas.add("valores_do_aceite:upsert");
  assert.equal(await S.guardarCopiaDoAceite(falha.admin, LEAD, IMOVEL), false);
  const falhaLer = banco();
  falhaLer.falhas.add("properties:select");
  assert.equal(await S.guardarCopiaDoAceite(falhaLer.admin, LEAD, IMOVEL), false);
});

test("A5 contrato anterior à regra (sem proposta e sem cópia): os do anúncio, como antes", async () => {
  const db = banco();
  const leitor = leitorDoAnuncio(db);
  const ex = await S.extrasParaCongelar(db.admin, { lead_id: LEAD, proposta_id: null }, leitor.ler);
  assert.equal(ex.fonte, "anuncio");
  assert.equal(ex.outrosCustosMes, 550);
  assert.equal(leitor.chamadas.n, 1);
  // #4563, ponto 8: "anterior à regra" é o aceite antes da marca da 0390 (o momento entra na linha da candidatura).
  db.banco.leads[0].accepted_at = "2026-11-30T12:00:00Z";
  assert.equal(await S.aluguelSemProposta(db.admin, LEAD, 2777), 2777);
  // Depois da marca, sem a cópia, não há "como antes": lança AceiteSemCopia (nenhum contrato nasce).
  db.banco.leads[0].accepted_at = "2026-12-12T03:00:00Z";
  await assert.rejects(S.aluguelSemProposta(db.admin, LEAD, 2777), S.AceiteSemCopia);
});

test("A6 leitura que falha lança; a tabela ainda sem a 0390 é o caminho de antes", async () => {
  for (const t of ["propostas", "proposta_versoes"]) {
    const db = banco();
    db.falhas.add(`${t}:select`);
    await assert.rejects(S.extrasParaCongelar(db.admin, { lead_id: LEAD, proposta_id: PROPOSTA }, leitorDoAnuncio(db).ler), S.ValoresDoAceiteIlegiveis);
  }
  const semVersao = banco();
  semVersao.banco.proposta_versoes = [];
  await assert.rejects(S.extrasParaCongelar(semVersao.admin, { lead_id: LEAD, proposta_id: PROPOSTA }, leitorDoAnuncio(semVersao).ler), S.ValoresDoAceiteIlegiveis);
  const db = banco();
  db.falhas.add("valores_do_aceite:select");
  await assert.rejects(S.extrasParaCongelar(db.admin, { lead_id: LEAD, proposta_id: null }, leitorDoAnuncio(db).ler), S.ValoresDoAceiteIlegiveis);
  await assert.rejects(S.aluguelSemProposta(db.admin, LEAD, 2400), S.ValoresDoAceiteIlegiveis);
  // Sem a tabela (banco antes da 0390): o PostgREST responde 42P01 / PGRST205 — segue como antes.
  for (const code of ["42P01", "PGRST205"]) {
    const ausente = { from: () => ({ select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: null, error: { code, message: "relation does not exist" } }) }) }) }) };
    assert.equal(await S.lerValoresDoAceite(ausente, { lead_id: LEAD, proposta_id: null }), null);
  }
});

test("A7 a limpeza da proposta com 3 (ou até 8) limpezas por mês continua no resumo congelado", async () => {
  const db = banco({ versao: { limpezas_mes: 3, valor_limpeza: 70 } });
  const ex = await S.extrasParaCongelar(db.admin, { lead_id: LEAD, proposta_id: PROPOSTA }, leitorDoAnuncio(db).ler);
  assert.deepEqual(ex.limpezaEstadia, { porMes: 3, inclui: "", valorMes: 210 });
  const limpeza = limpezaDoContrato({ algumaAssinatura: true, viva: null, congeladas: { limpezaEstadia: ex.limpezaEstadia, outrosCustosMes: ex.outrosCustosMes } });
  assert.deepEqual(limpeza, { porMes: 3, inclui: "", valorMes: 210 });
  assert.equal(totalMensalDoResumo({ aluguelMensal: 2400, outrosCustosMes: ex.outrosCustosMes, limpezaEstadia: limpeza }), 2400 + 450 + 210);
  assert.equal(limpezaDoContrato({ algumaAssinatura: true, viva: null, congeladas: { limpezaEstadia: { porMes: 9, inclui: "", valorMes: 10 } } }), null);
  assert.equal(limpezaDoContrato({ algumaAssinatura: true, viva: null, congeladas: { limpezaEstadia: { porMes: 2.5, inclui: "", valorMes: 10 } } }), null);
});

test("puras: a versão, a cópia do anúncio e a cópia lida", () => {
  assert.deepEqual(valoresDaVersao({ condominio: "300.00", consumo: "150.50", limpezas_mes: 2, valor_limpeza: "80.25" }), { outrosCustosMes: 450.5, limpezaEstadia: { porMes: 2, inclui: "", valorMes: 160.5 } });
  assert.deepEqual(valoresDaVersao({ condominio: -5, consumo: null, limpezas_mes: 2, valor_limpeza: 0 }), { outrosCustosMes: 0, limpezaEstadia: { porMes: 2, inclui: "", valorMes: 0 } });
  assert.deepEqual(copiaDoAnuncio({ ...ANUNCIO, monthly_price: "2400.00" }), { aluguel_mensal: 2400, condominio: 350, contas_fixas: 200, limpeza_estadia: { porMes: 2, inclui: "cozinha e banheiros", valorMes: 180 } });
  assert.equal(copiaDoAnuncio({ ...ANUNCIO, monthly_price: 0 }), null);
  assert.equal(copiaDoAnuncio({ ...ANUNCIO, limpeza_estadia: { porMes: 3 } })?.limpeza_estadia, null);
  assert.deepEqual(valoresDaCopia({ aluguel_mensal: "2400.00", condominio: "350.00", contas_fixas: "200.00", limpeza_estadia: null }), { aluguelMensal: 2400, outrosCustosMes: 550, limpezaEstadia: null });
});

test("A8 o aviso do editor: o texto exacto, só quando um valor muda e há aceites por assinar", async () => {
  // ASSERÇÃO ALTERADA (coordenador, leitura do #4563): o texto em português do Brasil — "aceitas", não "aceites".
  assert.equal(TEXTO_AVISO_ACEITES, "Esta mudança vale para novos pedidos. As propostas já aceitas mantêm os valores combinados.");
  const antes = { monthlyPrice: "2400", condoFee: "350", limpeza: { porMes: 2, inclui: "x", valorMes: 180 } };
  assert.equal(avisoDosAceites(1, antes, { ...antes }), false);
  assert.equal(avisoDosAceites(1, antes, { ...antes, monthlyPrice: "2500" }), true);
  assert.equal(avisoDosAceites(1, antes, { ...antes, condoFee: "400" }), true);
  assert.equal(avisoDosAceites(1, antes, { ...antes, limpeza: { porMes: 2, inclui: "x", valorMes: 200 } }), true);
  assert.equal(avisoDosAceites(1, antes, { ...antes, limpeza: { porMes: 2, inclui: "outro texto", valorMes: 180 } }), false);
  assert.equal(avisoDosAceites(0, antes, { ...antes, monthlyPrice: "2500" }), false);

  // A contagem: proposta aceite sem contrato assinado conta; com uma assinatura, não; cópia de candidatura idem.
  const db = banco({ copia: { aluguel_mensal: 2400, condominio: 0, contas_fixas: 0, limpeza_estadia: null } });
  assert.equal(await S.contarAceitesPorAssinar(db.admin, IMOVEL), 2);
  db.banco.contratos.push({ id: CONTRATO, property_id: IMOVEL, lead_id: LEAD, proposta_id: PROPOSTA, status: "ativo", assinado_proprietario_em: "2026-12-11T10:00:00Z", assinado_inquilino_em: null });
  assert.equal(await S.contarAceitesPorAssinar(db.admin, IMOVEL), 1);
  db.banco.contratos.push({ id: "55555555-0000-4000-8000-000000000005", property_id: IMOVEL, lead_id: LEAD, proposta_id: null, status: "ativo", assinado_proprietario_em: null, assinado_inquilino_em: "2026-12-11T10:00:00Z" });
  assert.equal(await S.contarAceitesPorAssinar(db.admin, IMOVEL), 0);
  db.banco.propostas[0].status = "recusada";
  db.banco.contratos.length = 0;
  db.banco.leads[0].status = "rejected";
  assert.equal(await S.contarAceitesPorAssinar(db.admin, IMOVEL), 0);
  const falha = banco();
  falha.falhas.add("propostas:select");
  await assert.rejects(S.contarAceitesPorAssinar(falha.admin, IMOVEL));
});

const fonte = (f: string) => fonteSemComentarios(readFileSync(f, "utf8"));

test("A9 as ligações: a assinatura congela pelo aceite; o fecho e o contrato levam o aluguel da cópia", () => {
  const assinar = fonte("src/lib/data/contrato-assinar-actions.ts");
  // As duas escritas do congelado (a 1.ª assinatura e o pacote da 0144) levam os extras do aceite.
  const congela = assinar.match(/outrosCustosMes: extras\.outrosCustosMes/g) ?? [];
  assert.equal(congela.length, 2, "as duas escritas do congelado usam extrasParaCongelar");
  assert.equal((assinar.match(/limpezaEstadia: extras\.limpezaEstadia/g) ?? []).length, 2);
  // O anúncio do dia só se lê no caminho de antes (contrato sem proposta e sem cópia), dentro de extrasDoContrato.
  assert.equal((assinar.match(/await lerOutrosCustosVivos\(/g) ?? []).length, 1);
  assert.equal((assinar.match(/await lerLimpezaViva\(/g) ?? []).length, 1);
  assert.match(assinar, /async function extrasDoContrato[\s\S]*?await lerOutrosCustosVivos\([\s\S]*?extrasParaCongelar\(admin/);
  // O resumo antes da assinatura (o que se lê é o que se assina) também vem do aceite.
  assert.match(assinar, /async function completarPets[\s\S]*?extrasParaCongelar\(/);
  assert.match(assinar, /COLUNAS =[\s\S]*?lead_id[\s\S]*?proposta_id/);
  for (const f of ["src/lib/data/actions.ts", "src/lib/data/fechamento-servidor.ts"]) {
    const s = fonte(f);
    assert.match(s, /acordada \? acordada\.valorMensal : await aluguelSemProposta\(admin, lead\.id as string, Number\(imovel\??\.monthly_price\)\)/, f);
  }
  // ASSERÇÃO ALTERADA (#4563, achado A1 da Pista 3): a cópia grava-se DEPOIS de a candidatura mudar para aceite (antes:
  // antes). Sem a cópia, não aceita: o aceite desfaz-se e a acção recusa. O comportamento está em
  // src/lib/data/a1-aceite-copia-velha.test.ts.
  const leads = fonte("src/lib/data/leads-actions.ts");
  const guarda = leads.indexOf("guardarCopiaDoAceite(admin, leadId, lead.property_id");
  const muda = leads.indexOf('status: "accepted"');
  assert.ok(muda > 0 && guarda > muda, "a cópia grava-se depois da mudança para aceite");
  assert.match(leads.slice(guarda - 80, guarda + 900), /if \(!\(await guardarCopiaDoAceite[\s\S]*?status: "new"[\s\S]*?return \{ ok: false/);
});

test("A9b o editor: a página conta as aceites por assinar e o cliente mostra o aviso pela regra", () => {
  const pagina = fonte("src/app/(dashboard)/dashboard/imoveis/[id]/editar/page.tsx");
  assert.match(pagina, /contarAceitesPorAssinar\(/);
  assert.match(pagina, /aceitesPorAssinar=\{aceitesPorAssinar\}/);
  const cliente = fonte("src/app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");
  assert.match(cliente, /avisoDosAceites\(aceitesPorAssinar,/);
  assert.match(cliente, /\{TEXTO_AVISO_ACEITES\}/);
  assert.match(cliente, /data-testid="editar-aviso-aceites"/);
  // O aviso aparece na secção do valor que mudou: o preço (aluguel e condomínio) e a limpeza.
  assert.match(cliente, /avisoNoPreco = avisoDosAceites\(aceitesPorAssinar, valoresGravados, \{ \.\.\.valoresGravados, monthlyPrice, condoFee \}\)/);
  assert.match(cliente, /avisoNaLimpeza = avisoDosAceites\(aceitesPorAssinar, valoresGravados, \{ \.\.\.valoresGravados, limpeza \}\)/);
  assert.match(cliente, /tudo incluído[\s\S]{0,120}\{avisoNoPreco && notaAceites\}/);
  assert.match(cliente, /<LimpezaEstadiaCampos value=\{limpeza\} onChange=\{setLimpeza\} \/>\s*\{avisoNaLimpeza && notaAceites\}/);
});

const ler = (p: string) => fonteSemComentarios(readFileSync(`src/${p}`, "utf8"));

/*
  Leitura do #4563 pelo coordenador.
  C1 — o "consumo" da proposta é o valor combinado que o contrato cobra todo mês: entra no total mensal da versão
       (calcularTotais) e no total do contrato de que saem os pagamentos (contasDoContrato). Do anúncio, só nasce
       preenchido com o consumo FIXO (no regime medido, 0). Congelar condomínio + consumo é congelar o que se cobra.
  C2 — depois do aceite a versão atual não muda: a contraproposta só avança a versão com a proposta em aberto e na
       versão que respondeu (o mesmo update condicional do aceite); se perder a corrida, apaga a versão que gravou.
*/
test("C1 — o consumo congelado é o mesmo que o total da proposta cobra; do anúncio, só o consumo fixo", async () => {
  const termos = { valorBase: 3000, descontoPct: 0, descontoValor: 0, motivoDesconto: null, descontoEstadiaPct: 0, meses: 3, dias: 90, dataEntrada: "2027-01-10", condominio: 400, consumo: 250, limpezasMes: 0, valorLimpeza: 0, taxaPet: 0, limpezaUnica: 0 };
  const tot = calcularTotais(termos as TermosProposta);
  const congelado = valoresDaVersao({ condominio: 400, consumo: 250, limpezas_mes: 0, valor_limpeza: 0 });
  assert.equal(tot.totalMensal, tot.valorMensal + congelado.outrosCustosMes, "total por mês da proposta = aluguel + o que congela");
  const pag = ler("lib/pagamento-componentes.ts");
  assert.match(pag, /totalContratoDaProposta: e\.comProposta \? e\.preco\.totalContrato : null/, "os pagamentos saem do total do contrato da proposta");
  const precos = ler("lib/precos.ts");
  assert.match(precos, /consumo: inc\.consumoFixo,/, "a proposta nasce com o consumo fixo do anúncio");
});

test("C2 — a contraproposta só avança a versão com a proposta em aberto; perdeu a corrida, apaga a versão que gravou", () => {
  const acoes = ler("lib/data/propostas-actions.ts");
  assert.match(
    acoes,
    /\.update\(\{ status: "contraproposta", versao_atual: versao, [^}]*\}\)\s*\.eq\("id", p\.id\)\s*\.eq\("versao_atual", p\.versao_atual\)\s*\.in\("status", \["enviada", "vista", "contraproposta"\]\)\s*\.select\("id"\)\s*\.maybeSingle\(\);\s*if \(!avancou\) \{\s*await s\.admin\.from\("proposta_versoes"\)\.delete\(\)\.eq\("proposta_id", p\.id\)\.eq\("versao", versao\);\s*return \{ ok: false, error: "A proposta mudou enquanto você respondia\. Abra de novo\." \};\s*\}\s*await registrarVersaoDaProposta/,
  );
  // E o aceite: só com a versão atual e a proposta em aberto (taxa-matriz 13).
  assert.match(acoes, /\.eq\("id", p\.id\)\s*\.eq\("versao_atual", v\.versao\)\s*\.in\("status", \["enviada", "vista", "contraproposta"\]\)/);
  // Nenhum outro sítio muda a versão atual de uma proposta.
  assert.equal((acoes.match(/versao_atual: (?!number)/g) ?? []).length, 2, "só a criação (1) e a contraproposta");
});
