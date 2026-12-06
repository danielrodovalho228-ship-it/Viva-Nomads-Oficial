import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { COLUNAS_NOVAS, provarA0372, type ProvaDa0372 } from "../fixtures/prova-0372";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1813 — 0372 @E1261 (ESPEC-E1261 v11, secções 4.1 e 8; PRONTIDAO-E1261-PR1-v4, secção 3; regra da casa: a trava que
  afirma comportamento é EXECUTADA num banco descartável). A própria 0372, o aplicar e o rollback de produção, TAL COMO
  ESTÃO, corridos num banco descartável (tests/e2e/fixtures/prova-0372.ts), sobre as quatro tabelas na forma de ANTES, nos
  três tempos: aplica (as seis colunas vazias, a regra dos caminhos e as ligações à conferência a morder, as políticas
  intactas), reaplica sem efeito, e o rollback — com dados nas colunas novas, falha sem mudar nada; limpo, repõe tudo.
  E a função transacional do parecer (lote 29, ponto 1), corrida de verdade, com duas ligações para a corrida.
  A trava que lê o texto (tests/migracoes/caucao-parecer-0372.test.ts) fica como complemento. Laboratório.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MIGRACAO = readFileSync("supabase/migrations/0372_caucao_parecer_e1261.sql", "utf8");
const APLICAR = readFileSync("supabase/producao/aplicar-0372.sql", "utf8");
const ROLLBACK = readFileSync("supabase/producao/rollback/0372_rollback.sql", "utf8");

const HORA = "timestamp with time zone";
const TIPOS = {
  "conferencias.aviso_foto_em": HORA,
  "caucao_desconto_itens.item_saida_id": "uuid",
  "caucao_desconto_itens.item_entrada_id": "uuid",
  "caucao_prazos.aviso_saida_em": HORA,
  "caucao_prazos.lembrete_parecer_em": HORA,
  "caucao_prazos.aviso_parecer_em": HORA,
};

test.describe("T1813 — 0372 executada: o parecer do dono e os itens do desconto @E1261", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0372, o aplicar e o rollback corridos de verdade, nos três tempos", async () => {
    const p: ProvaDa0372 = await provarA0372(DB, MIGRACAO, APLICAR, ROLLBACK);
    // 1. aplica
    expect.soft(p.aplica.erroMigracao, "a 0372 aplica-se sem erro").toBeNull();
    expect.soft(p.aplica.erro, "o aplicar corre sem erro").toBeNull();
    expect.soft(p.aplica.iguais, "as linhas que existiam ficam iguais").toBe(true);
    expect.soft(p.aplica.vazias, "as colunas novas nascem vazias").toBe(true);
    expect.soft(p.aplica.tipos, "as seis colunas, com o tipo certo").toEqual(TIPOS);
    expect.soft(p.aplica.politicasIguais, "as políticas ficam como estavam").toBe(true);
    expect.soft(p.aplica.rls, "a RLS continua ligada").toBe(true);
    // 2. reaplica
    expect.soft(p.reaplica.erroMigracao, "a 0372 reaplica-se sem erro").toBeNull();
    expect.soft(p.reaplica.erro, "o aplicar reaplica-se sem erro").toBeNull();
    expect.soft(p.reaplica.mesmoRetrato, "reaplicar não muda colunas, regras nem políticas").toBe(true);
    expect.soft(p.reaplica.registos, "o registo fica uma vez").toBe(1);
    expect.soft(p.reaplica.nome).toBe("0372_caucao_parecer_e1261");
    // as regras
    for (const [caso, erro] of Object.entries(p.regras.aceites)) expect.soft(erro, `aceite: ${caso}`).toBeNull();
    for (const [caso, erro] of Object.entries(p.regras.recusadas)) expect.soft(erro, `recusada: ${caso}`).not.toBeNull();
    // 3. rollback
    expect.soft(p.rollbackComDados.erro, "com dados nas colunas novas, o rollback falha").toContain("0372");
    expect.soft(p.rollbackComDados.colunas, "e as seis colunas ficam").toBe(COLUNAS_NOVAS.length);
    expect.soft(p.rollbackComDados.registo, "e o registo fica").toBe(1);
    expect.soft(p.rollbackComDados.dadoFica, "e nada muda (o dado, as colunas, as regras, as políticas)").toBe(true);
    // G5 (ORDEM-DUET 1396): só uma hora dos prazos gravada basta para o rollback falhar sem mudar nada.
    expect.soft(p.rollbackSoUmaHora.erro, "com uma hora só, o rollback falha").toContain("0372");
    expect.soft(p.rollbackSoUmaHora.colunas, "e as seis colunas ficam").toBe(COLUNAS_NOVAS.length);
    expect.soft(p.rollbackSoUmaHora.registo, "e o registo fica").toBe(1);
    expect.soft(p.rollbackSoUmaHora.dadoFica, "e nada muda").toBe(true);
    expect.soft(p.rollback.erro, "o rollback limpo corre").toBeNull();
    expect.soft(p.rollback.colunasIguais, "repõe as colunas").toBe(true);
    expect.soft(p.rollback.regrasIguais, "repõe as regras").toBe(true);
    expect.soft(p.rollback.politicasIguais, "repõe as políticas").toBe(true);
    expect.soft(p.rollback.registo, "tira o registo").toBe(0);
    expect.soft(p.aplicaDeNovo.erro, "aplica de novo depois do rollback").toBeNull();
    expect.soft(p.aplicaDeNovo.colunas).toBe(COLUNAS_NOVAS.length);
    expect.soft(p.rollback.funcaoSai, "o rollback tira a função do parecer").toBe(true);
  });

  test("lote 29, ponto 1: o parecer grava-se de uma vez, pela função transacional da 0372", async () => {
    const { funcao: f } = await provarA0372(DB, MIGRACAO, APLICAR, ROLLBACK);
    expect(f.erro, "a prova da função corre até ao fim").toBeUndefined();
    expect.soft(f.acesso, "security definer, search_path fixo, só o serviço a executa").toEqual({ securityDefiner: true, searchPath: true, anon: false, authenticated: false, servico: true });
    expect.soft(f.semDesconto, "sem desconto: a hora e a liberação integral").toEqual({ resposta: { ok: true, itens: 0 }, parecer: true, motivo: "parecer_sem_desconto" });
    expect.soft(f.jaDado, "o segundo parecer: \"já dado\", e nenhum item").toEqual({ resposta: { ok: false, motivo: "ja_dado" }, itens: 0 });
    expect.soft(f.comDescontos, "com descontos: a hora e os dois itens, sem liberação").toEqual({ resposta: { ok: true, itens: 2 }, parecer: true, itens: 2, liberacao: false });
    expect.soft(f.falhaNosItens.erro, "a inserção dos itens falha").not.toBeNull();
    expect.soft({ parecer: f.falhaNosItens.parecer, itens: f.falhaNosItens.itens }, "e a linha fica sem parecer e sem item").toEqual({ parecer: false, itens: 0 });
    // F4 (ORDEM-DUET 1406): a guarda da coerência é da função, não só da ação.
    expect.soft(f.incoerentes, "com desconto sem itens, e sem desconto com um item: 22023 na função, e nada gravado").toEqual({
      comDescontoSemItens: { codigo: "22023", parecer: false, itens: 0 },
      semDescontoComItem: { codigo: "22023", parecer: false, itens: 0 },
    });
    expect.soft(f.simultaneos, "dois pareceres ao mesmo tempo: o segundo espera pela linha e responde \"já dado\" — um só (o primeiro, com o seu item)").toEqual({ esperou: true, oks: 1, jaDados: 1, erros: [], itens: 1, parecer: true });
  });
});
