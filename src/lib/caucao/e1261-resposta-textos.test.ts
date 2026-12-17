/*
  E1261 PR 2 — os textos da resposta do morador e do item retirado, letra a letra (ESPEC-E1261 v18: 10.1, 10.3, 10.4 avisos 6
  a 8, 10.8 e 10.9; a frase do plural, leitura 26, confirmada no lote 27). As recusas sem texto do coordenador ficam marcadas
  como PROPOSTA DE TEXTO no código.
  Roda: node --test src/lib/caucao/e1261-resposta-textos.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";

const R = (await import("./resposta.ts").catch(() => ({}))) as Record<string, unknown>;
const f = <A>(n: string) => {
  assert.ok(n in R, `${n} existe`);
  return R[n] as (a: A) => string;
};
const c = (n: string) => {
  assert.ok(n in R, `${n} existe`);
  return R[n];
};

test("a tela da resposta (10.1 e 10.3)", () => {
  assert.equal(c("LINHA_DA_FRONTEIRA"), 'Se o dinheiro não chegou, use "Não recebi este valor": a equipe confere pelo comprovante. Se você discorda de um desconto, use "Contesto este desconto": a Viva não decide o desconto, mas registra a sua resposta no dossiê.');
  assert.deepEqual(c("BOTOES_DA_RESPOSTA"), ["Aceito este desconto", "Contesto este desconto"]);
  assert.equal(c("ROTULO_DO_MOTIVO"), "Por que você contesta este desconto? Isso vai para o proprietário e fica no dossiê.");
  assert.equal(c("MSG_MOTIVO_DA_CONTESTACAO"), "Escreva o motivo da contestação (pelo menos 5 letras): ele vai para o proprietário e fica no dossiê.");
  assert.equal(f<{ aceitos: number; contestados: number }>("textoBotaoEnviarRespostas")({ aceitos: 2, contestados: 1 }), "Enviar as respostas (2 aceitos, 1 contestado)"); // ASSERÇÃO ALTERADA (auditoria pública 03, 16/12/2026): sem marcador "(s)", plural a sério.
  assert.equal(c("TEXTO_RESPOSTAS_ENVIADAS"), "Respostas enviadas. O proprietário foi avisado.");
});

test("os textos do lote 25 (10.8): a recusa fora do prazo, o item retirado e a lista mudada", () => {
  assert.equal(f<{ contestarAte: Date }>("msgRespostaForaDoPrazo")({ contestarAte: new Date("2026-11-14T15:00:00.000Z") }), "O prazo para responder aos descontos terminou no dia 14/11 12:00. Os itens sem resposta passaram a valer como aceitos.");
  assert.equal(c("ROTULO_RETIRAR"), "Retirar este desconto");
  assert.equal(f<{ valor: number; tipo: string; comodo: string }>("textoConfirmarRetirada")({ valor: 300, tipo: "Dano", comodo: "Sala" }), "Retirar o desconto de R$ 300,00 (Dano, Sala)? Ele sai da conta da caução, e isso não se desfaz.");
  assert.deepEqual(c("BOTOES_DA_RETIRADA"), ["Retirar", "Manter"]);
  assert.equal(c("TEXTO_DESCONTO_RETIRADO"), "Desconto retirado. O morador foi avisado.");
  assert.equal(f<{ data: string }>("linhaRetiradoEm")({ data: "2026-11-12T15:00:00.000Z" }), "Retirado pelo proprietário em 12/11/2026");
  assert.equal(f<{ caucao: number }>("textoConfirmarUltimaRetirada")({ caucao: 3200 }), "Este é o último desconto. Ao retirá-lo, a caução de R$ 3.200,00 fica liberada por inteiro, e isso não se desfaz.");
  assert.equal(c("MOTIVO_DESCONTOS_RETIRADOS"), "O proprietário retirou todos os descontos.");
  assert.equal(c("MSG_LISTA_MUDADA"), "O proprietário retirou um desconto enquanto você respondia. Nada foi enviado ainda: a lista foi atualizada, e as suas respostas aos outros itens continuam marcadas. Confira e envie de novo.");
});

test("os textos do lote 26 (10.9): um retirado, alguns (a frase do plural), e todos", () => {
  const um = f<{ retirados: { valor: number; tipo: string; comodo: string }[] }>("textoRespostasComRetirados")({ retirados: [{ valor: 300, tipo: "Dano", comodo: "Sala" }] });
  assert.equal(um, "Respostas enviadas. Enquanto você respondia, o proprietário retirou o desconto de R$ 300,00 (Dano, Sala): a sua resposta a ele não conta, porque ele saiu da caução. As respostas aos outros itens foram gravadas, e o proprietário foi avisado.");
  const dois = f<{ retirados: { valor: number; tipo: string; comodo: string }[] }>("textoRespostasComRetirados")({ retirados: [{ valor: 300, tipo: "Dano", comodo: "Sala" }, { valor: 150.5, tipo: "Item faltando", comodo: "Cozinha" }] });
  assert.equal(dois, "Respostas enviadas. Enquanto você respondia, o proprietário retirou 2 descontos, somando R$ 450,50: as suas respostas a eles não contam, porque eles saíram da caução. As respostas aos outros itens foram gravadas, e o proprietário foi avisado.");
  assert.equal(f<{ caucao: number }>("textoTodosRetiradosNaResposta")({ caucao: 3200 }), "Enquanto você respondia, o proprietário retirou todos os descontos: a caução de R$ 3.200,00 está liberada por inteiro. Não há mais nada a responder.");
});

test("os avisos 6, 7, 8, 15 e 16 (10.4 e 10.8): os assuntos e os textos", () => {
  assert.deepEqual(c("ASSUNTOS_DA_RESPOSTA"), {
    lembreteResposta: "Falta menos de 24 horas para responder aos descontos",
    respostasDoMorador: "O morador respondeu aos descontos",
    descontosValendo: "Descontos valendo",
    descontoRetirado: "Um desconto foi retirado",
  });
  assert.equal(f<{ contestarAte: Date }>("textoLembreteResposta")({ contestarAte: new Date("2026-11-14T15:00:00.000Z") }), "Faltam menos de 24 horas para você responder aos descontos da caução. Depois de 14/11 12:00, os itens sem resposta valem como aceitos.");
  const sete = f<{ aceitos: number; contestados: number; contestado: number; indiscutivel: number }>("textoRespostasDoMorador");
  assert.equal(sete({ aceitos: 2, contestados: 0, contestado: 0, indiscutivel: 500 }), "O morador aceitou 2 e contestou 0 descontos."); // ASSERÇÃO ALTERADA (auditoria pública 03, 16/12/2026): sem marcador "(s)", plural a sério.
  assert.equal(sete({ aceitos: 1, contestados: 1, contestado: 200, indiscutivel: 500 }), "O morador aceitou 1 e contestou 1 desconto. Os contestados somam R$ 200,00; a parte que ninguém discute, R$ 500,00, está liberada.");
  assert.equal(sete({ aceitos: 0, contestados: 1, contestado: 3200, indiscutivel: 0 }), "O morador aceitou 0 e contestou 1 desconto.", "a parte indiscutível só quando passa de zero (PRONTIDAO-E1261-PR2-v6, 3.8)");
  assert.equal(f<{ devolver: number; devolverAte: string }>("textoDescontosValendo")({ devolver: 2900, devolverAte: "2026-12-06" }), "O prazo de resposta terminou: os descontos valem. A devolução é de R$ 2.900,00, até 06/12/2026.");
  assert.equal(f<{ valor: number; tipo: string; comodo: string; pleiteado: number }>("textoDescontoRetirado")({ valor: 300, tipo: "Dano", comodo: "Sala", pleiteado: 150 }), "O proprietário retirou o desconto de R$ 300,00 (Dano, Sala). Os descontos que restam somam R$ 150,00.");
  assert.equal(f<{ caucao: number; devolverAte: string }>("textoLiberacaoRetirados")({ caucao: 3200, devolverAte: "2026-12-06" }), "O proprietário retirou todos os descontos: a caução de R$ 3.200,00 está liberada por inteiro e deve ser devolvida até 06/12/2026.");
});

test("as recusas sem texto do coordenador ficam marcadas como PROPOSTA DE TEXTO", async () => {
  const { readFileSync } = await import("node:fs");
  const s = readFileSync(new URL("./resposta.ts", import.meta.url), "utf8");
  for (const n of ["MSG_JA_RESPONDIDO", "MSG_RESPOSTA_INDISPONIVEL", "MSG_SO_O_MORADOR", "MSG_RESPOSTAS_NAO_GRAVARAM", "MSG_RETIRADA_INDISPONIVEL", "MSG_SO_O_DONO_RETIRA", "MSG_JA_RETIRADO", "MSG_RETIRADA_NAO_GRAVOU"]) {
    const i = s.indexOf(`export const ${n}`);
    assert.ok(i > 0, n);
    assert.match(s.slice(Math.max(0, i - 160), i), /PROPOSTA DE TEXTO/, `${n}: marcada`);
  }
});

test("lote 34 (dúvida 3): a resposta já dada, com a frase de quem lê — o morador e o proprietário", () => {
  const t = f<{ papel: "dono" | "morador"; status: string; motivo?: string | null }>("textoRespostaDada");
  assert.equal(t({ papel: "morador", status: "aceito" }), "Você aceitou este desconto.");
  assert.equal(t({ papel: "morador", status: "contestado", motivo: "A parede já estava riscada." }), "Você contestou este desconto: A parede já estava riscada.");
  assert.equal(t({ papel: "dono", status: "aceito" }), "O morador aceitou este desconto.");
  assert.equal(t({ papel: "dono", status: "contestado", motivo: "A parede já estava riscada." }), "O morador contestou este desconto: A parede já estava riscada.");
  assert.equal(t({ papel: "dono", status: "proposto" }), "", "sem resposta, nada");
});
