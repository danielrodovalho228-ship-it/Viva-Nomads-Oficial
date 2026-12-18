/*
  E1458 · A. O pagamento com Pix (mockup 56539943, aprovado pelo Daniel): a regra pura das 5 telas.
  Escolher → código (relógio de 30 min) → à espera → confirmado com o recibo; o código vencido não cobra nem tira a casa.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  TEXTOS_PIX,
  VALIDADE_PIX_MIN,
  itensDoPagamento,
  quandoFoiPago,
  relogioPix,
  rotuloDosMeses,
  telaDoPix,
  textoDoDocumento,
  type CobrancaPix,
} from "./pix.ts";
import { CAUCAO_FRASE } from "../faixas.ts";

const AGORA = Date.parse("2026-12-10T17:00:00.000Z");
const cobranca = (o: Partial<CobrancaPix> = {}): CobrancaPix => ({
  id: "c1",
  payload: "00020126br.gov.bcb.pix.exemplo",
  qr: null,
  expiraEm: new Date(AGORA + 29 * 60_000 + 47_000).toISOString(),
  status: "pendente",
  copiadoEm: null,
  pagoEm: null,
  ...o,
});

test("X1: as telas seguem o estado da cobrança e o relógio", () => {
  assert.equal(telaDoPix(null, AGORA), "escolher");
  assert.equal(telaDoPix(cobranca(), AGORA), "codigo");
  assert.equal(telaDoPix(cobranca({ copiadoEm: new Date(AGORA).toISOString() }), AGORA), "espera");
  assert.equal(telaDoPix(cobranca({ status: "aguardando_banco" }), AGORA), "espera");
  assert.equal(telaDoPix(cobranca({ status: "paga", pagoEm: new Date(AGORA).toISOString() }), AGORA), "confirmado");
  assert.equal(telaDoPix(cobranca({ status: "expirada" }), AGORA), "expirado");
  // O código passa do prazo no aparelho: a tela muda para "expirou" sem esperar o servidor.
  assert.equal(telaDoPix(cobranca({ expiraEm: new Date(AGORA).toISOString() }), AGORA), "expirado");
  assert.equal(telaDoPix(cobranca({ copiadoEm: new Date(AGORA).toISOString(), expiraEm: new Date(AGORA - 1).toISOString() }), AGORA), "expirado");
  // Pago vale mais que o relógio: o banco confirmou, não importa a hora.
  assert.equal(telaDoPix(cobranca({ status: "paga", expiraEm: new Date(AGORA - 1).toISOString() }), AGORA), "confirmado");
});

test("X2: o relógio conta mm:ss e para no zero; a validade é de 30 minutos", () => {
  assert.equal(VALIDADE_PIX_MIN, 30);
  assert.equal(relogioPix(new Date(AGORA + 29 * 60_000 + 47_000).toISOString(), AGORA), "29:47");
  assert.equal(relogioPix(new Date(AGORA + 30 * 60_000).toISOString(), AGORA), "30:00");
  assert.equal(relogioPix(new Date(AGORA + 5_000).toISOString(), AGORA), "00:05");
  assert.equal(relogioPix(new Date(AGORA + 500).toISOString(), AGORA), "00:01");
  assert.equal(relogioPix(new Date(AGORA - 60_000).toISOString(), AGORA), "00:00");
});

test("X3: o que foi pago: os primeiros meses do bloco e a limpeza de preparo, com o total", () => {
  assert.equal(rotuloDosMeses(2), "Primeiros 2 meses");
  assert.equal(rotuloDosMeses(1), "Primeiro mês");
  assert.equal(rotuloDosMeses(3), "Primeiros 3 meses");
  const r = itensDoPagamento({ valorMensal: 4100, meses: 2, preparo: 250 });
  assert.deepEqual(r.itens, [
    { chave: "meses", rotulo: "Primeiros 2 meses", valor: 8200 },
    { chave: "preparo", rotulo: "Limpeza de preparo", valor: 250 },
  ]);
  assert.equal(r.total, 8450);
  // Sem preparo, a linha não aparece (nunca "R$ 0,00").
  const s = itensDoPagamento({ valorMensal: 3000, meses: 1, preparo: 0 });
  assert.deepEqual(s.itens.map((i) => i.chave), ["meses"]);
  assert.equal(s.total, 3000);
  // Centavos não se perdem na soma.
  assert.equal(itensDoPagamento({ valorMensal: 1000.1, meses: 3, preparo: 0.2 }).total, 3000.5);
});

test("X4: a hora do pagamento é a de Brasília, no formato do mockup", () => {
  assert.equal(quandoFoiPago("2026-12-10T17:32:00.000Z"), "10/12, às 14:32");
  assert.equal(quandoFoiPago("2026-01-02T03:05:00.000Z"), "02/01, às 00:05");
});

// Asserção alterada (ronda do Gerente, 14/12): a caução diz a frase regulada CAUCAO_FRASE, não o "guardada na Viva" do mockup.
test("X5: o documento do pagamento: recibo para CPF, nota fiscal para CNPJ, e a caução pela frase regulada", () => {
  assert.equal(
    textoDoDocumento(4100),
    `O documento está nos documentos do contrato: recibo, se quem recebe é CPF; nota fiscal, se é CNPJ. ${CAUCAO_FRASE}`,
  );
  assert.equal(textoDoDocumento(0), "O documento está nos documentos do contrato: recibo, se quem recebe é CPF; nota fiscal, se é CNPJ.");
});

test("X6: os textos são os do mockup, palavra a palavra", () => {
  assert.equal(TEXTOS_PIX.escolher.titulo, "Como quer pagar?");
  assert.equal(TEXTOS_PIX.escolher.rotulo, "Escolher a forma");
  assert.equal(TEXTOS_PIX.escolher.pix, "Confirma na hora, a qualquer hora do dia.");
  assert.equal(TEXTOS_PIX.escolher.cartao, "À vista ou em parcelas, conforme o cartão.");
  assert.equal(TEXTOS_PIX.escolher.aviso, "O pagamento é feito dentro da Viva. Nunca pague por fora.");
  assert.equal(TEXTOS_PIX.escolher.continuar, "Continuar com o Pix");
  assert.equal(TEXTOS_PIX.codigo.titulo, "Pague com o Pix");
  assert.equal(TEXTOS_PIX.codigo.camera, "Aponte a câmera do banco");
  assert.equal(TEXTOS_PIX.codigo.copieECole, "Ou copie o código e cole no aplicativo do banco:");
  assert.equal(TEXTOS_PIX.codigo.copiar, "Copiar o código Pix");
  assert.equal(TEXTOS_PIX.codigo.mudaSozinha, "Assim que o banco confirmar, esta tela muda sozinha.");
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.equal(TEXTOS_PIX.espera.titulo, "Aguardando o pagamento");
  // Asserção alterada (coordenador, 15/12: o verificador de português proíbe "à espera"; o texto diz "aguardando").
  assert.equal(TEXTOS_PIX.espera.destaque, "Estamos aguardando a confirmação do banco.");
  assert.equal(
    TEXTOS_PIX.espera.texto,
    "Pode sair desta tela. Avisamos por WhatsApp e e-mail assim que cair. Se já pagou, não pague outra vez: a confirmação pode levar alguns minutos.",
  );
  assert.equal(TEXTOS_PIX.espera.voltar, "Voltar ao contrato");
  assert.equal(TEXTOS_PIX.confirmado.titulo, "Pagamento confirmado");
  assert.equal(TEXTOS_PIX.confirmado.oQue, "O que foi pago");
  assert.equal(TEXTOS_PIX.confirmado.instrucoes, "Ver as instruções de chegada");
  assert.equal(TEXTOS_PIX.expirado.titulo, "O código expirou");
  assert.equal(TEXTOS_PIX.expirado.nada, "Nada foi cobrado");
  assert.equal(
    TEXTOS_PIX.expirado.texto,
    "O código Pix passou dos 30 minutos e já não vale. O contrato continua à sua espera, sem multa e sem perder a casa.",
  );
  assert.equal(TEXTOS_PIX.expirado.quando, "Gere um código novo e pague quando quiser, dentro do prazo do contrato.");
  assert.equal(TEXTOS_PIX.expirado.gerar, "Gerar um código novo");
  assert.equal(TEXTOS_PIX.expirado.devolve, "Se pagou mesmo assim e o valor saiu da conta, ele volta sozinho pelo banco.");
  // Os subtítulos com o valor e o contrato.
  assert.equal(TEXTOS_PIX.escolher.sub("VN-2611-0087", 8450), "Contrato VN-2611-0087 · vence agora R$ 8.450");
  assert.equal(TEXTOS_PIX.codigo.sub(8450, "29:47"), "R$ 8.450 · o código expira em 29:47");
  assert.equal(TEXTOS_PIX.espera.sub(8450, "VN-2611-0087"), "Pix de R$ 8.450 · contrato VN-2611-0087");
  assert.equal(TEXTOS_PIX.confirmado.sub("10/12, às 14:32"), "Pix recebido · 10/12, às 14:32");
  assert.equal(TEXTOS_PIX.codigo.sub(8450.5, "01:00"), "R$ 8.450,50 · o código expira em 01:00");
});

test("X7: o Pix simulado do laboratório: 30 minutos, o copiei, o aviso do banco e o pago que não volta atrás", async () => {
  const { gerarSimulado, lerSimulado, marcarCopiadoSimulado, eventoSimulado, limparSimulado, payloadSimulado } = await import("./simulado.ts");
  limparSimulado();
  const id = "7a0c1f9e-1111-4222-8333-444455556666";
  assert.equal(lerSimulado(id), null);
  const c = gerarSimulado(id, 8450, AGORA, null);
  assert.equal(c.status, "pendente");
  assert.equal(c.payload, payloadSimulado(8450));
  assert.equal(Date.parse(c.expiraEm) - AGORA, 30 * 60_000);
  assert.equal(telaDoPix(lerSimulado(id), AGORA), "codigo");
  assert.ok(marcarCopiadoSimulado(id, AGORA)?.copiadoEm);
  assert.equal(telaDoPix(lerSimulado(id), AGORA), "espera");
  assert.equal(eventoSimulado(id, "aguardando", AGORA)?.status, "aguardando_banco");
  assert.equal(eventoSimulado(id, "pago", AGORA + 1000)?.status, "paga");
  assert.equal(lerSimulado(id)?.pagoEm, new Date(AGORA + 1000).toISOString());
  // Pago é pago: nem o "expirou" nem um código novo apagam o pagamento.
  assert.equal(eventoSimulado(id, "expirado", AGORA)?.status, "paga");
  // Copiar depois de pago não mexe no pagamento: pago sem ter copiado aqui continua sem a cópia.
  const semCopia = "6d0c1f9e-1111-4222-8333-444455556666";
  gerarSimulado(semCopia, 100, AGORA, null);
  eventoSimulado(semCopia, "pago", AGORA);
  assert.equal(marcarCopiadoSimulado(semCopia, AGORA + 5_000)?.copiadoEm, null);
  assert.equal(telaDoPix(lerSimulado(semCopia), AGORA + 5_000), "confirmado");
  // O código leva os centavos do total.
  assert.match(payloadSimulado(8450.5), /\.845050$/);
  // Um código novo substitui o anterior (outro contrato não mexe neste).
  const outro = "8b0c1f9e-1111-4222-8333-444455556666";
  gerarSimulado(outro, 100, AGORA, null);
  assert.equal(eventoSimulado(outro, "expirado", AGORA)?.status, "expirada");
  assert.equal(telaDoPix(lerSimulado(outro), AGORA), "expirado");
  const novo = gerarSimulado(outro, 100, AGORA + 60_000, null);
  assert.equal(novo.status, "pendente");
  assert.equal(telaDoPix(lerSimulado(outro), AGORA + 60_000), "codigo");
  assert.equal(eventoSimulado("9c0c1f9e-1111-4222-8333-444455556666", "pago", AGORA), null);
  limparSimulado();
});

test("X8: as guardas do servidor: a chave, só o inquilino, e o simulado só no laboratório", async () => {
  const { readFileSync } = await import("node:fs");
  const { fonteSemComentarios } = await import("../fonte-sem-comentarios.ts");
  const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));
  const { pixMoradorAtivo } = await import("../flags.ts");
  assert.equal(pixMoradorAtivo(undefined), false);
  assert.equal(pixMoradorAtivo("1"), false);
  assert.equal(pixMoradorAtivo("on"), true);
  const pagina = ler("../../app/(dashboard)/dashboard/estadia/[contratoId]/pagar/page.tsx");
  assert.match(pagina, /if \(!pixMoradorAtivo\(\)\) notFound\(\);/);
  assert.match(pagina, /if \(!resumo\) return null;/);
  assert.match(pagina, /if \(!aberto\) notFound\(\);/);
  const servidor = ler("./servidor.ts");
  assert.match(servidor, /if \("erro" in ctx \|\| ctx\.papel !== "inquilino"\) return null;/);
  const acoes = ler("../data/pix-morador-actions.ts");
  assert.match(acoes, /if \(!pixMoradorAtivo\(\)\) return null;/);
  assert.equal((acoes.match(/if \(!ok \|\| !integracoesSimuladas\(\)\) return \{ ok: false, error: TEXTOS_PIX\.indisponivel \};/g) ?? []).length, 2);
  // Gerar de novo depois de pago devolve o pagamento: nunca um segundo código para a mesma conta.
  assert.match(acoes, /if \(atual\?\.status === "paga"\) return \{ ok: true, cobranca: atual \};/);
  assert.doesNotMatch(acoes, /asaas/i, "nenhuma cobrança real ao morador sai desta tela");
  const lab = ler("../../app/api/lab/pix/route.ts");
  assert.match(lab, /if \(!integracoesSimuladas\(\) \|\| !process\.env\.LAB_OUTBOX\) return new Response\("Não encontrado\.", \{ status: 404 \}\);/);
});
