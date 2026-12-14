/*
  Segurança F2c — o alerta de aparelho novo e o caminho "Não fui eu".
  Entrada num aparelho que a conta nunca usou → alerta (e-mail + Conta › Segurança) com "Fui eu" / "Não fui eu".
  O primeiro aparelho da conta não alerta (não há com que comparar). "Não fui eu" (no alerta ou na lista de sessões):
  as outras sessões fecham e as ações de dinheiro param até a identidade ser confirmada outra vez — um laudo confirmado
  DEPOIS da trava. A conferência antiga da equipe não destrava (já existia antes).
  Roda: node --test --experimental-strip-types src/lib/seguranca/aparelho-novo.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MSG_DINHEIRO_PARADO, TEXTOS_ALERTA, decidirEntrada, emailAparelhoNovo, travaAtiva } from "./aparelho-novo.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("AN-1 a entrada: primeiro aparelho não alerta; aparelho conhecido não alerta; aparelho novo alerta", () => {
  assert.equal(decidirEntrada([], "Chrome no Windows"), "primeiro");
  assert.equal(decidirEntrada(["Chrome no Windows"], "Chrome no Windows"), "conhecido");
  assert.equal(decidirEntrada(["Chrome no Windows"], "Safari no iPhone"), "novo");
  assert.equal(decidirEntrada(["Chrome no Windows", "Safari no iPhone"], "Safari no iPhone"), "conhecido");
});

test("AN-2 a trava: sem trava, livre; com trava, parada até um laudo confirmado DEPOIS dela", () => {
  const desde = "2026-12-12T10:00:00Z";
  assert.equal(travaAtiva(null, null), false);
  assert.equal(travaAtiva({ desde }, null), true);
  assert.equal(travaAtiva({ desde }, { criadoEm: "2026-12-01T00:00:00Z", confirmada: true }), true, "laudo antigo não destrava");
  assert.equal(travaAtiva({ desde }, { criadoEm: "2026-12-12T11:00:00Z", confirmada: false }), true, "laudo novo sem confirmação não destrava");
  assert.equal(travaAtiva({ desde }, { criadoEm: "2026-12-12T11:00:00Z", confirmada: true }), false);
  assert.equal(travaAtiva({ desde }, { criadoEm: desde, confirmada: true }), true, "no mesmo instante, não");
});

test("AN-3 os textos: o alerta, o e-mail e o que acontece no Não fui eu", () => {
  assert.equal(TEXTOS_ALERTA.titulo, "Entrada nova na sua conta");
  assert.equal(TEXTOS_ALERTA.fuiEu, "Fui eu");
  assert.equal(TEXTOS_ALERTA.naoFuiEu, "Não fui eu");
  // Cura #4720 (decisão do Daniel, opção a): o aviso do Não fui eu é composto do que se confirmou
  // (avisoDepoisDoNaoFuiEu, trava-desligada.test.ts) e nenhum texto promete a trava "até a identidade".
  assert.equal("depoisNaoFuiEu" in TEXTOS_ALERTA, false);
  assert.match(MSG_DINHEIRO_PARADO, /parad/);
  assert.doesNotMatch(MSG_DINHEIRO_PARADO, /identidade/);
  const e = emailAparelhoNovo("Safari no iPhone", "12/12/2026 às 10:00");
  assert.equal(e.assunto, "Entrada nova na sua conta da Viva Nomads");
  assert.match(e.texto, /Safari no iPhone/);
  assert.match(e.texto, /12\/12\/2026 às 10:00/);
  assert.match(e.texto, /Conta › Segurança/);
  // A Viva nunca pede o código por e-mail: o aviso não traz link para entrar nem pede código.
  assert.doesNotMatch(e.texto, /código|senha atual|clique aqui para entrar/i);
});

test("AN-4 a migração 0419: três tabelas, a sessão só lê as suas; escrever, só pelo servidor", () => {
  for (const f of ["supabase/migrations/0419_aparelho_novo_e_trava_dinheiro.sql", "supabase/producao/aplicar-0419.sql"]) {
    const m = ler(f);
    for (const t of ["aparelhos_conhecidos", "alertas_aparelho", "travas_dinheiro"]) {
      assert.match(m, new RegExp(`create table if not exists public\\.${t} \\(`), `${f} ${t}`);
      assert.match(m, new RegExp(`alter table public\\.${t} enable row level security;`), `${f} ${t}`);
      assert.match(m, new RegExp(`revoke all on public\\.${t} from anon, authenticated;`), `${f} ${t}`);
      assert.match(m, new RegExp(`grant select on public\\.${t} to authenticated;`), `${f} ${t}`);
      assert.match(m, new RegExp(`create policy ${t}_dono_le on public\\.${t} for select to authenticated using \\(user_id = auth\\.uid\\(\\)\\);`), `${f} ${t}`);
    }
    assert.match(m, /unique \(user_id, sessao_id\)/, f);
    assert.match(m, /check \(resposta in \('fui_eu', 'nao_fui_eu'\)\)/, f);
  }
  const a = ler("supabase/producao/aplicar-0419.sql");
  assert.match(a, /\nbegin;\n[\s\S]*\ncommit;\n$/);
  assert.match(a, /select '20261212000419', '0419_aparelho_novo_e_trava_dinheiro'\nwhere not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000419'\);/);
  const r = ler("supabase/producao/rollback/0419_rollback.sql");
  for (const t of ["travas_dinheiro", "alertas_aparelho", "aparelhos_conhecidos"]) assert.match(r, new RegExp(`drop table if exists public\\.${t};`));
  assert.match(r, /delete from supabase_migrations\.schema_migrations where version = '20261212000419';/);
});

test("AN-5 o servidor: a entrada lê a sessão atual, decide e alerta só no aparelho novo; e-mail só no alerta", () => {
  const s = ler("src/lib/data/aparelho-novo-actions.ts");
  assert.match(s, /^"use server";/);
  assert.match(s, /export async function registrarEntrada\(\)/);
  assert.match(s, /\.rpc\("minhas_sessoes"\)/);
  // Asserção alterada (remordida da Pista 3, #4720): a decisão e o alerta moram em registrar-entrada-servidor.ts (as rotas
  // de login também o chamam); a ação só acha a sessão atual e delega, com o aparelho do pedido.
  assert.match(s, /registrarEntradaDe\(/);
  const nucleo = ler("src/lib/seguranca/registrar-entrada-servidor.ts");
  assert.match(nucleo, /decidirEntrada\(/);
  const novo = nucleo.slice(nucleo.indexOf('if (decisao === "novo")'));
  assert.ok(nucleo.includes('if (decisao === "novo")'));
  assert.match(novo, /from\("alertas_aparelho"\)\s*\.upsert\(/);
  assert.match(novo, /onConflict: "user_id,sessao_id", ignoreDuplicates: true/);
  assert.match(novo, /emailAparelhoNovo\(/);
  assert.match(s, /export async function responderAlerta\(\{ id, resposta \}/);
  assert.match(s, /export async function minhaTravaDeDinheiro\(\)/);
});

test("AN-6 o Não fui eu: marca o alerta, fecha a sessão do alerta e trava o dinheiro; o Fui eu só marca", () => {
  const s = ler("src/lib/data/aparelho-novo-actions.ts");
  const r = s.slice(s.indexOf("export async function responderAlerta"));
  const corpo = r.slice(0, r.indexOf("\n}\n"));
  assert.match(corpo, /\.eq\("user_id", eu\.id\)/);
  assert.match(corpo, /\.is\("resposta", null\)/);
  // Cura #4720: o resultado da trava ("travado" | "desligada" | "falhou") decide; só "falhou" recusa.
  assert.match(corpo, /if \(resposta === "nao_fui_eu"\) \{[\s\S]*?const trava = await travarDinheiro\(admin, eu\.id, id\);\s*if \(trava === "falhou"\) return \{ ok: false[\s\S]*?\.rpc\("fechar_minha_sessao", \{ p_id: alerta\.sessao_id \}\)/);
  // A lista de sessões (F1b) usa o mesmo caminho.
  const f1 = ler("src/lib/data/sessoes-actions.ts");
  assert.match(f1, /const trava = naoFuiEu \? await travarDinheiroDaSessao\(uid\) : null;/);
});

test("AN-7 as ações de dinheiro recusam com a trava ativa, antes do código", () => {
  const casos: [string, string][] = [
    ["src/lib/data/recebimento-actions.ts", "salvarChavePix"],
    ["src/lib/data/recebimento-actions.ts", "removerChavePix"],
    ["src/lib/data/perfil-actions.ts", "salvarMeuDocumento"],
    ["src/lib/data/perfil-actions.ts", "salvarMinhaNotaLocacao"],
  ];
  for (const [f, nome] of casos) {
    const a = ler(f);
    const x = a.slice(a.indexOf(`export async function ${nome}(`));
    const corpo = x.slice(0, x.indexOf("\n}\n"));
    const iT = corpo.indexOf("if (await dinheiroTravado(user.id)) return { ok: false, error: MSG_DINHEIRO_PARADO };");
    // Depois da cura #4719 a guarda do código é exigirCodigoDinheiro(…, codigoConfere).
    const iC = corpo.indexOf("exigirCodigoDinheiro(");
    assert.ok(iT > 0 && iC > iT, `${nome}: trava antes do código`);
  }
  // E o código nem é enviado com a trava ativa.
  const e = ler("src/lib/data/confirmacao-dinheiro-actions.ts");
  assert.match(e, /if \(await dinheiroTravado\(eu\.id\)\) return \{ ok: false, erro: MSG_DINHEIRO_PARADO \};/);
});

test("AN-8 as telas: o alerta em Segurança e a entrada registrada no login", () => {
  const c = ler("src/components/seguranca/alertas-aparelho.tsx");
  assert.match(c, /data-testid="alertas-aparelho"/);
  assert.match(c, /responderAlerta\(\{ id, resposta \}\)/);
  assert.match(c, /data-testid=\{`alerta-fui-eu-\$\{a\.id\}`\}/);
  assert.match(c, /data-testid=\{`alerta-nao-fui-eu-\$\{a\.id\}`\}/);
  // Depois do Não fui eu: as outras sessões fecham neste navegador também (scope others), e o resultado é lido.
  // Asserção alterada (cura #4720): pelo fecharAsOutras (aparelho-novo.ts), que devolve false no erro.
  assert.match(c, /fecharAsOutras\(\(o\) => sb\.auth\.signOut\(o\)\)/);
  assert.match(c, /data-testid="dinheiro-parado"/);
  const p = ler("src/app/(dashboard)/dashboard/conta/seguranca/page.tsx");
  assert.ok(p.indexOf("<AlertasAparelho />") > 0 && p.indexOf("<AlertasAparelho />") < p.indexOf("<EstadoDeRelance />"));
  const ap = ler("src/components/auth-provider.tsx");
  // Asserção alterada (cura do lab-critico do #4714): o login segue a registar, mas uma vez por sessão — o SIGNED_IN
  // também chega quando a sessão é restaurada (cada página); a regra mora em entrada-uma-vez.ts (EU-1 a EU-4).
  assert.match(ap, /if \(event === "SIGNED_IN"\) \{[\s\S]{0,700}if \(entradaPorRegistar\(sid, ultima\)\) \{[\s\S]{0,400}void registrarEntrada\(\)\.catch\(\(\) => undefined\);/);
});
