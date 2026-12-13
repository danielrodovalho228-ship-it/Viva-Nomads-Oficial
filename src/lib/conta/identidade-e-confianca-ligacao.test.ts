// Minha conta F2: a ligação da tela "Identidade e confiança".
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");

test("ICL-1 a leitura do servidor: as duas fontes da identidade, os contactos e o LinkedIn; falha não inventa estado", () => {
  const a = ler("src/lib/data/minha-conta-actions.ts");
  const i = a.indexOf("export async function identidadeEConfianca(");
  assert.ok(i >= 0);
  const f = a.slice(i, a.indexOf("\n}\n", i));
  assert.match(f, /estadoIdentidade\(admin, user\.id\)\.catch\(\(\) => null\)/);
  assert.match(f, /situacaoIdentidadeDoServidor\(admin, user\.id\)\.catch\(\(\) => null\)/);
  assert.match(f, /getTelefoneEstado\(\)\.catch\(\(\) => null\)/);
  assert.match(f, /emailVerificado: Boolean\(user\.email_confirmed_at\)/);
  assert.match(f, /telefoneVerificado: telefone \? telefone\.verificado : null,/);
  assert.match(f, /meuLinkedin\(\)\.catch\(\(\) => null\)/);
});

test("ICL-2 a página: a tela pelo estado, o cartão, os contactos, os selos opcionais e o rodapé", () => {
  const p = ler("src/app/(dashboard)/dashboard/conta/identidade/page.tsx");
  assert.match(p, /const tela = telaDaIdentidade\(d\?\.estado \?\? null, d\?\.situacao \?\? null\);/);
  assert.match(p, /data-testid="identidade-confianca"/);
  assert.match(p, /data-tela=\{tela\}/);
  assert.match(p, /data-testid="identidade-cartao"/);
  assert.match(p, /data-testid="identidade-contato"/);
  assert.match(p, /\{c\.acao && \(/);
  assert.match(p, /data-testid="identidade-confirmar"/);
  assert.match(p, /\{c\.falarComAViva && /);
  assert.match(p, /\{d\?\.linkedin\?\.ativo && \(/);
  assert.match(p, /\{TEXTO_SO_O_RESULTADO\}/);
});

test("ICL-3 a porta no menu da conta", () => {
  const m = ler("src/components/account/conta-menu.tsx");
  assert.match(m, /ITEM_IDENTIDADE/);
});

test("ICL-4 a ação vem da fonte única: a página passa o estado inteiro (com a ação) ao conteúdo da tela", () => {
  const p = ler("src/app/(dashboard)/dashboard/conta/identidade/page.tsx");
  assert.match(p, /const c = conteudoDaTela\(tela, d\?\.estado \?\? null\);/);
  const a = ler("src/lib/data/minha-conta-actions.ts");
  const i = a.indexOf("export async function identidadeEConfianca(");
  const f = a.slice(i, a.indexOf("\n}\n", i));
  // O estado vai tal como a fonte única o devolve (estadoIdentidade), sem ser remontado sem a ação.
  assert.match(f, /\n\s+estado,\n/);
  assert.doesNotMatch(f, /estado: \{/);
});
