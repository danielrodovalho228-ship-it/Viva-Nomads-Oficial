/*
  E1161 — fecho da Pista 3 (mordida do PR 4323, mutante N14). R9 (condição 1) sobre o chamador REAL: a rotina do contrato
  sem taxa (avisarContratosSemTaxa) grava a âncora no sino ANTES do notify() e o notify() grava o seu sino com a MESMA
  refId — o dono fica com UM aviso, com o e-mail ligado e desligado (decisão: o e-mail sai nos dois). A trava irmã em
  e1161-notify.test.ts refaz a sequência à mão; esta corre o código da rotina, que é onde a refId pode faltar.
  Roda: node --test src/lib/notifications/e1161-sem-taxa-real.test.ts
*/
import { register } from "node:module";
import { test } from "node:test";
import assert from "node:assert/strict";
import { novoBanco, type BancoFalso } from "./e1161-harness/banco.ts";

register("./e1161-harness/loader.mjs", import.meta.url);
const { avisarContratosSemTaxa } = await import("../data/contratos-sem-taxa-servidor.ts");

const g = globalThis as unknown as { __e1161Admin?: BancoFalso; __e1161Emails?: { to: string }[]; __e1161Push?: unknown[] };
const DONO = "d0d0d0d0-0000-4000-8000-000000000011";
const CONTRATO = "c0c0c0c0-0000-4000-8000-000000000012";
const LEAD = "e0e0e0e0-0000-4000-8000-000000000013";
const PROPOSTA = "f0f0f0f0-0000-4000-8000-000000000014";
const IMOVEL = "a0a0a0a0-0000-4000-8000-000000000015";
const AGORA = new Date("2026-12-03T15:00:00.000Z");

function mundo(notif_email: boolean | null): BancoFalso {
  const banco = novoBanco({
    profiles: [{ id: DONO, email: "dono@teste.invalid", full_name: "Dono Teste", notif_email, notif_categorias_desligadas: null, is_teste: false, pausada_em: null }],
    contratos: [{ id: CONTRATO, lead_id: LEAD, proposta_id: PROPOSTA, created_at: "2026-12-03T12:00:00.000Z", property_id: IMOVEL, status: "ativo" }],
    cobrancas_fechamento: [],
    propostas: [{ id: PROPOSTA, numero: "ORC-1" }],
    leads: [{ id: LEAD, owner_id: DONO }],
    properties: [{ id: IMOVEL, title: "Apto Centro" }],
    avisos: [],
  });
  g.__e1161Admin = banco;
  g.__e1161Emails = [];
  g.__e1161Push = [];
  return banco;
}

test("R9 (fecho N14). a rotina real do contrato sem taxa dá UM sino ao dono (âncora + notify com a mesma refId)", async () => {
  for (const valor of [true, false, null]) {
    const banco = mundo(valor);
    const r = await avisarContratosSemTaxa(banco as never, AGORA);
    assert.equal(r.avisados, 1, `notif_email=${valor}: a rotina avisa o contrato`);
    const sinos = (banco.tabelas.avisos ?? []).filter((a) => a.usuario_id === DONO && a.evento === "contrato_sem_taxa");
    assert.equal(sinos.length, 1, `notif_email=${valor}: um sino só (a âncora e o notify juntam-se pela refId)`);
    assert.equal(sinos[0].ref_id, CONTRATO, "o sino é o do contrato");
    assert.deepEqual((g.__e1161Emails ?? []).map((e) => e.to), ["dono@teste.invalid"], `notif_email=${valor}: decisão, o e-mail sai`);
    // A segunda passagem da rotina não repete nada.
    const r2 = await avisarContratosSemTaxa(banco as never, AGORA);
    assert.equal(r2.avisados, 0);
    assert.equal((banco.tabelas.avisos ?? []).filter((a) => a.evento === "contrato_sem_taxa").length, 1);
  }
});

/*
  Fecho N20 (R12, E1260). A trava irmã (e1161-chamadores) procura nomes proibidos no ramo do sem efeito
  (notify|gravarAviso|avisar); um ajudante de nome neutro que chama o notify() passava. Aqui a lista é fechada: o ramo
  só pode ter as três instruções de hoje, e o ajudante revalidar() só pode revalidar caminhos.
*/
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

test("R12 (fecho N20). o ramo do sem efeito tem só as instruções de hoje (lista fechada) e o revalidar só revalida", () => {
  const src = fonteSemComentarios(readFileSync(new URL("../data/estadia-actions.ts", import.meta.url), "utf8"));
  const ramo = /if \(r === "sem_efeito"\) \{([\s\S]*?)\n    \}/.exec(src);
  assert.ok(ramo, "o ramo do sem efeito existe");
  const instrucoes = ramo![1].split(";").map((s) => s.replace(/\s+/g, " ").trim()).filter(Boolean);
  assert.deepEqual(instrucoes, ['revalidatePath("/admin/contratos/encerramentos")', "revalidar(pedido.contrato_id)", "return { ok: false, erro: MSG_PEDIDO_SEM_EFEITO }"]);
  const rev = /function revalidar\(contratoId: string\) \{([\s\S]*?)\n\}/.exec(src);
  assert.ok(rev, "o revalidar existe");
  const chamadas = [...rev![1].matchAll(/\b([A-Za-z_$][\w$]*)\(/g)].map((m) => m[1]).filter((n) => n !== "HREF_ESTADIA");
  assert.ok(chamadas.length > 0 && chamadas.every((n) => n === "revalidatePath"), `revalidar só chama revalidatePath: ${chamadas.join(", ")}`);
});

/*
  Fecho N21 (R13). A varredura irmã (e1161-chamadores) procura formas fixas (notif_email === false, notificacaoLigada(...),
  a coluna numa string de select); um chamador que lê d["notif_email"] de um select("*") e corta o e-mail de uma decisão
  passava. Aqui a lista é fechada: o nome notif_email só aparece no código (sem comentários) destes ficheiros, e o
  número de vezes de hoje. Um ficheiro novo, ou mais uma leitura, falha e obriga a nomear a exceção.
*/
import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const RAIZ_F = new URL("../../../", import.meta.url).pathname;
function produtoF(dir = join(RAIZ_F, "src")): string[] {
  const out: string[] = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) {
      if (!/harness/.test(n)) out.push(...produtoF(p));
    } else if (/\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n)) out.push(relative(RAIZ_F, p));
  }
  return out;
}

const ONDE_NOTIF_EMAIL: Record<string, number> = {
  "src/lib/notifications/index.ts": 3, // o tipo do perfil, a leitura única e a regra
  "src/lib/automacoes/regras.ts": 1, // só o tipo do parâmetro (a função não o lê)
  "src/lib/data/pedidos-actions.ts": 3, // getter e setter da preferência na tela
  "src/lib/data/buscas-salvas-actions.ts": 2, // a frase "o alerta vai por e-mail" na tela
  "src/lib/data/canais-actions.ts": 4, // getter e setter da preferência na tela
};

test("R13 (fecho N21). notif_email só aparece no código dos ficheiros nomeados, nas vezes de hoje", () => {
  const achados: Record<string, number> = {};
  for (const f of produtoF()) {
    const n = (fonteSemComentarios(readFileSync(join(RAIZ_F, f), "utf8")).match(/notif_email/g) ?? []).length;
    if (n) achados[f] = n;
  }
  assert.deepEqual(achados, ONDE_NOTIF_EMAIL);
});

/*
  Fecho N23 (R3). A trava irmã conta as leituras do perfil com uma pessoa COM nome; o caminho do nome que falta (perfil
  sem full_name → nome público do parceiro) podia voltar a ler o perfil sem ninguém ver. Aqui, sem nome: uma leitura só.
*/
const { notify } = await import("./index.ts");

test("R3 (fecho N23). perfil sem nome: o perfil lê-se uma vez só por chamada", async () => {
  const U = "b1b1b1b1-0000-4000-8000-000000000021";
  for (const ev of ["new_message", "visita_cancelada", "candidatura_nova", "parcela_lembrete"] as const) {
    for (const notif_email of [false, true, null]) {
      const banco = novoBanco({ profiles: [{ id: U, email: "sem.nome@teste.invalid", full_name: null, notif_email, notif_categorias_desligadas: null, is_teste: false }], parceiros: [], avisos: [] });
      g.__e1161Admin = banco;
      g.__e1161Emails = [];
      g.__e1161Push = [];
      await notify({ event: ev, email: "sem.nome@teste.invalid", userId: U, pushUrl: "/dashboard" });
      assert.equal(banco.leiturasDePerfil, 1, `${ev}, notif_email=${notif_email}: ${banco.leiturasDePerfil} leituras do perfil`);
    }
  }
});
