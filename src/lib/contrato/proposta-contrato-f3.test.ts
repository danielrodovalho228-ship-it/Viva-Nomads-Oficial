/*
  Proposta e contrato, fatia 3 (mockups aprovados de 12/12/2026, tela 8): o painel de fechamento na forma do mockup,
  lendo a cópia do aceite (#4595). "O primeiro pagamento", cada linha dita "do aceite" só quando o valor é mesmo o
  guardado no aceite, a frase de que o anúncio mudar depois não muda nada, e "Tirar dúvidas" na MESMA conversa.
  Vermelho antes (na base, #4595, não há primeiro-pagamento-do-fecho.ts: cada teste cai no import dinâmico); verde depois.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ROTULO_MENSAL, ROTULO_PREPARACAO, ROTULO_CONTAS_FIXAS } from "../precos.ts";

const regras = () => import("./primeiro-pagamento-do-fecho.ts");
const fonte = (p: string) => fonteSemComentarios(readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8"));

test("Q1: de onde vêm os valores — a proposta aceita; a cópia do aceite (com ou sem a limpeza, 0395); o anúncio sem cópia", async () => {
  const { valoresDoFecho } = await regras();
  assert.deepEqual(valoresDoFecho({ comProposta: true, copia: null }), { origem: "proposta", limpezaDoAceite: true });
  assert.deepEqual(valoresDoFecho({ comProposta: false, copia: { limpezaPreparo: 300 } }), { origem: "aceite", limpezaDoAceite: true });
  assert.deepEqual(valoresDoFecho({ comProposta: false, copia: { limpezaPreparo: 0 } }), { origem: "aceite", limpezaDoAceite: true }, "0 copiado vale");
  assert.deepEqual(valoresDoFecho({ comProposta: false, copia: { limpezaPreparo: null } }), { origem: "aceite", limpezaDoAceite: false });
  assert.deepEqual(valoresDoFecho({ comProposta: false, copia: null }), { origem: "anuncio", limpezaDoAceite: false });
});

test("Q2: os rótulos do mockup — 'do aceite' só no que veio do aceite; as contas do anúncio nunca se dizem do aceite", async () => {
  const { rotuloDaLinha, valoresDoFecho } = await regras();
  const proposta = valoresDoFecho({ comProposta: true, copia: null });
  assert.equal(rotuloDaLinha(ROTULO_MENSAL, proposta), "Aluguel do aceite");
  assert.equal(rotuloDaLinha(ROTULO_CONTAS_FIXAS, proposta), `${ROTULO_CONTAS_FIXAS} do aceite`);
  assert.equal(rotuloDaLinha(ROTULO_PREPARACAO, proposta), "Limpeza de preparo do aceite");
  const copia = valoresDoFecho({ comProposta: false, copia: { limpezaPreparo: 300 } });
  assert.equal(rotuloDaLinha(ROTULO_MENSAL, copia), "Aluguel do aceite");
  assert.equal(rotuloDaLinha(ROTULO_PREPARACAO, copia), "Limpeza de preparo do aceite");
  assert.equal(rotuloDaLinha(ROTULO_CONTAS_FIXAS, copia), ROTULO_CONTAS_FIXAS, "a cópia não guarda as contas");
  const antiga = valoresDoFecho({ comProposta: false, copia: { limpezaPreparo: null } });
  assert.equal(rotuloDaLinha(ROTULO_PREPARACAO, antiga), "Limpeza de preparo", "cópia anterior à 0395: a limpeza é a do anúncio");
  const anuncio = valoresDoFecho({ comProposta: false, copia: null });
  assert.equal(rotuloDaLinha(ROTULO_MENSAL, anuncio), "Aluguel");
});

test("Q3: a frase debaixo do quadro — a do mockup quando tudo é do aceite; parcial; ou a do anúncio", async () => {
  const { notaDosValores, valoresDoFecho, NOTA_TODOS_DO_ACEITE, NOTA_PARTE_DO_ACEITE, NOTA_DO_ANUNCIO } = await regras();
  assert.equal(NOTA_TODOS_DO_ACEITE, "Os valores são os guardados no aceite, mesmo que o anúncio tenha mudado depois.");
  const linhas = [ROTULO_MENSAL, ROTULO_CONTAS_FIXAS, ROTULO_PREPARACAO];
  assert.equal(notaDosValores(linhas, valoresDoFecho({ comProposta: true, copia: null })), NOTA_TODOS_DO_ACEITE);
  assert.equal(notaDosValores([ROTULO_MENSAL, ROTULO_PREPARACAO], valoresDoFecho({ comProposta: false, copia: { limpezaPreparo: 1 } })), NOTA_TODOS_DO_ACEITE);
  assert.equal(notaDosValores(linhas, valoresDoFecho({ comProposta: false, copia: { limpezaPreparo: 1 } })), NOTA_PARTE_DO_ACEITE);
  assert.equal(notaDosValores(linhas, valoresDoFecho({ comProposta: false, copia: null })), NOTA_DO_ANUNCIO);
});

test("Q4: o contexto do fechamento entrega a origem dos valores (a mesma cópia lida uma vez) e a conversa do morador", async () => {
  await regras();
  const ctx = fonte("src/lib/data/leads-actions.ts");
  assert.match(ctx, /valoresDoFecho: valoresDoFecho\(\{ comProposta: !!proposta, copia: copiaDoAceite \}\),/);
  assert.match(ctx, /conversaUrl: urlDaConversa\(conversationId\(lead\.tenant_id as string, user\.id, lead\.property_id as string \| null\)\),/);
  assert.equal((ctx.match(/copiaParaOFecho\(/g) ?? []).length, 1, "a cópia é lida uma vez só");
});

test("Q5: o painel mostra o quadro na forma do mockup, pelos rótulos e pela frase da regra, com 'Tirar dúvidas' na conversa", async () => {
  await regras();
  const p = fonte("src/app/(dashboard)/dashboard/fechamento/closing-flow.tsx");
  assert.match(p, /data-testid="fecho-primeiro-pagamento" data-origem=\{VALORES_DO_FECHO\.origem\}/);
  assert.match(p, /\{TITULO_PRIMEIRO_PAGAMENTO\}/);
  assert.match(p, /label=\{rotuloDaLinha\(x\.rotulo, VALORES_DO_FECHO\)\}/);
  assert.match(p, /label=\{`\$\{rotuloDaLinha\(ROTULO_PREPARACAO, VALORES_DO_FECHO\)\} \(única\)`\}/);
  assert.match(p, /notaDosValores\(/);
  assert.match(p, /href=\{ctx\.conversaUrl\}[^>]*data-testid="fecho-tirar-duvidas"/);
  assert.doesNotMatch(p, /O morador vê no 1º pagamento/, "o título antigo saiu");
  assert.match(p, /data-testid="entrada-primeiro-pagamento"/, "o valor do 1.º pagamento continua o mesmo (a mesma conta)");
});
