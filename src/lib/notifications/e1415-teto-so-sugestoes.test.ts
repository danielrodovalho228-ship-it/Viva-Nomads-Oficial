/*
  E1415 (ORDEM-DUET-2370, item 2): o teto de 1 e-mail por dia e 3 por semana vale SÓ para os avisos e as sugestões
  (a fila dos proativos, categoria "Sugestões e novidades"). Contrato, pagamento, caução, códigos de entrada e a
  confirmação de apagar a conta saem SEMPRE — mesmo para quem já está no teto e desligou as sugestões.
   T1 os eventos da fila (EVENTOS_PROATIVOS) são todos da categoria "sugestoes"; nenhum evento de contrato, dinheiro,
      caução ou segurança é;
   T3 os códigos e a confirmação de apagar a conta saem direto pelo sendEmail, sem fila nem teto;
   T2 o notify() REAL (harness e1161-harness/) manda o e-mail desses eventos a uma pessoa que está no teto (três
      proativos nos últimos dias: podeEnviarProativo diz "teto") e com "Sugestões e novidades" desligada.
  A trava morde o mutante que segura um e-mail de contrato a quem passou do teto.
  Roda: node --test src/lib/notifications/e1415-teto-so-sugestoes.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { novoBanco, type BancoFalso } from "./e1161-harness/banco.ts";

register("./e1161-harness/loader.mjs", import.meta.url);
const { notify } = await import("./index.ts");
const { EVENTOS_PROATIVOS, podeEnviarProativo, CATEGORIA_PROATIVOS } = await import("./proativos.ts");
const { categoriaDoEvento } = await import("../../config/matriz-notificacoes.ts");

const g = globalThis as unknown as { __e1161Admin?: BancoFalso; __e1161Emails?: { to: string }[]; __e1161Push?: unknown[] };
const U = "e1415000-0000-4000-8000-000000000001";
// 15h UTC = 12h em Brasília (fora do silêncio); três envios proativos nos últimos dias.
const AGORA = new Date("2026-12-11T15:00:00Z");
const ENVIOS = ["2026-12-09T14:00:00Z", "2026-12-10T14:00:00Z", "2026-12-11T13:00:00Z"];

/** Contrato, pagamento e caução: pelo notify(). */
const SEMPRE = [
  "contract_status", "contrato_cancelado", "parcela_lembrete", "parcela_registrada", "caucao_devolucao_registrada",
  "caucao_devolucao_decidida",
] as const;
/** Códigos e a confirmação de apagar a conta: direto pelo sendEmail (nunca pelo notify nem pela fila). */
const DIRETOS = ["contract_signature_code", "recuperacao_2fa", "exclusao_conta"] as const;
const QUEM_ENVIA_DIRETO = ["src/lib/data/contrato-assinar-actions.ts", "src/lib/seguranca/recuperacao-actions.ts", "src/lib/data/account-delete.ts"];

test("T1. a fila do teto é só da categoria 'Sugestões e novidades'; contrato, dinheiro e segurança nunca entram", () => {
  assert.equal(CATEGORIA_PROATIVOS, "sugestoes");
  for (const ev of EVENTOS_PROATIVOS) assert.equal(categoriaDoEvento(ev as never), "sugestoes", ev);
  for (const ev of [...SEMPRE, ...DIRETOS]) {
    assert.ok(!(EVENTOS_PROATIVOS as readonly string[]).includes(ev), `${ev} fora da fila`);
    assert.notEqual(categoriaDoEvento(ev as never), "sugestoes", `${ev} não é sugestão`);
  }
});

test("T2. quem está no teto e desligou as sugestões recebe SEMPRE os e-mails de contrato, dinheiro e segurança", async () => {
  assert.equal(podeEnviarProativo(ENVIOS, AGORA), "teto", "a pessoa está mesmo no teto");
  for (const ev of SEMPRE) {
    g.__e1161Admin = novoBanco({
      profiles: [{ id: U, email: "ana@teste.invalid", full_name: "Ana Souza", notif_email: true, notif_categorias_desligadas: [CATEGORIA_PROATIVOS], is_teste: false }],
      avisos: [],
      emails_proativos: ENVIOS.map((e, i) => ({ id: `p${i}`, usuario_id: U, evento: "pedido_compativel", ref_id: `r${i}`, enviado_em: e, descartado_em: null })),
    });
    g.__e1161Emails = [];
    g.__e1161Push = [];
    const r = await notify({ event: ev, email: "ana@teste.invalid", userId: U, pushUrl: "/dashboard", refId: "d4d4d4d4-0000-4000-8000-000000000004" });
    assert.equal(r.email, true, `${ev}: o e-mail sai`);
    assert.equal((g.__e1161Emails ?? []).length, 1, `${ev}: um e-mail`);
  }
});

test("T3. os códigos e a confirmação de apagar a conta saem direto pelo sendEmail, sem passar pela fila nem pelo teto", () => {
  for (const f of QUEM_ENVIA_DIRETO) {
    const fonte = readFileSync(new URL(`../../../${f}`, import.meta.url), "utf8");
    assert.match(fonte, /sendEmail\(/, `${f} envia direto`);
    assert.doesNotMatch(fonte, /proativos|cabeNoTeto|podeEnviarProativo|TETO_PROATIVOS/, `${f} não lê o teto`);
  }
  const notifySrc = readFileSync(new URL("./index.ts", import.meta.url), "utf8");
  assert.doesNotMatch(notifySrc, /emails_proativos|cabeNoTeto|podeEnviarProativo|TETO_PROATIVOS/, "o notify() não conhece o teto");
});
