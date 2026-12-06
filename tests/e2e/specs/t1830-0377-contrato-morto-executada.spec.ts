import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0377, type ProvaDa0377 } from "../fixtures/prova-0377";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1830 — 0377 @E1283 (lotes 58, 60, 61 e 62; regra da casa: a trava que afirma comportamento é EXECUTADA num banco
  descartável). A própria 0377, o aplicar e o rollback de produção, TAL COMO ESTÃO, corridos num banco descartável (a
  fixture tests/e2e/fixtures/prova-0377.ts): os dois tipos de evento novos; cancelar_contrato_morto cancela só o contrato
  ativo com uma assinatura vazia, a âncora passada e sem dinheiro (a taxa pendente ou vencida não impede; a paga, sim),
  com cancelado_por vazio e um evento; o EXCLUDE da 0176 deixa entrar o contrato novo (05/12, 60 dias) só depois do
  cancelamento. A trava que lê o texto (tests/migracoes/contrato-morto-0377.test.ts) fica como complemento.
  Laboratório; não é prova ao vivo no site.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const MIGRACAO = readFileSync("supabase/migrations/0377_contrato_morto_e1283.sql", "utf8");
const APLICAR = readFileSync("supabase/producao/aplicar-0377.sql", "utf8");
const ROLLBACK = readFileSync("supabase/producao/rollback/0377_rollback.sql", "utf8");

const CANCELA = ["sem dinheiro, nenhuma assinatura", "só o dono assinou", "só a moradora assinou", "pagamento anulado", "taxa pendente", "taxa vencida", "taxa paga de outra proposta"];
const NAO_TOCA = ["as duas assinaram", "âncora no futuro", "pagamento não anulado", "acerto de caução", "taxa paga"];

test.describe("T1830 — 0377 executada: o contrato morto é cancelado @E1283", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0377, o aplicar e o rollback corridos de verdade", async () => {
    const p: ProvaDa0377 = await provarA0377(DB, MIGRACAO, APLICAR, ROLLBACK);
    expect.soft(p.migracao.erro, "a 0377 aplica-se sem erro").toBeNull();
    expect.soft(p.migracao.eventosIguais, "os eventos de antes ficam iguais").toBe(true);
    expect.soft(p.migracao.avisoEntra, "o tipo assinatura_aviso_entrada entra").toBeNull();
    expect.soft(p.migracao.canceladoEntra, "o tipo contrato_cancelado entra").toBeNull();
    expect.soft(p.migracao.foraDaLista, "um tipo fora da lista continua recusado").toMatch(/contrato_eventos_tipo_check/);
    for (const nome of CANCELA) {
      const c = p.casos[nome];
      expect.soft(c.erro, nome).toBeNull();
      expect.soft(c.resposta, `${nome}: cancela`).toBe(true);
      expect.soft(c.depois, nome).toEqual({ status: "cancelado", cancelado_por: null, eventos: 1, motivo: "a entrada passou sem as duas assinaturas" });
    }
    for (const nome of NAO_TOCA) {
      const c = p.casos[nome];
      expect.soft(c.erro, nome).toBeNull();
      expect.soft(c.resposta, `${nome}: não cancela`).toBe(false);
      expect.soft(c.depois, nome).toEqual({ status: "ativo", cancelado_por: null, eventos: 0, motivo: null });
    }
    expect.soft(p.casos["já não ativo"].resposta, "já não ativo: não cancela").toBe(false);
    expect.soft(p.casos["já não ativo"].depois.status).toBe("concluido");
    expect.soft(p.outraVez, "outra vez: false, um evento só").toEqual({ resposta: false, eventos: 1 });
    expect.soft(p.exclude.antes, "antes do cancelamento, o contrato novo dentro do período é recusado").toMatch(/contratos_periodo_sem_sobreposicao/);
    expect.soft(p.exclude.depois, "depois do cancelamento, entra").toBeNull();
    expect.soft(p.semPermissao, "authenticated não executa").toMatch(/permission denied/);
    expect.soft(p.reaplicar.erro, "reaplicada, sem erro").toBeNull();
    expect.soft(p.aplicar).toEqual({ erro1: null, erro2: null, registos: 1, nome: "0377_contrato_morto_e1283" });
    expect.soft(p.rollbackComEvento.erro, "rollback com um contrato_cancelado gravado: falha").toMatch(/contrato_eventos_tipo_check/);
    expect.soft(p.rollbackComEvento.funcaoFica, "e nada muda: a função fica").toBe(true);
    expect.soft(p.rollbackComEvento.canceladoAindaEntra, "e o tipo novo continua a entrar").toBeNull();
    expect.soft(p.rollbackLimpo.erro, "rollback limpo").toBeNull();
    expect.soft(p.rollbackLimpo.funcaoSai, "a função sai").toBe(true);
    expect.soft(p.rollbackLimpo.canceladoRecusado, "a lista antiga volta").toMatch(/contrato_eventos_tipo_check/);
    expect.soft(p.rollbackLimpo.registo, "sai o registo").toBe(0);
    // ORDEM-DUET 1595 (trava 4 da semente, opção i): remarcar_bloco_por_assinar.
    expect.soft(p.remarcar.porAssinar, "por assinar: remarca o bloco 1").toEqual({ resposta: true, erro: null, bloco: "2026-12-11..2027-02-08" });
    expect.soft(p.remarcar.umaAssinatura, "com uma assinatura: as datas ficam").toEqual({ resposta: false, bloco: "2026-11-28..2027-01-26" });
    expect.soft(p.remarcar.cancelado, "cancelado: as datas ficam").toEqual({ resposta: false, bloco: "2026-11-28..2027-01-26" });
    expect.soft(p.remarcar.corrida.esperou, "a corrida: a remarcação espera pela linha do contrato").toBe(true);
    expect.soft(p.remarcar.corrida, "uma assinatura entre a leitura e a escrita: as datas ficam").toEqual({ resposta: false, erro: null, bloco: "2026-11-28..2027-01-26", esperou: true });
    expect.soft(p.remarcar.semPermissao, "authenticated não executa a remarcação").toMatch(/permission denied/);
  });
});
