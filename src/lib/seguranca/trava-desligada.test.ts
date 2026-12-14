/*
  Cura da Pista 3 no #4720 (Segurança F2c).
  (1) Decisão do Daniel (13/12, "Seguir recomendado", opção a): enquanto a verificação de identidade não estiver ativa,
      o "Não fui eu" NÃO tranca o dinheiro. Os textos deixam de prometer a trava.
  (2) A tela só promete o que a rotina confirmou: o aviso nasce do resultado do signOut das outras sessões e da trava.
  Roda: node --test --experimental-strip-types src/lib/seguranca/trava-desligada.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  avisoDepoisDoNaoFuiEu,
  emailAparelhoNovo,
  fecharAsOutras,
  FRASES_NAO_FUI_EU,
  MSG_DINHEIRO_PARADO,
  TEXTOS_ALERTA,
  travaDoNaoFuiEuLigada,
  VERIFICACAO_IDENTIDADE_ATIVA,
} from "./aparelho-novo.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const PROMESSAS = [/paramos as mudanças de dinheiro/i, /até a identidade ser confirmada outra vez/i, /quando a identidade for confirmada outra vez/i];

test("TD-1 a decisão: sem verificação de identidade ativa, a trava do Não fui eu fica desligada", () => {
  assert.equal(VERIFICACAO_IDENTIDADE_ATIVA, false);
  assert.equal(travaDoNaoFuiEuLigada(VERIFICACAO_IDENTIDADE_ATIVA), false);
  assert.equal(travaDoNaoFuiEuLigada(false), false);
  // Quando a verificação entrar (CNPJ da LTDA), muda-se para o fluxo completo.
  assert.equal(travaDoNaoFuiEuLigada(true), true);
});

test("TD-2 nenhum texto promete a trava nem o destravar pela identidade", () => {
  const e = emailAparelhoNovo("Safari no iPhone", "13/12/2026 10:00");
  const textos = [MSG_DINHEIRO_PARADO, e.texto, ...Object.values(TEXTOS_ALERTA), ...Object.values(FRASES_NAO_FUI_EU)];
  for (const t of textos) for (const p of PROMESSAS) assert.doesNotMatch(t, p, t);
  assert.doesNotMatch(e.texto, /código/);
  assert.match(e.texto, /"Não fui eu": fechamos as outras sessões\./);
  for (const o of [true, false])
    for (const trava of ["desligada", "travado", "falhou"] as const) {
      const a = avisoDepoisDoNaoFuiEu({ outrasFechadas: o, trava });
      for (const p of PROMESSAS) assert.doesNotMatch(a, p, a);
    }
});

test("TD-3 o aviso só promete o que a rotina confirmou", () => {
  // As outras fecharam, a trava desligada (hoje): nada sobre dinheiro parado.
  const hoje = avisoDepoisDoNaoFuiEu({ outrasFechadas: true, trava: "desligada" });
  assert.equal(hoje, `${FRASES_NAO_FUI_EU.outrasFechadas} ${FRASES_NAO_FUI_EU.fim}`);
  assert.doesNotMatch(hoje, /parad/i);
  // O signOut das outras falhou: nunca diz que fechou.
  const falhou = avisoDepoisDoNaoFuiEu({ outrasFechadas: false, trava: "desligada" });
  assert.doesNotMatch(falhou, /Fechamos as outras sessões/);
  assert.match(falhou, /Não foi possível fechar as outras sessões agora/);
  // A trava (quando ligada) falhou: diz que falhou; só "travado" diz que parou.
  assert.match(avisoDepoisDoNaoFuiEu({ outrasFechadas: true, trava: "falhou" }), /Não foi possível parar as mudanças de dinheiro agora/);
  assert.doesNotMatch(avisoDepoisDoNaoFuiEu({ outrasFechadas: true, trava: "falhou" }), /ficam paradas/);
  assert.match(avisoDepoisDoNaoFuiEu({ outrasFechadas: true, trava: "travado" }), /ficam paradas por segurança/);
  // Sempre: trocar a senha e conferir os dados de dinheiro.
  for (const a of [hoje, falhou]) assert.match(a, /Troque a senha agora/);
});

test("TD-4 fecharAsOutras: scope others; { error } ou exceção → false; só sem erro → true", async () => {
  const pedidos: unknown[] = [];
  assert.equal(await fecharAsOutras(async (o) => (pedidos.push(o), { error: null })), true);
  assert.deepEqual(pedidos, [{ scope: "others" }]);
  assert.equal(await fecharAsOutras(async () => ({ error: { message: "falhou" } })), false);
  assert.equal(await fecharAsOutras(async () => { throw new Error("rede"); }), false);
});

test("TD-5 as telas desenham o resultado: o signOut das outras pelo fecharAsOutras e o aviso pelo avisoDepoisDoNaoFuiEu", () => {
  for (const arq of ["src/components/seguranca/alertas-aparelho.tsx", "src/components/seguranca/sessoes-aparelhos.tsx"]) {
    const s = ler(arq);
    assert.match(s, /const outrasFechadas = sb \? await fecharAsOutras\(\(o\) => sb\.auth\.signOut\(o\)\) : false;/, arq);
    assert.match(s, /avisoDepoisDoNaoFuiEu\(\{ outrasFechadas, trava: r\.trava \}\)/, arq);
    assert.doesNotMatch(s, /signOut\(\{ scope: ESCOPO_FECHAR_OUTRAS \}\)\.catch\(\(\) => undefined\)/, arq);
  }
});

test("TD-6 as ações devolvem o resultado da trava (sem prometer): a lista e o alerta", () => {
  const f = ler("src/lib/data/sessoes-actions.ts");
  const corpo = f.slice(f.indexOf("export async function fecharSessao"));
  assert.match(corpo, /const trava = naoFuiEu \? await travarDinheiroDaSessao\(uid\) : null;/);
  assert.match(corpo, /return \{ ok: true, trava \};/);
  assert.doesNotMatch(corpo, /\?\? ""\)/);
  const a = ler("src/lib/data/aparelho-novo-actions.ts");
  const r = a.slice(a.indexOf("export async function responderAlerta"));
  assert.match(r, /const trava = await travarDinheiro\(admin, eu\.id, id\);\s*if \(trava === "falhou"\) return \{ ok: false, erro:/);
  assert.match(r, /return \{ ok: true, resposta: "nao_fui_eu", trava \};/);
});

// Remordida da Pista 3 (C3, C6): as duas decisões das telas, em funções puras com comportamento provado.
test("TD-7 depois do Não fui eu: o painel de dinheiro parado só com a trava confirmada; a lista só esvazia o que fechou", async () => {
  const { travadoDepoisDoNaoFuiEu, listaDepoisDoNaoFuiEu } = await import("./aparelho-novo.ts");
  assert.equal(travadoDepoisDoNaoFuiEu("travado"), true);
  for (const r of ["desligada", "falhou", null] as const) assert.equal(travadoDepoisDoNaoFuiEu(r), false, String(r));
  const lista = [
    { id: "a", atual: true },
    { id: "b", atual: false },
    { id: "c", atual: false },
  ];
  assert.deepEqual(listaDepoisDoNaoFuiEu(lista, "b", true).map((x) => x.id), ["a"], "as outras fecharam: só este aparelho fica");
  assert.deepEqual(listaDepoisDoNaoFuiEu(lista, "b", false).map((x) => x.id), ["a", "c"], "o signOut falhou: só sai a sessão fechada");
});

test("TD-8 as telas usam as decisões puras (sem setTravado(true) solto, sem esvaziar a lista à mão)", () => {
  const a = ler("src/components/seguranca/alertas-aparelho.tsx");
  assert.match(a, /setTravado\(\(t\) => t \|\| travadoDepoisDoNaoFuiEu\(r\.trava\)\);/);
  assert.doesNotMatch(a, /setTravado\(true\)/);
  const s = ler("src/components/seguranca/sessoes-aparelhos.tsx");
  assert.match(s, /setLista\(\(l\) => \(l \? listaDepoisDoNaoFuiEu\(l, id, outrasFechadas\) : l\)\);/);
  assert.doesNotMatch(s, /filter\(\(x\) => x\.atual\)/);
});
