import { test, expect } from "@playwright/test";
import { provarCnpjNasAvaliacoes, TEXTOS, type Resultados } from "../fixtures/prova-cnpj-avaliacoes";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1825 — E1276 fechado "sem efeito" (lote 53, ORDEM-DUET 1506). A 0354 tirou o CNPJ da contem_documento, mas as três
  superfícies das avaliações chamam primeiro a contem_contato no modo rigoroso, que apanha qualquer sequência de 8 ou mais
  dígitos: o CNPJ continua apanhado, com o mesmo estado, o mesmo motivo e a mesma mensagem do CPF. Não há migração: esta
  trava transforma uma cobertura acidental numa cobertura vigiada. EXECUTADA num banco descartável, com as funções na
  ÚLTIMA definição das migrações do repositório (uma reescrita futura da contem_contato, da contem_documento ou de um dos
  gatilhos é apanhada aqui). O lado da tela do chat está em src/lib/messages/e1276-cnpj-chat-tela.test.ts. Laboratório.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MODERACAO = "em_moderacao · dado pessoal (telefone, e-mail, rede social ou documento)";
const RECUSA_RESPOSTA = "erro 23514 · Tire telefone, e-mail, rede social ou documento da resposta.";
const RECUSA_CHAT = "erro 23514 · Para dados de documento, use o campo Ocupantes da estadia";

test.describe("T1825 — o CNPJ nas avaliações e no chat, executado @E1276", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 180_000 });

  let r: Resultados;
  test.beforeAll(async () => {
    r = await provarCnpjNasAvaliacoes(DB);
    console.log("[t1825]", JSON.stringify(r));
  });

  // Apanhado pela regra de contato (8 ou mais dígitos) da contem_contato, no modo rigoroso. Mudar isto é decisão, não efeito colateral.
  test("(a) o CNPJ com 14 dígitos seguidos: moderação nas duas avaliações, recusa na resposta — como o CPF", () => {
    expect.soft(r.avaliacao.cnpjDigitos, "avaliacoes").toBe(MODERACAO);
    expect.soft(r.parceiro.cnpjDigitos, "parceiro_avaliacoes").toBe(MODERACAO);
    expect.soft(r.resposta.cnpjDigitos, "avaliacao_respostas").toBe(RECUSA_RESPOSTA);
    expect([r.avaliacao.cnpjDigitos, r.parceiro.cnpjDigitos, r.resposta.cnpjDigitos], "o mesmo estado, motivo e mensagem do CPF").toEqual([r.avaliacao.cpf, r.parceiro.cpf, r.resposta.cpf]);
  });

  // Apanhado pela regra de contato (8 ou mais dígitos) da contem_contato, no modo rigoroso. Mudar isto é decisão, não efeito colateral.
  test("(b) o CNPJ pontuado (12.345.678/0001-95): moderação nas duas avaliações, recusa na resposta — como o CPF", () => {
    expect.soft(r.avaliacao.cnpjPontuado, "avaliacoes").toBe(MODERACAO);
    expect.soft(r.parceiro.cnpjPontuado, "parceiro_avaliacoes").toBe(MODERACAO);
    expect.soft(r.resposta.cnpjPontuado, "avaliacao_respostas").toBe(RECUSA_RESPOSTA);
    expect([r.avaliacao.cnpjPontuado, r.parceiro.cnpjPontuado, r.resposta.cnpjPontuado], "o mesmo estado, motivo e mensagem do CPF").toEqual([r.avaliacao.cpf, r.parceiro.cpf, r.resposta.cpf]);
  });

  test("(c) o CPF, como controle: moderação nas duas avaliações, recusa na resposta e no chat", () => {
    expect.soft(r.avaliacao.cpf).toBe(MODERACAO);
    expect.soft(r.parceiro.cpf).toBe(MODERACAO);
    expect.soft(r.resposta.cpf).toBe(RECUSA_RESPOSTA);
    expect(r.chat.cpf).toBe(RECUSA_CHAT);
  });

  test("(d) controle negativo: um texto limpo com números curtos ('apto 302, nota 10') passa em todas as superfícies", () => {
    expect.soft(r.avaliacao.limpo, "avaliacoes: fica enviada, sem moderação").toBe("enviada");
    expect.soft(r.parceiro.limpo, "parceiro_avaliacoes").toBe("enviada");
    expect.soft(r.resposta.limpo, "avaliacao_respostas").toBe("gravada");
    expect(r.chat.limpo, "chat").toBe("gravada");
  });

  // O CNPJ pontuado é apanhado pela regra do RG; os 14 dígitos seguidos passam (E1059). Mudar isto é decisão, não efeito colateral.
  test("(e) o chat recusa o CNPJ pontuado no banco (a tela: e1276-cnpj-chat-tela.test.ts)", () => {
    expect(r.chat.cnpjPontuado).toBe(RECUSA_CHAT);
  });

  // O CNPJ pontuado é apanhado pela regra do RG; os 14 dígitos seguidos passam (E1059). Mudar isto é decisão, não efeito colateral.
  test("(f) o chat deixa passar os 14 dígitos seguidos no banco, de acordo com o E1059 — e grava o corpo tal como hoje", () => {
    expect(r.chat.cnpjDigitos).toBe("gravada");
    // O gatilho do chat passa o corpo pela mask_contact. Hoje ela não mexe nos 14 dígitos seguidos: o corpo gravado é o
    // texto enviado, letra a letra. Mascarar (ou recusar) os 14 dígitos no chat é decisão, não efeito colateral.
    expect(r.chatCorpo.cnpjDigitos, "o corpo gravado, como sai hoje").toBe(TEXTOS.cnpjDigitos);
    expect(r.chatCorpo.limpo, "o texto limpo também sai igual").toBe(TEXTOS.limpo);
  });

  // A mask_contact na cadeia do gatilho do chat (ORDEM-DUET 1509): o telefone não é recusado, é gravado mascarado. Tirar a
  // máscara do gatilho, ou mudá-la, é decisão, não efeito colateral.
  test("(g) o chat grava o telefone mascarado pela mask_contact, como hoje", () => {
    expect(r.chat.telefone, "não é recusado").toBe("gravada");
    expect(r.chatCorpo.telefone, "o corpo gravado, como sai hoje").toBe("me chama no 🔒 [contato protegido] depois");
  });
});
