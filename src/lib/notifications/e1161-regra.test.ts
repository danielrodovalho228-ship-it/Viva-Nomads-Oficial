/*
  E1161 — as peças puras da regra única do interruptor do e-mail (ESPEC-E1161; julgamento do coordenador, ORDEM-DUET-1738).
   R1  emailTemInterruptor: decisão e segurança não têm; mensagens, lembretes, outros e sugestões têm; os avisos à equipe
       (só admin) têm — o interruptor do próprio admin;
   R2  as seis mudanças da matriz (D2, D3, D5, E1), com os canais de hoje; saem os comentários "decide-se no E1161";
   R7  (o ecrã e a matriz dizem o mesmo) a dica do interruptor "E-mail" é a do coordenador; cada nome que a dica dá como
       desligável tem interruptor na matriz, e cada nome que a dica dá como "chega sempre" não tem;
   a pausa da conta é outra regra: contaPausada (e podeReceber) não leem o interruptor do e-mail.
  Roda: node --test src/lib/notifications/e1161-regra.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as matriz from "../../config/matriz-notificacoes.ts";
import * as dica from "../../config/dica-email-notificacoes.ts";
import * as preferencias from "./preferencias.ts";
import { podeReceber } from "../automacoes/regras.ts";

const { MATRIZ_NOTIFICACOES, categoriaTemInterruptor } = matriz;
const emailTemInterruptor = (matriz as unknown as { emailTemInterruptor: (e: string) => boolean }).emailTemInterruptor;
type Linha = { categoria: matriz.CategoriaNotificacao; papeis: readonly string[]; canais: readonly string[] };
const LINHAS = Object.entries(MATRIZ_NOTIFICACOES as Record<string, Linha>);

test("R1. emailTemInterruptor: decisão e segurança não; mensagens, lembretes, outros e sugestões sim; equipe sim", () => {
  assert.equal(typeof emailTemInterruptor, "function");
  for (const [ev, l] of LINHAS) {
    const soEquipe = l.papeis.length > 0 && l.papeis.every((p) => p === "admin");
    assert.equal(emailTemInterruptor(ev), soEquipe || categoriaTemInterruptor(l.categoria), ev);
  }
  for (const ev of ["candidatura_nova", "contrato_cancelado", "parcela_lembrete", "manutencao_nova", "emergencia_chegada", "verification_ready"]) assert.equal(emailTemInterruptor(ev), false, ev);
  for (const ev of ["new_message", "checkin_lembrete", "visita_cancelada", "resumo_semanal", "documento_recebido", "chamado_equipe"]) assert.equal(emailTemInterruptor(ev), true, ev);
  assert.equal(emailTemInterruptor("evento_que_nao_existe"), false, "evento fora da matriz: o e-mail segue");
});

test("R1. aviso à equipe obedece ao interruptor do admin mesmo numa categoria sem interruptor (a linha da regra, não a sorte da categoria)", () => {
  const linha = (matriz as unknown as { linhaTemInterruptorDoEmail: (l: { categoria: string; papeis: readonly string[] }) => boolean }).linhaTemInterruptorDoEmail;
  assert.equal(typeof linha, "function");
  assert.equal(linha({ categoria: "decisao", papeis: ["admin"] }), true, "equipe numa decisão: o interruptor do admin vale");
  assert.equal(linha({ categoria: "seguranca", papeis: ["admin"] }), true, "equipe na segurança: o interruptor do admin vale");
  assert.equal(linha({ categoria: "decisao", papeis: ["admin", "dono"] }), false, "não é só da equipe: decisão chega sempre");
  assert.equal(linha({ categoria: "decisao", papeis: [] }), false, "sem papéis não é equipe");
});

test("R2. as seis mudanças da matriz (D2, D3, D5, E1), com os canais de hoje", () => {
  const esperado: Record<string, matriz.CategoriaNotificacao> = {
    new_lead: "outros",
    estadia_remarcada: "decisao",
    estadia_encerramento_pedido: "decisao",
    proposta_respondida: "decisao",
    proposta_aceita: "decisao",
    candidatura_aceita: "decisao",
  };
  const M = MATRIZ_NOTIFICACOES as Record<string, Linha>;
  for (const [ev, cat] of Object.entries(esperado)) {
    assert.equal(M[ev].categoria, cat, ev);
    assert.deepEqual([...M[ev].canais], ["central", "email"], `${ev}: os canais não mudam`);
  }
  assert.equal(M.candidatura_nova.categoria, "decisao", "a candidatura formal continua decisão (D2)");
  assert.equal(M.parcela_lembrete.categoria, "decisao", "D1: a parcela já é decisão");
  assert.equal(M.pre_aceite_prazo.categoria, "decisao", "D1: o pré-aceite já é decisão");
});

test("R2. saem os comentários 'decide-se no E1161' da matriz", () => {
  const src = readFileSync(new URL("../../config/matriz-notificacoes.ts", import.meta.url), "utf8");
  assert.doesNotMatch(src, /decide-se no E1161/);
});

/** A dica nomeia grupos de eventos; cada nome com eventos de exemplo da matriz. */
const DESLIGAVEIS: Record<string, readonly string[]> = {
  Mensagens: ["new_message", "chamado_respondido"],
  "perguntas de interessados": ["new_lead"],
  lembretes: ["checkin_lembrete", "visita_vespera"],
  "atualizações dos seus pedidos": ["pedido_confirmado", "pedido_encerrado", "pedido_moderado"],
};
const SEMPRE: Record<string, readonly string[]> = {
  Decisões: ["candidatura_nova", "proposta_recebida", "manutencao_nova", "candidatura_aceita"],
  contrato: ["contrato_cancelado", "contract_status", "estadia_remarcada", "estadia_encerramento_pedido"],
  pagamentos: ["parcela_lembrete", "caucao_devolucao_devida"],
  "avisos de segurança": ["emergencia_chegada", "verification_ready"],
};

test("R7. a dica do interruptor 'E-mail' é a do coordenador (PROPOSTA DE TEXTO aprovada na ORDEM-DUET-1738)", () => {
  assert.equal(
    dica.DICA_EMAIL,
    "Mensagens, perguntas de interessados, lembretes e atualizações dos seus pedidos. Decisões, contrato, pagamentos e avisos de segurança chegam sempre por e-mail. Ligado por padrão. Os avisos no app sempre aparecem.",
  );
});

test("R7. o ecrã e a matriz dizem o mesmo: os nomes desligáveis têm interruptor; os de 'chegam sempre', não", () => {
  assert.deepEqual(Object.keys(dica.NOMES_DA_DICA.desligaveis).sort(), Object.keys(DESLIGAVEIS).sort());
  assert.deepEqual(Object.keys(dica.NOMES_DA_DICA.sempre).sort(), Object.keys(SEMPRE).sort());
  for (const [nome, eventos] of Object.entries({ ...DESLIGAVEIS, ...(dica.NOMES_DA_DICA.desligaveis as Record<string, readonly string[]>) })) {
    assert.ok(dica.DICA_EMAIL.includes(nome), `a dica cita "${nome}"`);
    for (const ev of eventos) assert.equal(emailTemInterruptor(ev), true, `"${nome}" é desligável: ${ev} tem interruptor`);
  }
  for (const [nome, eventos] of Object.entries({ ...SEMPRE, ...(dica.NOMES_DA_DICA.sempre as Record<string, readonly string[]>) })) {
    assert.ok(dica.DICA_EMAIL.includes(nome), `a dica cita "${nome}"`);
    for (const ev of eventos) assert.equal(emailTemInterruptor(ev), false, `"${nome}" chega sempre: ${ev} sem interruptor`);
  }
});

test("R7. a tela usa a dica exportada (e não promete desligar a manutenção)", () => {
  // ASSERÇÃO ALTERADA (E1312): lia conta-secoes.tsx, cujo painel nenhuma rota montava (o E1310) e saiu. A tela que a rota
  // /dashboard/notificacoes monta tira a dica de CANAIS_AVISO (tela-notificacoes.ts); a e1312 prova o caminho até à rota.
  const tela = readFileSync(new URL("../conta/tela-notificacoes.ts", import.meta.url), "utf8");
  assert.match(tela, /texto: DICA_EMAIL/);
  assert.doesNotMatch(tela, /Manutenção, novos interessados/);
});

test("a pausa da conta é outra regra: contaPausada não lê o interruptor do e-mail", () => {
  const p = preferencias as unknown as { contaPausada?: (x: unknown) => boolean; recebeAvisoComum?: unknown };
  assert.equal(typeof p.contaPausada, "function");
  assert.equal(p.recebeAvisoComum, undefined, "recebeAvisoComum sai (misturava a pausa com o interruptor)");
  assert.equal(p.contaPausada!({ pausada_em: "2026-12-01T00:00:00Z", notif_email: true }), true);
  assert.equal(p.contaPausada!({ pausada_em: null, notif_email: false }), false, "e-mail desligado não é pausa");
  assert.equal(p.contaPausada!(null), false);
});

test("podeReceber (automações) fica só com a pausa: o interruptor do e-mail decide-se no notify()", () => {
  assert.equal(podeReceber({ email: "a@teste.invalid", notif_email: false, pausada_em: null }), true);
  assert.equal(podeReceber({ email: "a@teste.invalid", notif_email: null, pausada_em: "2026-12-01T00:00:00Z" }), false);
  assert.equal(podeReceber(null), false);
});
