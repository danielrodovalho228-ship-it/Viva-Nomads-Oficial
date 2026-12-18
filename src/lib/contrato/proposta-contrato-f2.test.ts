/*
  Proposta e contrato, fatia 2 (mockups aprovados de 12/12/2026): a tela do contrato com o estado das assinaturas, a
  assinatura pendente com prazo e lembrete, o contrato ativo com a entrada e os documentos do contrato.
  Vermelho antes (na main não há telas-contrato.ts nem telas-do-contrato.tsx: cada teste cai no import dinâmico);
  verde depois. As telas são o .tsx real, renderizado pelo harness (f2-tela-harness).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const regras = () => import("./telas-contrato.ts");
const harness = () => import("./f2-tela-harness/telas.ts");
const fonte = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../${p}`, import.meta.url), "utf8"));

test("C1: o estado das assinaturas — quem assinou (data e hora de Brasília), a vez de cada lado, quem não assinou", async () => {
  const { assinaturasDoContrato, tituloDasAssinaturas } = await regras();
  const nomes = { proprietario: "Daniel Dono", inquilino: "Ana Souza" };
  const base = { nomes, assinadoProprietarioEm: "2026-12-12T12:12:00Z", assinadoInquilinoEm: null, fechada: false };
  const dono = assinaturasDoContrato({ ...base, papel: "proprietario" });
  assert.deepEqual(dono.map((l) => l.quem), ["inquilino", "proprietario"], "a moradora primeiro, como no mockup");
  assert.equal(dono[1].texto, "Assinou em 12/12/2026 às 09:12");
  assert.equal(dono[0].estado, "a_espera");
  assert.equal(dono[0].texto, "Ainda não assinou");
  const morador = assinaturasDoContrato({ ...base, papel: "inquilino" });
  assert.equal(morador[0].estado, "sua_vez");
  assert.equal(morador[0].texto, "A sua vez de assinar");
  const ninguem = assinaturasDoContrato({ ...base, assinadoProprietarioEm: null, papel: "proprietario" });
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.equal(ninguem[0].texto, "Aguardando");
  const fechada = assinaturasDoContrato({ ...base, fechada: true, papel: "proprietario" });
  assert.equal(fechada[0].estado, "nao_assinou");
  assert.equal(tituloDasAssinaturas(base), "Falta uma assinatura");
  assert.equal(tituloDasAssinaturas({ ...base, assinadoInquilinoEm: "2026-12-12T13:00:00Z" }), "Assinado pelos dois lados");
  assert.equal(tituloDasAssinaturas({ ...base, fechada: true }), "A assinatura fechou");
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.equal(tituloDasAssinaturas({ ...base, assinadoProprietarioEm: null }), "Aguardando as assinaturas");
});

test("C2: o prazo da assinatura é a data de entrada (E1283) — horas até 48 h, dias depois; some quando passa", async () => {
  const { prazoDaAssinatura } = await regras();
  const agora = Date.parse("2026-12-12T12:00:00Z");
  assert.equal(prazoDaAssinatura("2026-12-12T21:00:00Z", agora), "Faltam 9 horas para o prazo fechar");
  assert.equal(prazoDaAssinatura("2026-12-12T12:30:00Z", agora), "Falta 1 hora para o prazo fechar");
  assert.equal(prazoDaAssinatura("2026-12-14T12:00:00Z", agora), "Faltam 48 horas para o prazo fechar");
  assert.equal(prazoDaAssinatura("2026-12-16T13:00:00Z", agora), "Faltam 5 dias para o prazo fechar");
  assert.equal(prazoDaAssinatura("2026-12-12T11:00:00Z", agora), null);
  assert.equal(prazoDaAssinatura(null, agora), null);
});

test("C3: o lembrete — só quem já assinou, com a outra em falta e o prazo aberto; no máximo um por dia", async () => {
  const { lembreteCabe, podeLembrar, textoDoLembrete, PREFIXO_LEMBRETE } = await regras();
  const base = { papel: "proprietario" as const, assinadoProprietarioEm: "x", assinadoInquilinoEm: null, fechada: false, status: "ativo" };
  assert.equal(lembreteCabe(base), true);
  assert.equal(lembreteCabe({ ...base, papel: "inquilino" }), false, "quem ainda não assinou não lembra");
  assert.equal(lembreteCabe({ ...base, assinadoInquilinoEm: "y" }), false, "as duas assinaram");
  assert.equal(lembreteCabe({ ...base, fechada: true }), false, "a assinatura fechou");
  assert.equal(lembreteCabe({ ...base, status: "cancelado" }), false);
  const agora = Date.parse("2026-12-12T12:00:00Z");
  assert.equal(podeLembrar(null, agora), true);
  assert.equal(podeLembrar("2026-12-11T12:00:00Z", agora), true, "24 horas depois, pode outra vez");
  assert.equal(podeLembrar("2026-12-11T12:00:01Z", agora), false, "menos de 24 horas, não");
  assert.ok(textoDoLembrete("Ana").startsWith(PREFIXO_LEMBRETE), "o prefixo é o que conta um por dia");
});

test("C4: a entrada só depois das duas assinaturas; o documento de cada pagamento é o recibo de aluguel (CPF e CNPJ)", async () => {
  const R = await regras();
  const { entradaDoContrato } = R;
  assert.equal(entradaDoContrato({ assinadoPelasDuas: false, primeiroPagamento: 3650, caucao: 1500 }), null);
  assert.deepEqual(entradaDoContrato({ assinadoPelasDuas: true, primeiroPagamento: 3650.5, caucao: 1500 }), { primeiroPagamento: 3650.5, caucao: 1500, total: 5150.5 });
  assert.deepEqual(entradaDoContrato({ assinadoPelasDuas: true, primeiroPagamento: 3650, caucao: 0 }), { primeiroPagamento: 3650, caucao: null, total: 3650 });
  // Asserção alterada (regra única do Gerente, 13/12/2026, dúvidas do #4733: o aluguel não tem nota fiscal, nem para CPF
  // nem para CNPJ; todo pagamento ao proprietário gera o recibo de aluguel). Guarda: aluguel-sem-nota-guardas.
  assert.equal("documentoFiscalDeQuemRecebe" in R, false, "o documento já não depende do tipo de quem recebe");
});

test("C5: tela 13 — o dono assinou: prazo, o que acontece se passar, 'Lembrar Ana' e a conversa (sem canal novo)", async () => {
  const h = await harness();
  const { TEXTO_SE_O_PRAZO_PASSAR } = await regras();
  const html = h.assinaturas();
  const t = h.textoDe(html);
  assert.match(html, /data-testid="contrato-prazo-assinatura"/);
  assert.match(t, /Faltam 9 horas para o prazo fechar/);
  assert.ok(t.includes(TEXTO_SE_O_PRAZO_PASSAR));
  assert.match(t, /Lembrar Ana/);
  assert.doesNotMatch(html, /data-testid="contrato-lembrar" disabled/);
  assert.match(html, /href="\/dashboard\/mensagens\?conversa=abc" data-testid="contrato-falar-na-conversa"/);
  assert.match(t, /Ana Souza · moradora ou morador Ainda não assinou/);
  assert.match(t, /Daniel Dono · proprietário Assinou em 12\/12\/2026 às 06:12/);
});

test("C6: o lembrete de hoje já foi — o botão fica desligado; quem ainda não assinou não vê o lembrete", async () => {
  const h = await harness();
  assert.match(h.assinaturas({ ultimoLembreteEm: "2026-12-12T08:00:00Z" }), /<button disabled="" data-testid="contrato-lembrar"/);
  const morador = h.assinaturas({ papel: "inquilino" });
  assert.doesNotMatch(morador, /contrato-lembrar/);
  assert.match(h.textoDe(morador), /A sua vez de assinar/);
  assert.match(h.textoDe(morador), /Falar com Daniel na conversa/);
});

test("C7: as duas assinaram — sem prazo nem lembrete; tela 7 com a entrada direta ao proprietário e a frase da caução", async () => {
  const h = await harness();
  const { TEXTO_ENTRADA_DIRETA } = await regras();
  const { CAUCAO_FRASE } = await import("../../config/textos-regulados.ts");
  const ambas = { assinadoInquilinoEm: "2026-12-12T10:00:00Z" };
  const a = h.assinaturas(ambas);
  assert.doesNotMatch(a, /contrato-prazo-assinatura|contrato-se-o-prazo-passar|contrato-lembrar/);
  assert.match(h.textoDe(a), /Assinado pelos dois lados/);
  const e = h.textoDe(h.entrada(ambas));
  assert.match(e, /1\.º pagamento \(com a limpeza de preparo\) R\$ 3\.650/);
  assert.match(e, /Caução R\$ 1\.500/);
  assert.match(e, /Total da entrada R\$ 5\.150/);
  assert.ok(e.includes(TEXTO_ENTRADA_DIRETA));
  assert.ok(e.includes(CAUCAO_FRASE));
  assert.equal(h.entrada(), "", "sem as duas assinaturas, sem a entrada");
  assert.equal(h.entrada({ ...ambas, status: "concluido" }), "", "contrato encerrado: a entrada já não é a tela");
});

test("C8: tela 9 — os documentos: a regra do recibo de aluguel, igual para CPF e CNPJ; nada 'a anexar'", async () => {
  // Asserção alterada (regra única do Gerente, 13/12/2026, dúvidas do #4733: o aluguel não tem nota fiscal, nem para CPF
  // nem para CNPJ; todo pagamento ao proprietário gera o recibo de aluguel). Guarda: aluguel-sem-nota-guardas.
  const h = await harness();
  const { TEXTO_REGRA_DOCUMENTO_FISCAL } = await regras();
  const doc = { id: "d1", rotulo: "Recibo", numero: "R-0001", valor: 3650, criadoEm: "2026-12-12T12:00:00Z", anulada: false };
  const pago = { pagamentoId: "p2", tipo: "Aluguel", total: 3650, documentoId: null, anulada: false };
  const pf = h.documentos({ tipoPessoaDeQuemRecebe: "pf" }, { documentos: [doc], recibos: [{ ...pago, documentoId: "d1" }] });
  assert.ok(h.textoDe(pf).includes(TEXTO_REGRA_DOCUMENTO_FISCAL));
  assert.match(pf, /href="\/api\/documentos\/d1"/);
  assert.doesNotMatch(pf, /contrato-nota-a-anexar/);
  const pj = h.documentos({ tipoPessoaDeQuemRecebe: "pj" }, { documentos: [], recibos: [pago] });
  assert.ok(h.textoDe(pj).includes(TEXTO_REGRA_DOCUMENTO_FISCAL));
  assert.doesNotMatch(pj, /contrato-nota-a-anexar|data-tipo=/);
  assert.doesNotMatch(h.textoDe(pj), /nota fiscal|a anexar/i);
  assert.match(h.documentos({}, "falhou"), /contrato-documentos-falhou/);
  assert.match(h.documentos({}, { documentos: [], recibos: [] }), /contrato-documentos-vazio/);
});

test("C9: a ligação — o detalhe do contrato mostra as três telas; o lembrete vai pela MESMA conversa e confere o um por dia no servidor", async () => {
  await regras();
  const det = fonte("components/contrato/contrato-detalhe.tsx");
  assert.match(det, /<AssinaturasDoContrato d=\{dadosTelas\} \/>/);
  assert.match(det, /<EntradaDoContrato d=\{dadosTelas\} \/>/);
  assert.match(det, /<DocumentosDoContrato d=\{dadosTelas\} docs=\{docsDoContrato\} \/>/);
  assert.match(det, /lerTelasDoContrato\(c\.id\)\.catch\(/, "leitura que falha vira aviso, não some calada");
  assert.match(det, /<AssinarContrato /, "a assinatura continua no serviço de hoje");
  const acao = fonte("lib/data/lembrete-assinatura-actions.ts");
  assert.match(acao, /^"use server";/);
  assert.match(acao, /sendMessage\(\{/);
  assert.match(acao, /lembreteCabe\(/);
  assert.match(acao, /podeLembrar\(t\.ultimoLembreteEm, Date\.now\(\)\)/);
  assert.doesNotMatch(acao, /export const /, "um arquivo 'use server' só exporta funções assíncronas");
  const leitura = fonte("lib/data/contrato-telas-servidor.ts");
  assert.match(leitura, /\.like\("body", `\$\{PREFIXO_LEMBRETE\}%`\)/);
  assert.match(leitura, /ancoraDaEntrada\(blocos, hora\)/);
  assert.match(leitura, /person_type/);
});
