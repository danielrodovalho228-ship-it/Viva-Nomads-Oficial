/*
  E1261 PR 3 — os textos da disputa, na íntegra do coordenador (lote 28, textos 1 a 6; secção 10.4, avisos 9 a 12, com o ajuste
  do lote 28: "devolução total de {valor}"; o texto 13 do lote 27 para o arquivo que não subiu), e a regra dos limites do
  valor (lote 28, ponto 4: da parte indiscutível à caução inteira; F19). Puro.
  Roda: node --test src/lib/caucao/e1261-disputa-textos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { brl } from "./devolucao-maquina.ts";

const D = (await import("./disputa.ts")) as unknown as Record<string, unknown>;
const fn = <A>(n: string) => {
  assert.equal(typeof D[n], "function", `${n} existe`);
  return D[n] as (a: A) => string;
};

test("texto 1: propor o acordo — o campo, a ajuda, o botão, a confirmação e o feito", () => {
  assert.equal(D.CAMPO_DA_PROPOSTA, "Valor total a devolver ao morador");
  assert.equal(fn<{ piso: number; caucao: number; devolvido: number }>("textoAjudaDaProposta")({ piso: 700, caucao: 1000, devolvido: 0 }), `Entre ${brl(700)}, a parte que ninguém discute, e ${brl(1000)}, a caução inteira. Já devolvido: ${brl(0)}.`);
  assert.equal(D.BOTAO_ENVIAR_PROPOSTA, "Enviar a proposta");
  assert.equal(fn<{ valor: number }>("textoConfirmarProposta")({ valor: 850 }), `Enviar a proposta de devolução total de ${brl(850)}? Você não poderá retirá-la: ela vale até a outra parte aceitar ou recusar.`);
  const feito = fn<{ para: "dono" | "morador" }>("textoPropostaEnviada");
  assert.equal(feito({ para: "dono" }), "Proposta enviada. O proprietário foi avisado.");
  assert.equal(feito({ para: "morador" }), "Proposta enviada. O morador foi avisado.");
});

test("texto 2: a proposta aberta, por quem lê, e os dois botões de quem recebe", () => {
  const propria = fn<{ valor: number; data: string; espera: "dono" | "morador" }>("textoPropostaPropria");
  assert.equal(propria({ valor: 850, data: "2026-12-01T15:00:00.000Z", espera: "morador" }), `A sua proposta: devolução total de ${brl(850)}, enviada em 01/12/2026. Aguardando a resposta do morador.`);
  assert.equal(propria({ valor: 850, data: "2026-12-01T15:00:00.000Z", espera: "dono" }), `A sua proposta: devolução total de ${brl(850)}, enviada em 01/12/2026. Aguardando a resposta do proprietário.`);
  const recebida = fn<{ de: "dono" | "morador"; valor: number; data: string }>("textoPropostaRecebida");
  assert.equal(recebida({ de: "dono", valor: 850, data: "2026-12-01T15:00:00.000Z" }), `O proprietário propôs um acordo: devolução total de ${brl(850)}, enviada em 01/12/2026.`);
  assert.equal(recebida({ de: "morador", valor: 850, data: "2026-12-02T02:30:00.000Z" }), `O morador propôs um acordo: devolução total de ${brl(850)}, enviada em 01/12/2026.`, "o dia de Brasília");
  assert.deepEqual(D.BOTOES_DA_PROPOSTA, ["Aceitar o acordo", "Recusar e propor outro valor"]);
});

test("texto 3: aceitar e recusar — as confirmações e os feitos", () => {
  assert.equal(fn<{ valor: number }>("textoConfirmarAceite")({ valor: 850 }), `Aceitar o acordo de devolução total de ${brl(850)}? A disputa se encerra, e isso não se desfaz.`);
  assert.equal(D.TEXTO_ACORDO_ACEITO, "Acordo aceito. A disputa está encerrada.");
  assert.equal(fn<{ valor: number }>("textoConfirmarRecusa")({ valor: 850 }), `Recusar a proposta de ${brl(850)}? A disputa continua aberta, e a sua contraproposta vai a seguir.`);
  assert.equal(D.TEXTO_PROPOSTA_RECUSADA, "Proposta recusada. A sua contraproposta foi enviada.");
});

test("texto 4: registrar o resultado — a pergunta, os campos, o botão, a confirmação e o feito", () => {
  assert.equal(D.PERGUNTA_DO_RESULTADO, "De onde vem o resultado?");
  assert.deepEqual(D.ROTULOS_DO_RESULTADO, { vistoriador: "Vistoriador parceiro", juizado: "Juizado Especial" });
  assert.equal(D.CAMPO_DO_VALOR_DO_RESULTADO, "Valor total a devolver ao morador, pelo resultado");
  assert.equal(D.CAMPO_DO_DOCUMENTO_DO_RESULTADO, "Documento do resultado (laudo ou decisão, em PDF ou imagem)");
  assert.equal(D.BOTAO_REGISTRAR_RESULTADO, "Registrar o resultado");
  const conf = fn<{ saida: "vistoriador" | "juizado"; valor: number }>("textoConfirmarResultado");
  assert.equal(conf({ saida: "vistoriador", valor: 800 }), `Registrar o resultado do vistoriador parceiro: devolução total de ${brl(800)}? A disputa se encerra, a outra parte é avisada e vê o documento, e isso não se desfaz.`);
  assert.equal(conf({ saida: "juizado", valor: 800 }), `Registrar o resultado do Juizado Especial: devolução total de ${brl(800)}? A disputa se encerra, a outra parte é avisada e vê o documento, e isso não se desfaz.`);
  assert.equal(D.TEXTO_RESULTADO_REGISTRADO, "Resultado registrado. A disputa está encerrada.");
});

test("texto 5: as recusas, e o texto 13 do lote 27 para o arquivo que não subiu", () => {
  assert.equal(fn<{ piso: number }>("msgAbaixoDoPiso")({ piso: 700 }), `O valor não pode ficar abaixo de ${brl(700)}, a parte que ninguém discute.`);
  assert.equal(fn<{ caucao: number }>("msgAcimaDaCaucao")({ caucao: 1000 }), `O valor não pode passar da caução de ${brl(1000)}.`);
  assert.equal(D.MSG_JA_HA_PROPOSTA, "Já há uma proposta aberta. Aguarde a resposta, ou responda à que você recebeu.");
  assert.equal(D.MSG_PROPRIA, "Quem fez a proposta não pode aceitá-la.");
  assert.equal(D.MSG_JA_RESPONDIDA, "Esta proposta já foi respondida.");
  assert.equal(D.MSG_DISPUTA_ENCERRADA, "Esta disputa já foi encerrada.");
  assert.equal(D.MSG_RESULTADO_SEM_DOCUMENTO, "Anexe o documento do resultado (laudo ou decisão).");
  assert.equal(D.MSG_SO_AS_PARTES, "Só o proprietário e o morador deste contrato agem nesta disputa.");
  assert.equal(D.MSG_DESCONTOS_NAO_MUDAM, "Depois do acordo ou do resultado, os descontos não mudam mais: vale o valor registrado.");
  assert.equal(D.MSG_NAO_REGISTROU, "Não foi possível registrar agora. Tente de novo.");
  assert.equal(D.MSG_ARQUIVO_NAO_SUBIU, "Não foi possível enviar o arquivo. Confira o tamanho e tente de novo.");
});

test("lote 35: a proposta sem efeito (o aviso e a recusa no aceite) e os dois textos da dúvida 9, letra a letra", () => {
  assert.equal((D.ASSUNTOS_DA_DISPUTA as unknown as Record<string, string>).caucao_proposta_sem_efeito, "Proposta de acordo sem efeito");
  assert.equal(fn<{ valor: number; piso: number }>("textoAvisoPropostaSemEfeito")({ valor: 700, piso: 850 }), `A proposta de acordo de ${brl(700)} ficou sem efeito: um desconto foi retirado, e a parte que ninguém discute passou a ${brl(850)}. Se quiser, faça uma nova proposta.`);
  // E1261 PR 4 (lote 36, 3; asserção declarada): a recusa no aceite fora dos limites passa ao texto genérico do lote 36.
  assert.equal(D.MSG_PROPOSTA_SEM_EFEITO, "Esta proposta ficou sem efeito: a conta da caução mudou depois dela.");
  assert.equal(fn<{ valor: number; piso: number; caucao: number }>("textoAvisoPropostaSemEfeitoNoAceite")({ valor: 450, piso: 500, caucao: 1000 }), `A proposta de acordo de ${brl(450)} ficou sem efeito: a conta da caução mudou depois dela, e o valor saiu dos limites (${brl(500)} a ${brl(1000)}). Se quiser, faça uma nova proposta.`);
  assert.equal(D.MSG_SEM_EFEITO_NAO_SE_ACEITA, "Esta proposta ficou sem efeito e já não pode ser aceita.");
  assert.equal(D.MSG_DOCUMENTO_DO_RESULTADO_INVALIDO, "Envie o documento do resultado em PDF (até 15 MB) ou numa imagem JPG, PNG ou WebP (até 8 MB).");
  assert.equal(D.MSG_DISPUTA_INDISPONIVEL, "A disputa da caução não está disponível agora.");
});

test("F19: o valor vai da parte indiscutível à caução inteira, nos dois limites incluídos; fora, a recusa de cada limite", () => {
  const lim = D.recusaDoValor as (p: { valor: number; piso: number; caucao: number }) => string | null;
  assert.equal(typeof lim, "function", "recusaDoValor existe");
  assert.equal(lim({ valor: 700, piso: 700, caucao: 1000 }), null, "no piso");
  assert.equal(lim({ valor: 1000, piso: 700, caucao: 1000 }), null, "na caução");
  assert.equal(lim({ valor: 850.5, piso: 700, caucao: 1000 }), null);
  assert.equal(lim({ valor: 700.07, piso: 700, caucao: 1000 }), null, "os centavos que a vírgula flutuante não representa exatos (700.07 × 100)");
  assert.equal(lim({ valor: 699.99, piso: 700, caucao: 1000 }), (D.msgAbaixoDoPiso as (p: { piso: number }) => string)({ piso: 700 }));
  assert.equal(lim({ valor: 1000.01, piso: 700, caucao: 1000 }), (D.msgAcimaDaCaucao as (p: { caucao: number }) => string)({ caucao: 1000 }));
  assert.equal(lim({ valor: 0, piso: 0, caucao: 1000 }), null, "o desconto que cobre toda a caução: o piso é zero");
  for (const v of [Number.NaN, Number.POSITIVE_INFINITY, -1]) assert.notEqual(lim({ valor: v, piso: 0, caucao: 1000 }), null, `o valor ${v} é recusado`);
  assert.notEqual(lim({ valor: 700.001, piso: 700, caucao: 1000 }), null, "mais de dois decimais é recusado");
});

test("os avisos 9 a 12 (secção 10.4, com o ajuste do lote 28) e os assuntos com Caução maiúscula", () => {
  assert.deepEqual(D.ASSUNTOS_DA_DISPUTA, {
    caucao_proposta_acordo: "Proposta de acordo na Caução",
    caucao_acordo_registrado: "Acordo registrado",
    caucao_proposta_recusada: "Proposta de acordo recusada",
    caucao_resultado_registrado: "Resultado da disputa registrado",
    caucao_proposta_sem_efeito: "Proposta de acordo sem efeito",
  });
  const proposta = fn<{ de: "dono" | "morador"; valor: number }>("textoAvisoProposta");
  assert.equal(proposta({ de: "dono", valor: 850 }), `Proprietário propôs um acordo: devolução total de ${brl(850)}. Aceite ou recuse no contrato.`);
  assert.equal(proposta({ de: "morador", valor: 850 }), `Morador propôs um acordo: devolução total de ${brl(850)}. Aceite ou recuse no contrato.`);
  assert.equal(fn<{ valor: number; devolverAte: string }>("textoAvisoAcordo")({ valor: 850, devolverAte: "2027-01-10" }), `O acordo foi registrado: a devolução total é de ${brl(850)}, até 10/01/2027. A disputa está encerrada.`);
  assert.equal(fn<{ valor: number }>("textoAvisoRecusada")({ valor: 850 }), `A proposta de acordo de ${brl(850)} foi recusada. A disputa continua aberta.`);
  const resultado = fn<{ de: "dono" | "morador"; saida: "vistoriador" | "juizado"; valor: number }>("textoAvisoResultado");
  assert.equal(resultado({ de: "morador", saida: "juizado", valor: 800 }), `Morador registrou o resultado do Juizado Especial: devolução total de ${brl(800)}. O documento está no contrato. A disputa está encerrada.`);
  assert.equal(resultado({ de: "dono", saida: "vistoriador", valor: 800 }), `Proprietário registrou o resultado do vistoriador parceiro: devolução total de ${brl(800)}. O documento está no contrato. A disputa está encerrada.`);
});
