import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0386 } from "../fixtures/prova-0386";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1842 — 0386 @E1352 (E1349-b, ORDEM-DUET-2011: o motivo opcional de quem apaga a conta). A 0385 e depois a 0386, o
  aplicar e o rollback de produção, TAL COMO ESTÃO, corridos num banco descartável (tests/e2e/fixtures/prova-0386.ts):
   • a tabela só tem mes, motivo e n (sem id, sem pessoa, sem hora) e fica fechada a todos menos ao service_role;
   • sem motivo: apaga e não conta; com motivo: +1 no mês de Brasília; o mesmo motivo de outra pessoa: +1 de novo;
   • a repetição (conta já apagada) não conta duas vezes; o motivo inválido não trava (apaga, não conta);
   • as recusas (equipe, contrato ativo) e a falha no meio da transação não contam;
   • contas_apagadas nunca recebe o motivo;
   • reaplicar, o aplicar duas vezes (registo único) e o rollback (repõe a assinatura antiga da 0385, que apaga).
  Laboratório; não é prova ao vivo.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const M0385 = readFileSync("supabase/migrations/0385_apagar_conta_e1349.sql", "utf8");
const MIGRACAO = readFileSync("supabase/migrations/0386_motivo_apagar_conta_e1352.sql", "utf8");
const APLICAR = readFileSync("supabase/producao/aplicar-0386.sql", "utf8");
const ROLLBACK = readFileSync("supabase/producao/rollback/0386_rollback.sql", "utf8");

test.describe("T1842 — 0386 executada: o motivo de apagar a conta @E1352", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0386, o aplicar e o rollback corridos de verdade", async () => {
    const p = await provarA0386(DB, M0385, MIGRACAO, APLICAR, ROLLBACK);
    expect.soft(p.erro0385, "a 0385 aplica-se").toBeNull();
    expect.soft(p.erro0386, "a 0386 aplica-se sem erro").toBeNull();

    expect.soft(p.colunas, "só mes, motivo e n: sem id, sem pessoa, sem hora").toEqual([
      { nome: "mes", tipo: "date" },
      { nome: "motivo", tipo: "text" },
      { nome: "n", tipo: "integer" },
    ]);
    expect.soft(p.chave, "a chave é (mes, motivo)").toEqual(["mes", "motivo"]);
    for (const t of p.portas.tabela) {
      const esperado = t.papel === "service_role";
      expect.soft([t.select, t.insert, t.update], `${t.papel} na tabela`).toEqual([esperado, esperado, esperado]);
    }
    expect.soft(p.portas.anonApagar, "anon não corre apagar_conta").toBe(false);
    expect.soft(p.portas.authApagar, "authenticated não corre apagar_conta").toBe(false);
    expect.soft(p.portas.servicoApagar, "o servidor corre apagar_conta").toBe(true);
    expect.soft(p.portas.assinaturaAntiga, "a assinatura antiga sai (uma só porta)").toBeNull();

    expect.soft(p.semMotivo, "sem motivo: apaga e não conta").toEqual({ erro: null, apagada: true, linhas: 0 });
    expect.soft(p.comMotivo.erro).toBeNull();
    expect.soft(p.comMotivo.apagada, "com motivo: apaga").toBe(true);
    expect.soft(p.comMotivo.linhas, "com motivo: +1 no mês de Brasília").toEqual([{ mes: p.comMotivo.mesDeBrasilia, motivo: "taxa_ou_preco", n: 1 }]);
    expect.soft(p.mesmoMotivo, "o mesmo motivo de outra pessoa soma").toEqual({ erro: null, n: 2 });
    expect.soft(p.repeticao, "a repetição não conta duas vezes (nem com outro motivo)").toEqual({ erro: null, n: 2, outro: 0, jaApagada: true });
    expect.soft(p.invalido, "motivo inválido: apaga e não conta").toEqual({ erro: null, apagada: true, total: 0, linhas: 0 });
    expect.soft(p.recusas.equipe ?? "", "a conta da equipe é recusada").toContain("CONTA_DA_EQUIPE");
    expect.soft(p.recusas.ativo ?? "", "o contrato ativo impede").toContain("PENDENCIAS");
    expect.soft(p.recusas.total, "as recusas não contam").toBe(0);
    expect.soft(p.falhaNoMeio.erro ?? "", "a falha no meio chega").toContain("falha no meio");
    expect.soft(p.falhaNoMeio.nomeIntacto, "a conta fica intacta").toBe("Kátia");
    expect.soft(p.falhaNoMeio.total, "e o contador também (a mesma transação)").toBe(0);
    expect.soft(p.auditoriaSemMotivo, "contas_apagadas nunca recebe o motivo").toEqual({
      colunas: ["apagada_em", "arquivos_pendentes", "contagens", "usuario_id"],
      temMotivo: false,
    });

    expect.soft(p.reaplicar, "reaplicar a 0386 sem efeito").toBeNull();
    expect.soft(p.aplicar.erro1, "o aplicar corre").toBeNull();
    expect.soft(p.aplicar.erro2, "o aplicar corre de novo").toBeNull();
    expect.soft(p.aplicar.registos, "regista-se uma vez").toBe(1);
    expect.soft(p.aplicar.nome).toBe("0386_motivo_apagar_conta_e1352");
    expect.soft(p.rollback.erro, "o rollback corre").toBeNull();
    expect.soft(p.rollback.registo, "o rollback tira o registo").toBe(0);
    expect.soft(p.rollback.nova, "o rollback tira a assinatura nova").toBeNull();
    expect.soft(p.rollback.antiga, "o rollback repõe a assinatura da 0385").toBe("apagar_conta(uuid)");
    expect.soft(p.rollback.apagaPelaAntiga, "e ela apaga").toBeNull();
    expect.soft(p.rollback.tabelaComLinhas, "com contagens gravadas, a tabela fica (sem dados de pessoa)").toBe(1);
  });
});
