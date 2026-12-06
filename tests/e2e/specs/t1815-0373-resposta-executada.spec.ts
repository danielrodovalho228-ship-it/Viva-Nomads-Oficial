import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { COLUNAS_NOVAS_0373, provarA0373, type ProvaDa0373 } from "../fixtures/prova-0373";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1815 — 0373 @E1261 (ESPEC-E1261 v18, secções 4.2 e 4.3; PRONTIDAO-E1261-PR2-v6, secções 3.3, 3.10 e 4; lote 31; regra
  da casa: a trava que afirma comportamento é EXECUTADA num banco descartável). A 0373, o aplicar e o rollback de produção,
  TAL COMO ESTÃO, corridos num banco descartável que já tem a 0372 (tests/e2e/fixtures/prova-0373.ts): o estado
  "retirado" e o terceiro motivo nas regras; e a função do envio das respostas com as quatro travas do lote 26 (I24, I36,
  I37, I38), o I39, o I27, o I23, a resposta incoerente e a corrida. Laboratório.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const ler = (p: string) => readFileSync(p, "utf8");
const MIG_0372 = ler("supabase/migrations/0372_caucao_parecer_e1261.sql");
const MIGRACAO = ler("supabase/migrations/0373_caucao_resposta_e1261.sql");
const APLICAR = ler("supabase/producao/aplicar-0373.sql");
const ROLLBACK = ler("supabase/producao/rollback/0373_rollback.sql");
const HORA = "timestamp with time zone";

test.describe("T1815 — 0373 executada: a resposta do morador e o item retirado @E1261", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 120_000 });

  test("a 0373, o aplicar e o rollback corridos de verdade", async () => {
    const p: ProvaDa0373 = await provarA0373(DB, MIG_0372, MIGRACAO, APLICAR, ROLLBACK);
    expect.soft(p.aplica.erroMigracao, "a 0373 aplica-se sem erro").toBeNull();
    expect.soft(p.aplica.erro, "o aplicar corre sem erro").toBeNull();
    expect.soft(p.aplica.iguais, "as linhas que existiam ficam iguais").toBe(true);
    expect.soft(p.aplica.vazias, "as colunas novas nascem vazias").toBe(true);
    expect.soft(p.aplica.tipos).toEqual({
      "caucao_desconto_itens.retirado_em": HORA,
      "caucao_desconto_itens.status_antes_retirada": "text",
      "caucao_prazos.respostas_em": HORA,
      "caucao_prazos.lembrete_resposta_em": HORA,
      "caucao_prazos.aviso_fim_janela_em": HORA,
    });
    expect.soft(p.reaplica.erroMigracao, "a 0373 reaplica-se sem erro").toBeNull();
    expect.soft(p.reaplica.erro).toBeNull();
    expect.soft(p.reaplica.mesmoRetrato, "reaplicar não muda colunas nem regras").toBe(true);
    expect.soft(p.reaplica.registos).toBe(1);
    expect.soft(p.reaplica.nome).toBe("0373_caucao_resposta_e1261");
    for (const [caso, erro] of Object.entries(p.regras.aceites)) expect.soft(erro, `aceite: ${caso}`).toBeNull();
    for (const [caso, erro] of Object.entries(p.regras.recusadas)) expect.soft(erro, `recusada: ${caso}`).not.toBeNull();
    for (const [caso, r] of Object.entries(p.rollbackComDados)) {
      expect.soft(r.erro, `com ${caso}, o rollback falha`).toContain("0373");
      expect.soft({ colunas: r.colunas, registo: r.registo, nadaMudou: r.nadaMudou }, `e nada muda (${caso})`).toEqual({ colunas: COLUNAS_NOVAS_0373.length, registo: 1, nadaMudou: true });
    }
    expect.soft(Object.keys(p.rollbackComDados).length).toBe(3);
    expect.soft(p.rollback, "o rollback limpo repõe as regras e as colunas de antes, e tira a função e o registo").toEqual({ erro: null, colunasIguais: true, regrasIguais: true, registo: 0, funcaoSai: true });
    expect.soft(p.aplicaDeNovo).toEqual({ erro: null, colunas: COLUNAS_NOVAS_0373.length });
  });

  test("a função do envio das respostas: de uma vez, com as quatro travas do lote 26", async () => {
    const { funcao: f } = await provarA0373(DB, MIG_0372, MIGRACAO, APLICAR, ROLLBACK);
    expect(f.erro, "a prova da função corre até ao fim").toBeUndefined();
    expect.soft(f.acesso, "security definer, search_path fixo, só o serviço").toEqual({ securityDefiner: true, searchPath: true, anon: false, authenticated: false, servico: true });
    expect.soft(f.igual, "o envio igual grava tudo, com a hora de chegada").toEqual({
      resposta: { ok: true, aceitos: 2, contestados: 1, descartados: [] }, estados: { "1": "aceito", "2": "contestado", "3": "aceito" }, contestacao: "O sofá já estava rasgado na entrada.", contestadoEm: true, respostasEm: true,
    });
    expect.soft(f.segundo.resposta, "I23: o segundo envio é recusado").toEqual({ ok: false, motivo: "ja_respondido" });
    expect.soft(f.perdeuUm, "I24 e I36: grava os que restam, descarta o retirado, e a contestação fica").toEqual({
      resposta: { ok: true, aceitos: 1, contestados: 1, descartados: ["55555555-5555-4555-8555-555555555553"] }, estados: { "1": "aceito", "2": "contestado", "3": "retirado" }, contestadoEm: true,
    });
    expect.soft(f.todosRetirados, "I37: todos retirados — nada se grava").toEqual({ resposta: { ok: false, motivo: "todos_retirados" }, respostasEm: false, mudou: false });
    expect.soft(f.outraDiferenca, "I38: outra diferença recusa o envio inteiro").toEqual({ faltaUm: { ok: false, motivo: "lista_mudada" }, deOutroContrato: { ok: false, motivo: "lista_mudada" }, mudou: false });
    expect.soft(f.fora, "I8 e I39: fora da janela, recusado, com ou sem retirada; H2: no instante exato do fim (aviso + 120 h), já fora").toEqual({ noFimExato: { ok: false, motivo: "fora_do_prazo" }, semRetirada: { ok: false, motivo: "fora_do_prazo" }, comRetirada: { ok: false, motivo: "fora_do_prazo" }, mudou: false });
    expect.soft(f.semAviso.resposta, "I27: sem a hora do aviso, o prazo não corre").toEqual({ ok: true, aceitos: 3, contestados: 0, descartados: [] });
    expect.soft(f.jaRespondidoSemHora, "um item já respondido, sem a hora do envio: a lista inteira é recusada, e nada muda").toEqual({ resposta: { ok: false, motivo: "lista_mudada" }, mudou: false });
    expect.soft(f.incoerentes, "I9 e I21: a resposta incoerente é 22023 na função, e nada se grava").toEqual({ respostaEstranha: "22023", motivoCurto: "22023", motivoLongo: "22023", mudou: false });
    expect.soft(f.simultaneos, "dois envios ao mesmo tempo: o segundo espera e responde \"já respondido\"").toEqual({ esperou: true, oks: 1, jaRespondidos: 1, erros: [] });
  });
});
