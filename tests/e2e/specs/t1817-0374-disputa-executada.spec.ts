import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0374, type ProvaDa0374 } from "../fixtures/prova-0374";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1817 — 0374 @E1261 (ESPEC-E1261 v21, secções 5.2, 6 e 10.5; PRONTIDAO-E1261-PR3-v7, secção 4; lotes 28, 29 e 31; regra
  da casa: a trava que afirma comportamento é EXECUTADA num banco descartável). A 0374, o aplicar e o rollback de produção,
  TAL COMO ESTÃO, corridos num banco descartável que já tem a 0372, a 0373 e os documentos de hoje
  (tests/e2e/fixtures/prova-0374.ts): as regras das tabelas novas e do termo do encerramento; as quatro funções da disputa
  (F7, F12–F15, F21–F26, os 90 dias de Brasília); a guarda da retirada (F27, F38, I11); e o rollback. Laboratório.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const ler = (p: string) => readFileSync(p, "utf8");
const MIG_0372 = ler("supabase/migrations/0372_caucao_parecer_e1261.sql");
const MIG_0373 = ler("supabase/migrations/0373_caucao_resposta_e1261.sql");
const MIGRACAO = ler("supabase/migrations/0374_caucao_disputa_e1261.sql");
const APLICAR = ler("supabase/producao/aplicar-0374.sql");
const ROLLBACK = ler("supabase/producao/rollback/0374_rollback.sql");
const ACESSO = { securityDefiner: true, searchPath: true, anon: false, authenticated: false, servico: true };

test.describe("T1817 — 0374 executada: a disputa, o dossiê e o termo do encerramento @E1261", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 180_000 });

  test("a 0374, o aplicar e o rollback corridos de verdade, com as regras", async () => {
    const p: ProvaDa0374 = await provarA0374(DB, MIG_0372, MIG_0373, MIGRACAO, APLICAR, ROLLBACK);
    expect.soft(p.aplica, "aplica sem erro; as linhas ficam iguais; o novo nasce vazio; as três tabelas").toEqual({ erroMigracao: null, erro: null, iguais: true, vazias: true, tabelas: 3 });
    expect.soft(p.reaplica, "reaplicar não muda nada, e o registo é um só").toEqual({ erroMigracao: null, erro: null, mesmoRetrato: true, registos: 1, nome: "0374_caucao_disputa_e1261" });
    for (const [caso, erro] of Object.entries(p.regras.aceites)) expect.soft(erro, `aceite: ${caso}`).toBeNull();
    for (const [caso, erro] of Object.entries(p.regras.recusadas)) expect.soft(erro, `recusada: ${caso}`).not.toBeNull();
    expect.soft(Object.keys(p.regras.aceites).length).toBe(12);
    expect.soft(Object.keys(p.regras.recusadas).length).toBe(18);
    expect.soft(p.regras.numeroDoDossie, "o contador do dossiê").toMatch(/^DOS-\d{4}-000001$/);
    for (const [caso, r] of Object.entries(p.rollbackComDados)) {
      expect.soft(r.erro, `com ${caso}, o rollback falha`).toContain("0374 rollback");
      expect.soft({ tabelas: r.tabelas, registo: r.registo, nadaMudou: r.nadaMudou }, `e nada muda (${caso})`).toEqual({ tabelas: 3, registo: 1, nadaMudou: true });
    }
    expect.soft(Object.keys(p.rollbackComDados).length).toBe(7);
    expect.soft(p.rollback, "o rollback limpo repõe as colunas, as regras e as funções de antes, e tira o resto").toEqual({ erro: null, colunasIguais: true, regrasIguais: true, funcoesIguais: true, registo: 0, tabelas: 0, funcoesSaem: true });
    expect.soft(p.aplicaDeNovo).toEqual({ erro: null, tabelas: 3 });
  });

  test("as quatro funções da disputa e a guarda da retirada", async () => {
    const { funcoes: f, retirada: r } = await provarA0374(DB, MIG_0372, MIG_0373, MIGRACAO, APLICAR, ROLLBACK);
    expect(f.erro, "a prova das funções corre até ao fim").toBeUndefined();
    expect.soft(f.acesso, "security definer, search_path fixo, só o serviço").toEqual({ propor: ACESSO, aceitar: ACESSO, resultado: ACESSO, arquivar: ACESSO });
    expect.soft(f.propor, "F21: uma aberta de cada vez; a proposta é movimento e limpa o aviso dos 83 dias").toEqual({ primeira: { ok: true }, segunda: { ok: false, motivo: "ja_ha_proposta" }, movimento: true, avisoLimpo: true });
    expect.soft(f.recusar, "F12 e F25: recusa e contraproposta num só passo; não se recusa a própria, nem uma já respondida").toEqual({
      propria: { ok: false, motivo: "propria" }, outraId: { ok: false, motivo: "ja_respondida" }, contraproposta: { ok: true, recusada: true }, estados: ["aberta", "recusada"],
      aceitarARecusada: { ok: false, motivo: "ja_respondida" }, aindaAberta: true,
    });
    expect.soft(f.aceitar, "F13, F22 e F24: quem propôs não aceita; o aceite fecha por acordo, com o valor; depois, tudo recusado").toEqual({
      propria: { ok: false, motivo: "propria" },
      aceite: { ok: true, valor: 900 },
      fim: { saida: "acordo", valor: "900.00", papel: "dono", proposta: true },
      depois: { ok: false, motivo: "encerrada" },
      proporDepois: { ok: false, motivo: "encerrada" },
      responderDepois: { ok: false, motivo: "encerrada" },
    });
    expect.soft(f.resultado, "F14 e F26: sem documento, recusado; com proposta aberta, fecha e a proposta fica sem efeito").toEqual({
      semDocumento: { ok: false, motivo: "sem_documento" },
      comAberta: { ok: true, semEfeito: true },
      propostaFicou: "sem_efeito",
      fim: { saida: "vistoriador", valor: "800.00", documento: "22222222-2222-4222-8222-222222222223/0b1f2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d.pdf" },
    });
    expect.soft(f.arquivar, "90 dias de Brasília, não 89, do último movimento (J12); uma vez; F7: a proposta retoma; F15: o resultado fecha a arquivada").toEqual({
      movimentoRecente: { ok: false, motivo: "cedo" },
      dia89: { ok: false, motivo: "cedo" },
      dia90: { ok: true },
      outraVez: { ok: false, motivo: "ja_arquivada" },
      retomada: { ok: true, retomada: true },
      arquivamento: { retomadaPapel: "morador", abertos: 0 },
      resultadoArquivada: { ok: true, retomada: true },
      fechouArquivamento: true,
    });
    expect.soft(f.semDisputa, "sem item contestado, nada responde").toEqual({ propor: { ok: false, motivo: "sem_disputa" }, resultado: { ok: false, motivo: "sem_disputa" }, arquivar: { ok: false, motivo: "sem_disputa" } });
    expect.soft(f.incoerentes, "o incoerente é 22023").toEqual({ valorNegativo: "22023", papelEstranho: "22023", saidaEstranha: "22023" });
    expect.soft(f.simultaneos, "F23: o aceite e o resultado ao mesmo tempo — só o primeiro entra").toEqual({ oks: 1, encerradas: 1, erros: [] });
    expect(r.erro, "a prova da retirada corre até ao fim").toBeUndefined();
    expect.soft(r, "F27, F38 e I11: depois do acordo, o banco recusa a retirada; a do último contestado deixa a proposta sem efeito e acaba a disputa").toEqual({
      depoisDoAcordo: "P0001:disputa_encerrada",
      itemFicou: "aceito",
      ultimoContestado: { proposta: "sem_efeito", movimento: true },
      proporDepois: { ok: false, motivo: "encerrada" },
    });
  });

  test("lote 35, ponto B: o piso e a caução conferidos de novo no banco, e a retirada que sobe o piso", async () => {
    const { limites: l } = await provarA0374(DB, MIG_0372, MIG_0373, MIGRACAO, APLICAR, ROLLBACK);
    expect(l.erro, "a prova dos limites corre até ao fim").toBeUndefined();
    expect.soft(l.acesso, "a conta dos limites: security definer, search_path fixo, e ninguém de fora a chama").toEqual({ securityDefiner: true, searchPath: true, anon: false, authenticated: false, servico: false });
    expect.soft(l.conta, "a caução: só as confirmadas e não anuladas; o piso: a caução menos os não retirados (sem o que sai, na retirada)").toEqual({ caucao: "1000.00", piso: "500.00", pisoSemD2: "700.00" });
    expect.soft(l.sobePiso, "a retirada que sobe o piso acima da proposta aberta deixa-a sem efeito; o piso novo conta (o retirado já não desconta); a disputa continua").toEqual({ proposta: "sem_efeito", abaixoDoNovo: { ok: false, motivo: "fora_dos_limites" }, disputaContinua: true });
    expect.soft(l.mantem, "a retirada que mantém a proposta acima do piso não mexe nela").toEqual({ proposta: "aberta" });
    expect.soft(l.noPiso, "K12: a proposta exatamente no piso novo continua aberta (a guarda anula só abaixo)").toEqual({ proposta: "aberta" });
    expect.soft(l.aceiteAbaixo, "o aceite abaixo do piso, sem passar pelo servidor: recusado no banco, e nada fecha").toEqual({ r: { ok: false, motivo: "fora_dos_limites" }, proposta: "aberta", fim: null });
    expect.soft(l.aceiteAcima, "acima da caução, também").toEqual({ ok: false, motivo: "fora_dos_limites" });
    expect.soft(l.aceiteNoPiso.ok, "no piso, entra").toBe(true);
    expect.soft({ abaixo: l.resultadoAbaixo, acima: l.resultadoAcima }, "o resultado externo fora dos limites é recusado no banco").toEqual({ abaixo: { ok: false, motivo: "fora_dos_limites" }, acima: { ok: false, motivo: "fora_dos_limites" } });
    expect.soft(l.resultadoNaCaucao.ok, "a caução inteira entra").toBe(true);
    expect.soft({ abaixo: l.proporAbaixo, acima: l.proporAcima }, "a proposta fora dos limites, também").toEqual({ abaixo: { ok: false, motivo: "fora_dos_limites" }, acima: { ok: false, motivo: "fora_dos_limites" } });
  });
});
