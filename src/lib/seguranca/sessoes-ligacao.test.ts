/*
  Segurança F1b — a ligação: a migração 0417 (funções sobre auth.sessions só da própria pessoa), as actions, a tela.
  Roda: node --test --experimental-strip-types src/lib/seguranca/sessoes-ligacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const MIG = "supabase/migrations/0417_sessoes_da_conta_seguranca.sql";
const APL = "supabase/producao/aplicar-0417.sql";
const RB = "supabase/producao/rollback/0417_rollback.sql";

test("SL-1 a migração: duas funções security definer, search_path vazio, só auth.uid(), nunca o IP", () => {
  for (const f of [MIG, APL]) {
    const m = ler(f);
    assert.match(m, /create or replace function public\.minhas_sessoes\(\)/, f);
    assert.match(m, /create or replace function public\.fechar_minha_sessao\(p_id uuid\)/, f);
    assert.equal((m.match(/security definer/g) ?? []).length, 2, f);
    assert.equal((m.match(/set search_path = ''/g) ?? []).length, 2, f);
    assert.match(m, /from auth\.sessions s\s+where s\.user_id = auth\.uid\(\)/, f);
    assert.match(m, /delete from auth\.sessions s\s+where s\.id = p_id\s+and s\.user_id = auth\.uid\(\)/, f);
    // A sessão deste aparelho não se fecha por aqui (para isso há o Sair).
    assert.match(m, /and s\.id is distinct from \(auth\.jwt\(\) ->> 'session_id'\)::uuid/, f);
    assert.doesNotMatch(m, /s\.ip\b/, f);
    // Sem direito em auth.sessions, a migração para (não cria funções que falham).
    assert.match(m, /has_table_privilege\(current_user, 'auth\.sessions', 'delete'\)[\s\S]*?raise exception/, f);
    assert.ok(m.indexOf("has_table_privilege") < m.indexOf("create or replace function"), f);
    assert.match(m, /revoke all on function public\.minhas_sessoes\(\) from public, anon;/, f);
    assert.match(m, /revoke all on function public\.fechar_minha_sessao\(uuid\) from public, anon;/, f);
    assert.match(m, /grant execute on function public\.minhas_sessoes\(\) to authenticated;/, f);
    assert.match(m, /grant execute on function public\.fechar_minha_sessao\(uuid\) to authenticated;/, f);
  }
});

test("SL-2 aplicar e rollback no padrão da casa", () => {
  const a = ler(APL);
  assert.match(a, /^-- [\s\S]*?\nbegin;\n/);
  assert.match(a, /\ncommit;\n$/);
  assert.match(a, /select '20261212000417', '0417_sessoes_da_conta_seguranca'\nwhere not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000417'\);/);
  assert.ok(existsSync(new URL(`../../../${RB}`, import.meta.url)));
  const r = ler(RB);
  assert.match(r, /drop function if exists public\.minhas_sessoes\(\);/);
  assert.match(r, /drop function if exists public\.fechar_minha_sessao\(uuid\);/);
  assert.match(r, /delete from supabase_migrations\.schema_migrations where version = '20261212000417';/);
});

test("SL-3 as actions: pela sessão (nunca admin), id validado, Não fui eu manda trocar a senha", () => {
  const a = ler("src/lib/data/sessoes-actions.ts");
  assert.match(a, /^"use server";/);
  assert.doesNotMatch(a, /createAdminClient|service_role/);
  assert.match(a, /\.rpc\("minhas_sessoes"\)/);
  assert.match(a, /\.rpc\("fechar_minha_sessao", \{ p_id: id \}\)/);
  assert.match(a, /if \(!UUID\.test\(id\)\) return \{ ok: false, erro: MSG_FECHAR_FALHOU \};/);
  // Asserção alterada (cura #4720): a action devolve o resultado da trava, e a tela compõe o aviso só com o que se
  // confirmou — "Fechamos essa sessão." + o resultado do signOut das outras + "Troque a senha agora…".
  assert.match(a, /return \{ ok: true, trava \};/);
  const c = ler("src/components/seguranca/sessoes-aparelhos.tsx");
  assert.match(c, /`\$\{FRASES_NAO_FUI_EU\.essaSessao\} \$\{avisoDepoisDoNaoFuiEu\(\{ outrasFechadas, trava: r\.trava \}\)\}`/);
});

test("SL-4 a tela: lista ordenada, Fechar e Não fui eu só nas outras, link para trocar a senha", () => {
  const c = ler("src/components/seguranca/sessoes-aparelhos.tsx");
  assert.match(c, /ordenarSessoes\(/);
  assert.match(c, /data-testid="sessoes-aparelhos"/);
  assert.match(c, /\{!x\.atual && \(/);
  assert.match(c, /data-testid=\{`sessao-fechar-\$\{x\.id\}`\}/);
  assert.match(c, /data-testid=\{`sessao-nao-fui-eu-\$\{x\.id\}`\}/);
  assert.match(c, /fecharSessao\(\{ id, naoFuiEu \}\)/);
  assert.match(c, /\{TEXTOS_SESSOES\.limite\}/);
  assert.match(c, /href="#trocar-senha"/);
  assert.match(ler("src/components/account/conta-secoes.tsx"), /<Panel id="trocar-senha" title="Alterar senha"/);
  const p = ler("src/app/(dashboard)/dashboard/conta/seguranca/page.tsx");
  assert.match(p, /<SessoesAparelhos \/>/);
  assert.ok(p.indexOf("<SessoesAparelhos />") < p.indexOf("<FecharOutrasSessoes />") || !p.includes("<FecharOutrasSessoes />"));
});

// Pista 3 (#4716, M7 e M6): a função só diz true quando apagou exatamente a linha; a lista não mostra sessões vencidas.
test("SL-5 o SQL: fechar só devolve true com uma linha apagada; a lista sem sessões vencidas", () => {
  for (const f of [MIG, APL]) {
    const m = ler(f);
    const corpo = m.slice(m.indexOf("create or replace function public.fechar_minha_sessao"));
    const fim = corpo.slice(0, corpo.indexOf("$$;", corpo.indexOf("as $$") + 5));
    assert.match(fim, /get diagnostics n = row_count;\s*return n = 1;/, f);
    assert.doesNotMatch(fim, /return true;/, f);
    assert.equal((fim.match(/return /g) ?? []).length, 2, `${f}: só o false sem pessoa e o n = 1`);
    const lista = m.slice(m.indexOf("create or replace function public.minhas_sessoes"));
    assert.match(lista.slice(0, lista.indexOf("$$;", lista.indexOf("as $$") + 5)), /and \(s\.not_after is null or s\.not_after > now\(\)\)/, f);
  }
});

// Pista 3 (#4716, A2, A4, A5): as actions passam pelas decisões puras (sessoes.ts, SA-6 e SA-7).
test("SL-6 as actions usam fechoConfirmado e sessoesDaResposta", () => {
  const a = ler("src/lib/data/sessoes-actions.ts");
  assert.match(a, /if \(!fechoConfirmado\(await supabase\.rpc\("fechar_minha_sessao", \{ p_id: id \}\)\)\) return \{ ok: false, erro: MSG_FECHAR_FALHOU \};/);
  assert.match(a, /const sessoes = sessoesDaResposta\(data\);/);
  assert.match(a, /if \(error \|\| !sessoes\) return \{ ok: false \};/);
});
