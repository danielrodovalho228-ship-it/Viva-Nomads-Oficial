/*
  Minha conta F1 — LIGAÇÃO: as regras puras chegam ao topo da conta, ao Perfil e a "Como os outros me veem".
  Roda: node --test --experimental-strip-types src/lib/conta/minha-conta-f1-ligacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const raiz = new URL("../../../", import.meta.url);
const ler = (p: string) => readFileSync(new URL(p, raiz), "utf8");

test("F1-1 o topo da conta: lido no servidor, identidade pela fonte única, e aparece no menu do celular e na lateral", () => {
  const a = ler("src/lib/data/minha-conta-actions.ts");
  assert.match(a, /^"use server";/);
  assert.match(a, /estadoIdentidade\(/);
  assert.match(a, /linhaIdentidadeDoTopo\(/);
  // A falha da identidade não vira "por confirmar": fica sem linha.
  assert.match(a, /estadoIdentidade\(admin, user\.id\)\.catch\(\(\) => null\)/);
  const t = ler("src/components/account/topo-minha-conta.tsx");
  assert.match(t, /topoDaMinhaConta\(/);
  assert.match(t, /data-testid="minha-conta-topo"/);
  assert.match(t, /data-testid="minha-conta-identidade"/);
  assert.match(ler("src/components/account/conta-menu.tsx"), /<TopoMinhaConta\s*\/>/);
  assert.match(ler("src/components/account/casca-conta.tsx"), /<TopoMinhaConta\s*\/>/);
});

test("F1-2 o menu da conta ganha 'Como os outros me veem'", () => {
  const m = ler("src/components/account/conta-menu.tsx");
  assert.match(m, /href: ITEM_COMO_ME_VEEM\.href, label: ITEM_COMO_ME_VEEM\.rotulo/);
  const s = ler("src/lib/conta/minha-conta.ts");
  assert.match(s, /href: "\/dashboard\/conta\/perfil-publico"/);
});

test("F1-3 o Perfil: convite da foto (nunca obrigação), e-mail e telefone com o estado e a regra de quem vê", () => {
  const p = ler("src/components/account/perfil-tela.tsx");
  assert.match(p, /!temFoto && \(/);
  assert.match(p, /data-testid="perfil-foto-convite"/);
  assert.match(p, /linhaContato\(p\.email, p\.emailConfirmado\)/);
  assert.match(p, /linhaContato\(p\.telefoneNumero, p\.telefoneVerificado\)/);
  assert.match(p, /data-testid="perfil-quem-ve"/);
  const d = ler("src/lib/data/perfil-actions.ts");
  assert.match(d, /telefoneVerificado:/);
});

test("F1-4 Como os outros me veem: o título, a identidade só confirmada e o que nunca aparece", () => {
  const pg = ler("src/app/(dashboard)/dashboard/conta/[secao]/page.tsx");
  assert.match(pg, /<CascaConta ativo="perfil" subtela titulo="Como os outros me veem"/);
  const c = ler("src/components/account/seu-perfil-publico.tsx");
  assert.match(c, /linhasComoMeVeem\(/);
  assert.match(c, /TEXTO_SO_CONFIRMADOS/);
  assert.match(c, /TEXTO_NUNCA_APARECE/);
  const a = ler("src/lib/data/papeis-actions.ts");
  assert.match(a, /identidadeConfirmada = admin \? \(await estadoIdentidade\(admin, user\.id\)\.catch\(\(\) => null\)\)\?\.estado === "confirmada" : false;/);
});
