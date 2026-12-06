/*
  E1161 — a regra única do interruptor do e-mail, dentro do notify() REAL (ESPEC-E1161, julgada pelo coordenador em
  03/12, ORDEM-DUET-1738). Harness e1161-harness/: só o envio do e-mail, o WhatsApp, o push e o cliente admin trocados;
  o sino (avisos-servidor.ts), a matriz e a regra do push entram de verdade, sobre o banco falso em memória.
   R3  interruptor desligado: o e-mail não sai nos eventos com interruptor (um por categoria) e sai nos sem interruptor;
       o sino sai nos dois; o perfil lê-se UMA vez por chamada;
   R4  interruptor ligado ou sem preferência gravada: o e-mail sai como hoje;
   R5  a leitura do perfil falha: o e-mail segue;
   R6  sem userId: os avisos à equipe leem o interruptor pelo e-mail do admin, sem sino nem push novos; os outros eventos
       sem userId (o convite do ocupante) não leem perfil nenhum;
   R7  (D2) com o interruptor desligado, a candidatura chega por e-mail e a pergunta (new_lead) não;
   R8  (D1, D3, D5, E1) com o interruptor desligado chegam por e-mail: parcela, pré-aceite, remarcação, pedido de
       terminar a estadia, resposta e aceite da proposta, candidatura aceite;
   R9  (condição 1) um sino por evento e destinatário: repetido, com o interruptor ligado e desligado, e o sino à parte
       do contrato sem taxa (gravarAviso antes do notify, a mesma refId);
   R11 (condição 3, versão do coordenador) a conta de teste com o e-mail desligado recebe exatamente o que a conta real
       com as mesmas definições recebe, e nenhum destinatário novo nasce;
   R14 a rotina da cobrança mensal (parcela_lembrete, com os parâmetros que a rotina manda) chega por e-mail.
  Roda: node --test src/lib/notifications/e1161-notify.test.ts
*/
import { register } from "node:module";
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { novoBanco, type BancoFalso, type Linha } from "./e1161-harness/banco.ts";

register("./e1161-harness/loader.mjs", import.meta.url);
const { notify } = await import("./index.ts");
const { gravarAviso } = await import("./avisos-servidor.ts");

type Email = { to: string; evento?: string };
type Push = { userId: string; event: string };
const g = globalThis as unknown as { __e1161Admin?: BancoFalso; __e1161Emails?: Email[]; __e1161Push?: Push[] };

const U = "a1a1a1a1-0000-4000-8000-000000000001";
const T = "b2b2b2b2-0000-4000-8000-000000000002";
const ADM = "c3c3c3c3-0000-4000-8000-000000000003";
const REF = "d4d4d4d4-0000-4000-8000-000000000004";

let banco: BancoFalso;
function mundo(perfis: Linha[]) {
  banco = novoBanco({ profiles: perfis, avisos: [] });
  g.__e1161Admin = banco;
  g.__e1161Emails = [];
  g.__e1161Push = [];
}
const perfil = (id: string, email: string, notif_email: boolean | null, extra: Linha = {}): Linha => ({ id, email, full_name: "Ana Souza", notif_email, notif_categorias_desligadas: null, is_teste: false, ...extra });
const emails = (to?: string) => (g.__e1161Emails ?? []).filter((e) => !to || e.to === to);
const sinos = (uid?: string) => (banco.tabelas.avisos ?? []).filter((a) => !uid || a.usuario_id === uid);
const pushes = (uid?: string) => (g.__e1161Push ?? []).filter((p) => !uid || p.userId === uid);

beforeEach(() => mundo([]));

/** Um evento por categoria com interruptor, e os sem interruptor (decisão, segurança). Todos com sino na matriz. */
const COM_INTERRUPTOR = ["new_message", "checkin_lembrete", "visita_cancelada", "resumo_semanal"] as const;
const SEM_INTERRUPTOR = ["candidatura_nova", "contrato_cancelado", "emergencia_chegada"] as const;

test("R3. interruptor desligado: o e-mail não sai nos eventos com interruptor e sai nos sem interruptor; o sino sai nos dois", async () => {
  for (const ev of [...COM_INTERRUPTOR, ...SEM_INTERRUPTOR]) {
    mundo([perfil(U, "ana@teste.invalid", false)]);
    const r = await notify({ event: ev, email: "ana@teste.invalid", userId: U, pushUrl: "/dashboard", refId: REF });
    const corta = (COM_INTERRUPTOR as readonly string[]).includes(ev);
    assert.equal(emails().length, corta ? 0 : 1, `${ev}: e-mail ${corta ? "cortado" : "enviado"}`);
    assert.equal(r.email, !corta, `${ev}: o resultado diz se o e-mail saiu`);
    assert.equal(r.emailCortado === true, corta, `${ev}: emailCortado só quando o interruptor cortou`);
    assert.equal(sinos(U).length, 1, `${ev}: o sino sai`);
  }
});

test("R3. o perfil lê-se uma vez só por chamada (nome, categorias e interruptor na mesma leitura)", async () => {
  for (const ev of [...COM_INTERRUPTOR, ...SEM_INTERRUPTOR]) {
    mundo([perfil(U, "ana@teste.invalid", false)]);
    await notify({ event: ev, email: "ana@teste.invalid", userId: U, pushUrl: "/dashboard" });
    assert.ok(banco.leiturasDePerfil <= 1, `${ev}: ${banco.leiturasDePerfil} leituras do perfil`);
  }
});

test("R3. o interruptor do e-mail não corta o push (a matriz decide o push, como hoje)", async () => {
  mundo([perfil(U, "ana@teste.invalid", false)]);
  await notify({ event: "new_message", email: "ana@teste.invalid", userId: U, pushUrl: "/dashboard/mensagens" });
  assert.equal(pushes(U).length, 1, "o push da mensagem nova segue com o e-mail desligado");
});

test("R4. interruptor ligado ou sem preferência gravada: o e-mail sai em todos os eventos, como hoje", async () => {
  for (const valor of [true, null]) {
    for (const ev of [...COM_INTERRUPTOR, ...SEM_INTERRUPTOR]) {
      mundo([perfil(U, "ana@teste.invalid", valor)]);
      const r = await notify({ event: ev, email: "ana@teste.invalid", userId: U, pushUrl: "/dashboard" });
      assert.equal(emails().length, 1, `${ev} com notif_email=${valor}: o e-mail sai`);
      assert.notEqual(r.emailCortado, true);
      assert.equal(sinos(U).length, 1, `${ev}: o sino sai`);
    }
  }
});

test("R5. a leitura do perfil falha: o e-mail segue (um aviso a mais é melhor que uma decisão perdida)", async () => {
  mundo([perfil(U, "ana@teste.invalid", false)]);
  banco.perfilFalha = true;
  const r = await notify({ event: "new_message", email: "ana@teste.invalid", userId: U, pushUrl: "/dashboard/mensagens" });
  assert.equal(emails().length, 1);
  assert.equal(r.email, true);
});

test("R6. aviso à equipe sem userId: o interruptor do admin lê-se pelo e-mail; nenhum sino nem push nasce", async () => {
  mundo([perfil(ADM, "adm@teste.invalid", false, { role: "admin" })]);
  await notify({ event: "documento_recebido", email: "adm@teste.invalid", pushUrl: "/admin/documentos" });
  assert.equal(emails().length, 0, "o admin com o e-mail desligado não recebe o e-mail da equipe");
  assert.equal(sinos().length, 0);
  assert.equal(pushes().length, 0);

  mundo([perfil(ADM, "adm@teste.invalid", null, { role: "admin" })]);
  await notify({ event: "documento_recebido", email: "adm@teste.invalid", pushUrl: "/admin/documentos" });
  assert.equal(emails().length, 1, "o admin com o e-mail ligado recebe");
  assert.equal(sinos().length, 0);
  assert.equal(pushes().length, 0);
});

test("R6. aviso à equipe com userId: o interruptor é o do próprio admin", async () => {
  mundo([perfil(ADM, "adm@teste.invalid", false, { role: "admin" })]);
  await notify({ event: "chamado_equipe", email: "adm@teste.invalid", userId: ADM, pushUrl: "/admin/atendimento", interno: true });
  assert.equal(emails().length, 0);
  mundo([perfil(ADM, "adm@teste.invalid", true, { role: "admin" })]);
  await notify({ event: "chamado_equipe", email: "adm@teste.invalid", userId: ADM, pushUrl: "/admin/atendimento", interno: true });
  assert.equal(emails().length, 1);
});

test("R6. o convite sem conta (sem userId, não é da equipe) não lê perfil: o e-mail sai", async () => {
  mundo([perfil(U, "convidado@teste.invalid", false)]);
  await notify({ event: "estadia_convite_ocupante", email: "convidado@teste.invalid", pushUrl: "/convite" });
  assert.equal(emails().length, 1);
  assert.equal(banco.leiturasDePerfil, 0, "sem userId e fora da equipe, nenhuma leitura de perfil");
});

test("R7 (D2). interruptor desligado: a candidatura chega ao dono por e-mail; a pergunta (new_lead) não", async () => {
  mundo([perfil(U, "dono@teste.invalid", false)]);
  await notify({ event: "candidatura_nova", email: "dono@teste.invalid", userId: U, pushUrl: "/dashboard/leads" });
  assert.equal(emails().length, 1, "a candidatura formal chega sempre");
  mundo([perfil(U, "dono@teste.invalid", false)]);
  await notify({ event: "new_lead", email: "dono@teste.invalid", userId: U, pushUrl: "/dashboard/leads" });
  assert.equal(emails().length, 0, "a pergunta obedece ao interruptor");
  assert.equal(sinos(U).length, 1, "e aparece no sino");
});

test("R8 (D1, D3, D5, E1). interruptor desligado: dinheiro, estadia e proposta chegam por e-mail", async () => {
  for (const ev of ["parcela_lembrete", "parcela_registrada", "pre_aceite_prazo", "pre_aceite_expirou", "estadia_remarcada", "estadia_encerramento_pedido", "proposta_respondida", "proposta_aceita", "candidatura_aceita", "caucao_devolucao_devida"] as const) {
    mundo([perfil(U, "ana@teste.invalid", false)]);
    await notify({ event: ev, email: "ana@teste.invalid", userId: U, pushUrl: "/dashboard" });
    assert.equal(emails().length, 1, `${ev}: chega sempre por e-mail`);
  }
});

test("R9 (condição 1). um sino por evento e destinatário: repetido, ligado e desligado", async () => {
  for (const valor of [true, false, null]) {
    mundo([perfil(U, "ana@teste.invalid", valor)]);
    for (let i = 0; i < 3; i++) await notify({ event: "visita_cancelada", email: "ana@teste.invalid", userId: U, pushUrl: "/dashboard/visitas", refId: REF });
    assert.equal(sinos(U).length, 1, `notif_email=${valor}: um sino só`);
  }
});

test("R9 (condição 1). o sino à parte do contrato sem taxa: gravarAviso antes do notify continua a dar UM sino", async () => {
  for (const valor of [true, false]) {
    mundo([perfil(U, "dono@teste.invalid", valor)]);
    await gravarAviso({ usuarioId: U, evento: "contrato_sem_taxa", papel: "dono", refId: REF, url: "/dashboard/contratos" });
    await notify({ event: "contrato_sem_taxa", email: "dono@teste.invalid", userId: U, pushUrl: "/dashboard/contratos", refId: REF });
    assert.equal(sinos(U).length, 1, `notif_email=${valor}: um sino`);
    assert.equal(emails().length, 1, "decisão: o e-mail sai");
  }
});

test("R11 (condição 3). a conta de teste com o e-mail desligado recebe exatamente o que a conta real recebe", async () => {
  const eventos = [...COM_INTERRUPTOR, ...SEM_INTERRUPTOR, "parcela_lembrete", "new_lead"] as const;
  for (const valor of [false, true, null]) {
    for (const ev of eventos) {
      const desfecho = async (is_teste: boolean) => {
        mundo([perfil(U, "ana@teste.invalid", valor, { is_teste })]);
        const r = await notify({ event: ev, email: "ana@teste.invalid", userId: U, pushUrl: "/dashboard" });
        return { email: r.email, cortado: r.emailCortado === true, enviados: emails().map((e) => e.to), sinos: sinos().map((s) => s.usuario_id), pushes: pushes().map((p) => p.userId) };
      };
      const real = await desfecho(false);
      const teste = await desfecho(true);
      assert.deepEqual(teste, real, `${ev}, notif_email=${valor}: teste = real`);
      for (const quem of [...teste.enviados]) assert.equal(quem, "ana@teste.invalid", "nenhum destinatário novo");
      for (const quem of [...teste.sinos, ...teste.pushes]) assert.equal(quem, U, "nenhum destinatário novo");
    }
  }
});

test("R14. a rotina da cobrança mensal (parcela_lembrete, os parâmetros da rotina) chega por e-mail com o interruptor desligado", async () => {
  mundo([perfil(T, "morador@teste.invalid", false)]);
  await notify({ event: "parcela_lembrete", refId: REF, papelAviso: "morador", email: "morador@teste.invalid", name: "Morador", userId: T, pushUrl: "/dashboard/estadia", subject: "Lembrete", body: () => "Olá", ctaLabel: "Ver a estadia", prioridadeAviso: "normal", textoAviso: "Contrato" });
  assert.equal(emails("morador@teste.invalid").length, 1);
  assert.equal(sinos(T).length, 1);
});
