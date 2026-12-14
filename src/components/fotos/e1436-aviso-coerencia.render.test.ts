/*
  E1436 — a etapa das fotos com o conjunto misturado: o AvisoCoerencia REAL nomeia as fotos suspeitas e pede a
  confirmação; o conjunto coerente não mostra nada; o confirmado mostra que o dono confirmou (sem o pedido). E as
  ligações: a etapa pede a conferência ao servidor e a confirmação vai para confirmarFotosDoMesmoImovel (registo em
  fotos_coerencia, quem e quando); a publicação (updateProperty) recusa o misturado sem confirmação, antes do aceite.
  Roda: node --test src/components/fotos/e1436-aviso-coerencia.render.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { register } from "node:module";
import { test } from "node:test";
import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

register("./e1436-harness/loader.mjs", import.meta.url);

const { AvisoCoerencia } = await import("./aviso-coerencia.tsx");
const ler = (p: string) => fonteSemComentarios(readFileSync(p, "utf8"));
const desenhar = (p: Parameters<typeof AvisoCoerencia>[0]) => renderToStaticMarkup(h(AvisoCoerencia, p));
const nada = () => undefined;

test("R1 — conjunto misturado: o aviso nomeia as fotos suspeitas e pede a confirmação do dono", () => {
  const html = desenhar({ veredito: { misturado: true, suspeitas: [3, 7] }, confirmadoEm: null, onConfirmar: nada });
  assert.match(html, /data-testid="aviso-coerencia"/);
  assert.match(html, /role="alert"/);
  assert.match(html, /data-suspeitas="3,7"/);
  // Asserção alterada (E1436 fatia central, 13/12: os textos do aviso e do botão são os do mockup e1436, Etapa 3).
  assert.match(html, /Algumas fotos parecem de outro imóvel\.<\/strong> As fotos 3 e 7 não parecem do mesmo imóvel das outras\./);
  assert.match(html, /data-testid="coerencia-confirmar"/);
  assert.match(html, /São deste imóvel/);
  assert.doesNotMatch(html, /coerencia-confirmada/);
  const comErro = desenhar({ veredito: { misturado: true, suspeitas: [3] }, confirmadoEm: null, onConfirmar: nada, erro: "Não foi possível registrar a sua confirmação. Tente novamente." });
  assert.match(comErro, /data-testid="coerencia-erro"[^>]*>Não foi possível registrar/);
});

test("R2 — conjunto coerente (ou sem veredito): nada muda na etapa", () => {
  assert.equal(desenhar({ veredito: { misturado: false, suspeitas: [] }, confirmadoEm: null, onConfirmar: nada }), "");
  assert.equal(desenhar({ veredito: null, confirmadoEm: null, onConfirmar: nada }), "");
  assert.equal(desenhar({ veredito: undefined, confirmadoEm: undefined, onConfirmar: nada }), "");
});

test("R3 — já confirmado: a etapa diz que o dono confirmou e não pede de novo", () => {
  const html = desenhar({ veredito: { misturado: true, suspeitas: [3, 7] }, confirmadoEm: "2026-12-11T10:00:00Z", onConfirmar: nada });
  assert.match(html, /data-testid="coerencia-confirmada"[^>]*>Você confirmou que todas as fotos são do mesmo imóvel\./);
  assert.doesNotMatch(html, /aviso-coerencia|coerencia-confirmar/);
});

test("L1 — a etapa das fotos pede a conferência e liga a confirmação ao registo no servidor", () => {
  const etapa = ler("src/app/(dashboard)/dashboard/imoveis/novo/etapa-fotos.tsx");
  assert.match(etapa, /conferirCoerenciaFotos\(imovelId, chaveFotos\.split\("\\n"\)\)/);
  assert.match(etapa, /const prontasParaCoerencia = !!imovelId && !envio\.enviando && iaFotosLiberada\(photos\.length\);/);
  assert.match(etapa, /coerencia\?\.chave === chaveFotos && coerencia\.r\.estado === "feita"/, "o veredito só vale para o conjunto julgado");
  assert.match(etapa, /confirmarFotosDoMesmoImovel\(imovelId, chaveFotos\.split\("\\n"\)\)/);
  assert.match(etapa, /<AvisoCoerencia veredito=\{coerenciaAtual\?\.veredito\} confirmadoEm=\{coerenciaAtual\?\.confirmadoEm\} onConfirmar=\{confirmarCoerencia\}/);
  const acoes = ler("src/lib/data/coerencia-actions.ts");
  assert.match(acoes, /^"use server";/);
  assert.match(acoes, /\.update\(\{ confirmado_em: new Date\(\)\.toISOString\(\), confirmado_por: c\.uid \}\)/, "a confirmação regista quem e quando");
  assert.match(acoes, /return data\?\.owner_id === user\.id \? \{ uid: user\.id, admin \} : null;/, "só o dono do anúncio");
  assert.match(acoes, /caminhoDaGaleria\(u, uid\)/, "só fotos da pasta do dono");
  assert.match(acoes, /const ligada = !integracoesSimuladas\(\) && !!process\.env\.ANTHROPIC_API_KEY && \(await deteccaoAtiva\(\)\);\n\s*if \(!ligada\) return \{ estado: "desligada" \};/);
});

test("L2 — publicar: o misturado sem confirmação é recusado com a explicação, antes do aceite da IA", () => {
  const a = ler("src/lib/data/actions.ts");
  const i = a.indexOf("const misturadas = await recusaDeCoerenciaDoAnuncio(createAdminClient(), id, user.id);");
  assert.ok(i > 0);
  assert.ok(i > a.indexOf("const falta = await faltaParaPublicar(supabase, user.id, id);"));
  assert.ok(i < a.indexOf("const semAceite = await exigirAceiteIa(supabase, id, input.aceiteIa, user.id);"));
  assert.ok(i > a.indexOf("await sincronizarFotos(supabase, id, user.id, input.photoUrls ?? []);"), "julga o conjunto já gravado do pedido");
  assert.match(a, /if \(misturadas\) return \{ ok: false, id, error: `\$\{misturadas\} Suas alterações foram salvas\.` \};/);
  // Decisão do Daniel (dúvida 3): a trava vale também ao guardar um anúncio já publicado. Fica direto no bloco do
  // publicar (asDraft === false), com profundidade 1 — nunca dentro do `if (antes?.status !== "active")` do aceite da IA.
  const bloco = a.lastIndexOf("if (input.asDraft === false) {", i);
  assert.ok(bloco > 0, "a trava está no bloco do publicar");
  const entre = a.slice(a.indexOf("{", bloco) + 1, i);
  const profundidade = (entre.match(/\{/g) ?? []).length - (entre.match(/\}/g) ?? []).length;
  assert.equal(profundidade, 0, "a trava não fica dentro de nenhum if do bloco do publicar (vale para o anúncio ativo)");
  const s = ler("src/lib/fotos/coerencia-servidor.ts");
  assert.match(s, /recusaCoerencia\(await lerCoerenciaGravada\(admin, propertyId, impressaoDoConjunto\(caminhos\.slice\(0, COERENCIA_MAX_FOTOS\)\)\)\)/);
  assert.match(s, /\.from\("property_photos"\)\.select\("url"\)\.eq\("property_id", propertyId\)\.order\("sort_order"\)/);
});

test("L3 — a 0391: a tabela do veredito e da confirmação, só leitura para o dono, com o aplicar e o rollback", () => {
  const m = readFileSync("supabase/migrations/0391_coerencia_das_fotos_e1436.sql", "utf8");
  const ap = readFileSync("supabase/producao/aplicar-0391.sql", "utf8");
  const rb = readFileSync("supabase/producao/rollback/0391_rollback.sql", "utf8");
  for (const sql of [m, ap]) {
    assert.match(sql, /create table if not exists public\.fotos_coerencia/);
    assert.match(sql, /primary key \(property_id, impressao\)/);
    assert.match(sql, /confirmado_em timestamptz,\n\s*confirmado_por uuid/);
    assert.match(sql, /revoke all on public\.fotos_coerencia from public, anon, authenticated;\ngrant select on public\.fotos_coerencia to authenticated;/);
    assert.doesNotMatch(sql, /grant (insert|update|delete)[^;]*to authenticated/);
  }
  assert.match(ap, /^begin;$/m);
  assert.match(ap, /^commit;$/m);
  assert.match(ap, /'20261211000391', '0391_coerencia_das_fotos_e1436'/);
  assert.match(rb, /drop table if exists public\.fotos_coerencia;/);
  assert.match(rb, /delete from supabase_migrations\.schema_migrations where version = '20261211000391';/);
});
