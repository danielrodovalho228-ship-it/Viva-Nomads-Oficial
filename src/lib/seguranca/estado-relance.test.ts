/*
  Segurança F1c — "Acesso e segurança": o estado de relance, no topo de Conta › Segurança. Três linhas que a Viva sabe
  ler hoje (e-mail confirmado, duas etapas, sessões abertas) e um título. As duas etapas são opcionais (cerca: sem código
  extra para entrar): "desligada" não é alerta. Só o e-mail por confirmar ou outra sessão aberta pedem atenção.
  Roda: node --test --experimental-strip-types src/lib/seguranca/estado-relance.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { estadoDeRelance, TITULO_RELANCE } from "./estado-relance.ts";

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
  assert.deepEqual(a.linhas[0], { chave: "email", rotulo: "E-mail", valor: "Por confirmar: use o link que enviamos", ok: false, href: null });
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
});

test("ER-5 a tela: no topo de Segurança, lê e-mail, fatores e sessões; âncoras das seções", () => {
  const c = ler("src/components/seguranca/estado-relance.tsx");
  assert.match(c, /data-testid="estado-relance"/);
  assert.match(c, /estadoDeRelance\(/);
  assert.match(c, /email_confirmed_at/);
  assert.match(c, /mfa\s*\.listFactors\(\)/);
  assert.match(c, /minhasSessoes\(\)/);
  assert.match(c, /data-testid=\{`relance-\$\{l\.chave\}`\}/);
  const p = ler("src/app/(dashboard)/dashboard/conta/seguranca/page.tsx");
  const i = p.indexOf("<EstadoDeRelance />");
  assert.ok(i > 0 && i < p.indexOf("<DuasEtapasPanel"), "o relance vem primeiro");
  assert.match(ler("src/components/seguranca/sessoes-aparelhos.tsx"), /<Panel id="sessoes" title=\{TEXTOS_SESSOES\.titulo\}/);
  assert.match(ler("src/components/seguranca/duas-etapas.tsx"), /id="duas-etapas"/);
});
