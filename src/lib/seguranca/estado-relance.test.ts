/*
  Segurança F1c — "Acesso e segurança": o estado de relance, no topo de Conta › Segurança. Três linhas que a Viva sabe
  ler hoje (e-mail confirmado, duas etapas, sessões abertas) e um título. As duas etapas são opcionais (cerca: sem código
  extra para entrar): "desligada" não é alerta. Só o e-mail por confirmar ou outra sessão aberta pedem atenção.
  Roda: node --test --experimental-strip-types src/lib/seguranca/estado-relance.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { estadoDeRelance, TITULO_RELANCE, emailConfirmadoDe, duasEtapasDe, outrasSessoesDe } from "./estado-relance.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("ER-1 tudo em ordem: e-mail confirmado e só este aparelho — com ou sem duas etapas", () => {
  for (const duasEtapas of [true, false]) {
    const e = estadoDeRelance({ emailOk: true, duasEtapas, outrasSessoes: 0 });
    assert.equal(e.nivel, "ok");
    assert.equal(e.titulo, "Tudo em ordem na sua conta");
  }
  assert.equal(TITULO_RELANCE, "Acesso e segurança");
});

test("ER-2 as linhas: valor dito, ok marcado e o caminho de cada uma", () => {
  const e = estadoDeRelance({ emailOk: true, duasEtapas: false, outrasSessoes: 2 });
  assert.deepEqual(e.linhas, [
    { chave: "email", rotulo: "E-mail", valor: "Confirmado", ok: true, href: null },
    { chave: "duas_etapas", rotulo: "Verificação em duas etapas", valor: "Desligada (opcional)", ok: true, href: "#duas-etapas" },
    { chave: "sessoes", rotulo: "Sessões abertas", valor: "Este e mais 2 aparelhos", ok: false, href: "#sessoes" },
  ]);
  assert.equal(estadoDeRelance({ emailOk: true, duasEtapas: true, outrasSessoes: 1 }).linhas[2].valor, "Este e mais 1 aparelho");
  assert.equal(estadoDeRelance({ emailOk: true, duasEtapas: true, outrasSessoes: 0 }).linhas[2].valor, "Só este aparelho");
  assert.equal(estadoDeRelance({ emailOk: true, duasEtapas: true, outrasSessoes: 0 }).linhas[1].valor, "Ativa");
});

test("ER-3 pedem atenção: e-mail por confirmar (primeiro) ou outra sessão aberta", () => {
  const a = estadoDeRelance({ emailOk: false, duasEtapas: true, outrasSessoes: 3 });
  assert.equal(a.nivel, "atencao");
  assert.equal(a.titulo, "Confirme seu e-mail");
  // Asserção alterada (Pista 3, #4717): não há link de confirmação a prometer; o código de entrada confirma o e-mail.
  assert.deepEqual(a.linhas[0], { chave: "email", rotulo: "E-mail", valor: "Por confirmar: entre com o código que chega no seu e-mail", ok: false, href: null });
  const s = estadoDeRelance({ emailOk: true, duasEtapas: true, outrasSessoes: 1 });
  assert.equal(s.nivel, "atencao");
  assert.equal(s.titulo, "Confira as outras sessões abertas");
});

test("ER-4 sem leitura, não afirma: a linha diz que não foi possível ler e não conta como ok nem como alerta", () => {
  const e = estadoDeRelance({ emailOk: true, duasEtapas: null, outrasSessoes: null });
  assert.equal(e.linhas[1].valor, "Não foi possível ler agora");
  assert.equal(e.linhas[2].valor, "Não foi possível ler agora");
  assert.equal(e.linhas[1].ok, null);
  assert.equal(e.linhas[2].ok, null);
  assert.equal(e.nivel, "ok");
  // Pista 3 (#4717): sem ler tudo, o título não diz "Tudo em ordem".
  assert.equal(e.titulo, "Não foi possível ler tudo agora");
  assert.equal(estadoDeRelance({ emailOk: true, duasEtapas: null, outrasSessoes: 0 }).titulo, "Não foi possível ler tudo agora");
});

// Pista 3 (#4717): o e-mail sem leitura não afirma "Confirme seu e-mail".
test("ER-6 o e-mail sem leitura: não foi possível ler, sem nível de atenção", () => {
  const e = estadoDeRelance({ emailOk: null, duasEtapas: true, outrasSessoes: 0 });
  assert.deepEqual(e.linhas[0], { chave: "email", rotulo: "E-mail", valor: "Não foi possível ler agora", ok: null, href: null });
  assert.equal(e.nivel, "ok");
  assert.notEqual(e.titulo, "Confirme seu e-mail");
  assert.equal(e.titulo, "Não foi possível ler tudo agora");
  // E as outras sessões continuam a pedir atenção.
  assert.equal(estadoDeRelance({ emailOk: null, duasEtapas: true, outrasSessoes: 1 }).titulo, "Confira as outras sessões abertas");
});

// Pista 3 (#4717, C1–C3): as três leituras, puras.
test("ER-7 as leituras: o e-mail, as duas etapas só verificadas, e as sessões sem contar este aparelho", () => {
  const ok = <T,>(value: T) => ({ status: "fulfilled" as const, value });
  const falhou = { status: "rejected" as const, reason: new Error("rede") };
  assert.equal(emailConfirmadoDe(ok({ data: { user: { email_confirmed_at: "2026-12-01" } }, error: null })), true);
  assert.equal(emailConfirmadoDe(ok({ data: { user: { email_confirmed_at: null } }, error: null })), false);
  assert.equal(emailConfirmadoDe(ok({ data: { user: null }, error: { message: "x" } })), null, "erro do getUser");
  assert.equal(emailConfirmadoDe(ok({ data: { user: null }, error: null })), null, "sem pessoa");
  assert.equal(emailConfirmadoDe(falhou), null);
  assert.equal(duasEtapasDe(ok({ data: { totp: [{ status: "verified" }] }, error: null })), true);
  assert.equal(duasEtapasDe(ok({ data: { totp: [{ status: "unverified" }] }, error: null })), false, "fator não verificado não conta");
  assert.equal(duasEtapasDe(ok({ data: { totp: [] }, error: null })), false);
  assert.equal(duasEtapasDe(ok({ data: null, error: { message: "x" } })), null, "erro do listFactors");
  assert.equal(duasEtapasDe(falhou), null);
  const sess = (atual: boolean) => ({ id: "x", criadaEm: "", ultimaAtividade: null, userAgent: null, atual });
  assert.equal(outrasSessoesDe(ok({ ok: true as const, sessoes: [sess(true), sess(false)] })), 1, "este aparelho não conta");
  assert.equal(outrasSessoesDe(ok({ ok: true as const, sessoes: [sess(true)] })), 0);
  assert.equal(outrasSessoesDe(ok({ ok: false as const })), null);
  assert.equal(outrasSessoesDe(falhou), null);
});

test("ER-8 a tela usa as três leituras puras", () => {
  const c = ler("src/components/seguranca/estado-relance.tsx");
  assert.match(c, /setEntrada\(\{ emailOk: emailConfirmadoDe\(u\), duasEtapas: duasEtapasDe\(f\), outrasSessoes: outrasSessoesDe\(s\) \}\);/);
});

test("ER-5 a tela: no topo de Segurança, lê e-mail, fatores e sessões; âncoras das seções", () => {
  const c = ler("src/components/seguranca/estado-relance.tsx");
  assert.match(c, /data-testid="estado-relance"/);
  assert.match(c, /estadoDeRelance\(/);
  // Asserção alterada (Pista 3, #4717): o email_confirmed_at é lido em emailConfirmadoDe (estado-relance.ts, ER-7).
  assert.match(ler("src/lib/seguranca/estado-relance.ts"), /email_confirmed_at/);
  assert.match(c, /mfa\s*\.listFactors\(\)/);
  assert.match(c, /minhasSessoes\(\)/);
  assert.match(c, /data-testid=\{`relance-\$\{l\.chave\}`\}/);
  const p = ler("src/app/(dashboard)/dashboard/conta/seguranca/page.tsx");
  const i = p.indexOf("<EstadoDeRelance />");
  assert.ok(i > 0 && i < p.indexOf("<DuasEtapasPanel"), "o relance vem primeiro");
  assert.match(ler("src/components/seguranca/sessoes-aparelhos.tsx"), /<Panel id="sessoes" title=\{TEXTOS_SESSOES\.titulo\}/);
  assert.match(ler("src/components/seguranca/duas-etapas.tsx"), /id="duas-etapas"/);
});
