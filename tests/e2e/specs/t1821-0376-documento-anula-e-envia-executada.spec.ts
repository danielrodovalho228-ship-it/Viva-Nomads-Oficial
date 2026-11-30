import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";
import { provarA0376, type ProvaDa0376 } from "../fixtures/prova-0376";
import { NO_LABORATORIO } from "../fixtures/laboratorio";

/*
  T1821 — 0376 @E1265 (ORDEM-DUET 1462; a regra da casa: a trava que afirma comportamento é EXECUTADA num banco
  descartável). A perna 6b no VN-000110: a decisão da Central falhava sempre com "Não foi possível ler o registro.". A
  causa não é a leitura: a 0374 (E1261 PR 3) refez a documentos_fiscais_imutavel a partir de uma forma antiga, sem
  anulado_em, anulado_motivo e envio na lista do que pode mudar — a anulação do documento (dentro da anular_pagamento)
  e a gravação do envio passaram a dar 42501. A 0376, o aplicar e o rollback de produção, TAL COMO ESTÃO. Laboratório.
*/
const DB = process.env.LAB_DB_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const ler = (p: string) => readFileSync(p, "utf8");

test.describe("T1821 — 0376 executada: o documento anula e grava o envio outra vez @E1265", () => {
  test.skip(!NO_LABORATORIO, "Só no laboratório.");
  test.describe.configure({ timeout: 180_000 });

  test("a anulação pela Central e o envio, antes e depois da 0376; as guardas; o rollback", async () => {
    const p: ProvaDa0376 = await provarA0376(
      DB,
      ler("supabase/producao/aplicar-0374.sql"),
      ler("supabase/producao/aplicar-0368.sql"),
      ler("supabase/migrations/0376_documentos_imutavel_anulacao_e1265.sql"),
      ler("supabase/producao/aplicar-0376.sql"),
      ler("supabase/producao/rollback/0376_rollback.sql"),
    );
    expect.soft(p.antes, "antes (produção desde a 0374): a anulação pela Central dá 42501 e não muda nada; o envio também dá 42501").toEqual({
      anular: "42501",
      pagamentoAnulado: false,
      documentoAnulado: false,
      eventos: 0,
      envio: "42501",
    });
    expect.soft(p.aplica, "aplica sem erro, reaplica sem mudar, e o registo é um só").toEqual({ erroMigracao: null, erro: null, reaplica: null, registos: 1, nome: "0376_documentos_imutavel_anulacao_e1265" });
    expect(p.depois.erro, "os casos correm até ao fim").toBeUndefined();
    expect.soft(p.depois.anular, "a anulação pela Central anula, com o número do documento").toEqual({ ok: true, documento: "REC-2026-000110" });
    expect.soft(p.depois.pagamento, "o registro").toEqual({ anulado: true, motivo: "motivo da Central" });
    expect.soft(p.depois.documento, "o documento ligado").toEqual({ anulado: true, motivo: "motivo da Central" });
    expect.soft(p.depois.eventos, "um evento na trilha, caminho central, com o chamado e o documento").toEqual([{ caminho: "central", chamado: "VN-000110", documento: "REC-2026-000110" }]);
    expect.soft(p.depois.envio, "o envio grava outra vez").toBeNull();
    expect.soft(p.depois.guardas, "as guardas da imutabilidade continuam todas").toEqual({
      "o número": "42501",
      "o valor": "42501",
      "a anulação desfeita": "42501",
      "a anulação regravada": "42501",
      "o encerramento posto": "42501",
      "o encerramento trocado": "42501",
      "o contrato trocado": "42501",
      "o pagamento trocado": "42501",
      "o acerto trocado": "42501",
      "o dono trocado": "42501",
      "o inquilino trocado": "42501",
    });
    expect.soft(p.depois.outraVez, "outra vez: já anulado, nada muda").toEqual({ ok: false });
    expect.soft(p.rollback, "o rollback repõe a função da 0374, letra a letra, tira o registo, e o aplicar corre de novo").toEqual({ erro: null, funcaoDa0374: true, registos: 0, aplicaDeNovo: null });
  });
});
