/*
  Central da equipe, fatia 4a (mockup central-equipe-sequencia-completa, tela 8 "Saúde e alertas", aprovado pelo Daniel
  em 12/12/2026): "O estado da casa, sem ser preciso ir procurar." / "Quando um alerta abre, ele fica aqui e no Início
  da Central até alguém o fechar com a resolução escrita."
   - a cópia noturna que falha abre um alerta (um por execução) pela abrir_alerta_central (0403);
   - fechar exige a resolução escrita (cerca 4): a tela, o servidor e o banco conferem; fica no registo de acções;
   - o observador da QA vê os alertas, não fecha;
   - o Início diz os alertas abertos e leva à Saúde e alertas.
  Roda: node --test src/lib/central/alertas-central.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import {
  TEXTO_SAUDE_CONTEXTO,
  TEXTO_ALERTAS_NOTA,
  validarResolucao,
  origemDaCopia,
  tituloDaCopiaFalhada,
  fraseDoErroDoAlerta,
} from "./alertas-central.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));

test("as frases do mockup", () => {
  assert.equal(TEXTO_SAUDE_CONTEXTO, "O estado da casa, sem ser preciso ir procurar.");
  assert.equal(TEXTO_ALERTAS_NOTA, "Quando um alerta abre, ele fica aqui e no Início da Central até alguém o fechar com a resolução escrita.");
});

test("a resolução: obrigatória, de 3 a 500, sem espaços nas pontas", () => {
  assert.deepEqual(validarResolucao(""), { ok: false, erro: "Escreva a resolução: o alerta só fecha com ela." });
  assert.deepEqual(validarResolucao("   "), { ok: false, erro: "Escreva a resolução: o alerta só fecha com ela." });
  assert.deepEqual(validarResolucao(null), { ok: false, erro: "Escreva a resolução: o alerta só fecha com ela." });
  assert.deepEqual(validarResolucao(" ok "), { ok: false, erro: "A resolução precisa de pelo menos 3 letras." });
  assert.deepEqual(validarResolucao("x".repeat(501)), { ok: false, erro: "A resolução cabe em 500 caracteres." });
  assert.deepEqual(validarResolucao("  Corrigi a limpeza antiga.  "), { ok: true, resolucao: "Corrigi a limpeza antiga." });
});

test("o alerta da cópia: uma origem por execução, o título com o dia de Brasília", () => {
  assert.equal(origemDaCopia("abc-1"), "backup_copia:abc-1");
  assert.equal(tituloDaCopiaFalhada("2026-12-11T05:10:00Z"), "A cópia de segurança de 11/12 falhou");
  assert.equal(tituloDaCopiaFalhada("2026-12-12T02:30:00Z"), "A cópia de segurança de 11/12 falhou");
});

test("o erro do banco em frase", () => {
  assert.equal(fraseDoErroDoAlerta({ code: "P0002" }), "Este alerta já foi fechado.");
  assert.equal(fraseDoErroDoAlerta({ code: "23514", message: "registo_acoes_equipe_motivo_chk" }), "Escreva a resolução: o alerta só fecha com ela.");
  assert.equal(fraseDoErroDoAlerta({ message: "outra" }), "Não foi possível fechar agora.");
});

test("a cópia que falha abre o alerta antes do aviso", () => {
  const f = ler("../notifications/alertas-operacionais.ts");
  const corpo = f.slice(f.indexOf("export async function verificarCopiaNoturna"), f.indexOf("export async function alertarFalhaDeEmail"));
  assert.match(corpo, /\.select\("id, ok, inicio, motivo"\)/);
  const abre = corpo.search(/admin\.rpc\("abrir_alerta_central", \{ p_origem: origemDaCopia\(ultima\.id\), p_tipo: "backup_copia", p_titulo: tituloDaCopiaFalhada\(ultima\.inicio\), p_detalhe: ultima\.motivo \}\)/);
  const avisa = corpo.indexOf('alertarEquipe("alerta_backup_falhou"');
  assert.ok(abre >= 0, "abre o alerta da Central");
  assert.ok(avisa > abre, "o alerta da Central abre antes do aviso");
});

test("a acção: admin com 2FA, sem o observador, a resolução validada, pela função, com quem fecha", () => {
  const f = ler("../data/alertas-central-actions.ts");
  assert.match(f, /^"use server";/);
  const corpo = f.slice(f.indexOf("export async function fecharAlertaCentral"));
  const ordem = ["ehAdmin(", "recusaObservador(", "validarResolucao(", 'rpc("fechar_alerta_central", { p_autor: user.id, p_alerta: alertaId, p_resolucao: v.resolucao })'].map((t) => corpo.indexOf(t));
  for (const i of ordem) assert.ok(i >= 0, String(ordem));
  assert.deepEqual([...ordem].sort((a, b) => a - b), ordem, "admin, observador, resolução, função — nesta ordem");
  assert.match(corpo, /revalidatePath\("\/admin"\)/);
  assert.match(corpo, /revalidatePath\("\/admin\/sistema"\)/);
  assert.doesNotMatch(corpo, /\.from\("alertas_central"\)\.update/);
});

test("a Saúde: o contexto, os alertas abertos, a nota; o formulário só para quem fecha", () => {
  const p = ler("../../app/(dashboard)/admin/sistema/page.tsx");
  assert.match(p, /<section[^>]*id="alertas"[^>]*data-testid="saude-alertas"/);
  assert.match(p, /data-testid="saude-contexto"[\s\S]*?\{TEXTO_SAUDE_CONTEXTO\}/);
  assert.match(p, /lerAlertasAbertos\(/);
  const c = ler("../../app/(dashboard)/admin/sistema/alertas-central.tsx");
  for (const id of ["alerta-aberto", "alerta-titulo", "alerta-resolucao", "alerta-fechar", "alerta-erro", "alerta-feito", "saude-alertas-nota", "saude-sem-alertas"]) assert.ok(c.includes(`data-testid="${id}"`), id);
  assert.match(c, /podeFechar \?/);
  assert.match(c, /validarResolucao\(/);
  assert.match(c, /fecharAlertaCentral\(/);
  const s = ler("./alertas-servidor.ts");
  assert.match(s, /\.from\("alertas_central"\)\s*\.select\("id, titulo, detalhe, aberto_em"\)\s*\.is\("fechado_em", null\)/);
});

test("o Início: os alertas abertos da Central, com o link para a Saúde e alertas", () => {
  const p = ler("../../app/(dashboard)/admin/page.tsx");
  assert.match(p, /contarAlertasAbertos\(admin\)/);
  assert.match(p, /\{textoDoAlerta\(abertos\) && \(/);
  assert.doesNotMatch(p, /textoDoAlerta\(alertas\)/, "a linha do Início segue os alertas abertos, não o backup vermelho");
  assert.match(p, /href="\/admin\/sistema#alertas"/);
});
