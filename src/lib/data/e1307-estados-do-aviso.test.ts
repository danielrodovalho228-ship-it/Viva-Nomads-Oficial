/*
  E1307 (ORDEM-DUET-1828, decisões 2 e 3 do coordenador; sem migração):
   - Decisão 3: o número do admin separa os avisos de pedido compatível em três estados — "na fila" (canal 'resumo'
     ainda sem enviado_em), "enviada" (com enviado_em) e "cortada" (o interruptor do e-mail cortou: canal 'nenhum' com o
     motivo do corte). Antes, toda linha 'resumo' contava como enviada, mesmo ainda na fila.
   - Decisão 2: a conta pausada grava o seu próprio motivo (conta_pausada); o e-mail desligado fica com o seu
     (notificacoes_desligadas). As linhas antigas não se reescrevem.
  Roda: node --test src/lib/data/e1307-estados-do-aviso.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { contarAvisos, estadoDoAviso, MOTIVO_CONTA_PAUSADA, MOTIVO_EMAIL_CORTADO } from "./avisos-pedido-estado.ts";

test("E1307-D3a: os três estados do aviso — na fila, enviada, cortada (e o que nunca foi para envio fica de fora)", () => {
  assert.equal(MOTIVO_EMAIL_CORTADO, "notificacoes_desligadas");
  assert.equal(MOTIVO_CONTA_PAUSADA, "conta_pausada");
  assert.equal(estadoDoAviso({ canal: "resumo", enviado_em: null, motivo_nao_envio: "resumo_diario" }), "na_fila", "resumo ainda na fila não é enviada");
  assert.equal(estadoDoAviso({ canal: "resumo", enviado_em: "2026-12-04T15:00:00Z", motivo_nao_envio: "resumo_diario" }), "enviada");
  assert.equal(estadoDoAviso({ canal: "email", enviado_em: "2026-12-04T15:00:00Z", motivo_nao_envio: null }), "enviada");
  assert.equal(estadoDoAviso({ canal: "nenhum", enviado_em: null, motivo_nao_envio: "notificacoes_desligadas" }), "cortada");
  assert.equal(estadoDoAviso({ canal: "nenhum", enviado_em: null, motivo_nao_envio: "conta_pausada" }), "sem_envio", "conta pausada não é corte do interruptor");
  assert.equal(estadoDoAviso({ canal: "nenhum", enviado_em: null, motivo_nao_envio: "sem_email" }), "sem_envio");
  assert.equal(estadoDoAviso({ canal: "email", enviado_em: null, motivo_nao_envio: null }), "sem_envio", "e-mail sem enviado_em não conta (como na 0064)");
});

test("E1307-D3b: a contagem do admin — enviadas, na fila e cortadas, cada linha num só estado", () => {
  const linhas = [
    { canal: "resumo", enviado_em: null, motivo_nao_envio: "resumo_diario" },
    { canal: "resumo", enviado_em: null, motivo_nao_envio: "resumo_diario" },
    { canal: "resumo", enviado_em: "2026-12-04T15:00:00Z", motivo_nao_envio: "resumo_diario" },
    { canal: "email", enviado_em: "2026-12-04T15:00:00Z", motivo_nao_envio: null },
    { canal: "nenhum", enviado_em: null, motivo_nao_envio: "notificacoes_desligadas" },
    { canal: "nenhum", enviado_em: null, motivo_nao_envio: "conta_pausada" },
    { canal: "nenhum", enviado_em: null, motivo_nao_envio: "sem_email" },
  ];
  assert.deepEqual(contarAvisos(linhas), { enviadas: 2, na_fila: 2, cortadas: 1 });
  assert.deepEqual(contarAvisos([]), { enviadas: 0, na_fila: 0, cortadas: 0 });
});

test("E1307-D3c: metricasPedidos lê os estados de pedido_avisos (janela de 30 dias) e o admin mostra enviadas, na fila e cortadas", () => {
  const f = fonteSemComentarios(readFileSync("src/lib/data/pedidos-compat.ts", "utf8"));
  const i = f.indexOf("export async function metricasPedidos(");
  const m = f.slice(i, f.indexOf("\n}\n", i));
  assert.ok(i >= 0);
  assert.match(m, /\.from\("pedido_avisos"\)\s*\.select\("canal, enviado_em, motivo_nao_envio"\)\s*\.gte\("criado_em", desde\)/);
  assert.match(m, /contarAvisos\(/);
  // Pista 3 (E281): sem o corte silencioso de 1.000 linhas — lê todas as páginas, em ordem estável, e um erro dá "—".
  assert.match(m, /const desde = new Date\(Date\.now\(\) - dias \* 86_400_000\)\.toISOString\(\);/, "a janela é a mesma da 0064 (dias)");
  assert.match(m, /todasAsPaginas<LinhaDoAviso>\(\s*\(de, ate\) => admin\.from\("pedido_avisos"\)[^;]*\.order\("id"\)\.range\(de, ate\),\s*undefined,\s*\{ exigir: true \},?\s*\)/);
  assert.doesNotMatch(m, /\.limit\(/, "um .limit() acima do max_rows é cortado em silêncio (E281)");
  assert.match(m, /catch \{\s*return null;\s*\}/, "uma página com erro não vira um número menor que o real");
  // ORDEM-DUET-1943 (asserção alterada, declarada): os alertas de busca cortados (E1316) somam-se ao mesmo número.
  assert.match(m, /avisos_enviados: c\.enviadas,\s*avisos_na_fila: c\.na_fila,\s*avisos_cortados: c\.cortadas \+ a\.cortados,/);
  const ui = fonteSemComentarios(readFileSync("src/app/(dashboard)/admin/pedidos/admin-pedidos-client.tsx", "utf8"));
  assert.match(ui, /rotulo: "Avisos enviados \(30 dias\)", valor: m \? m\.avisos_enviados : "—"/);
  assert.doesNotMatch(ui, /m\.avisos_email \+ m\.avisos_resumo/, "a linha 'resumo' na fila deixa de contar como enviada");
  assert.match(ui, /rotulo: "Avisos na fila \(30 dias\)", valor: m \? m\.avisos_na_fila : "—"/);
  // ORDEM-DUET-1836 (asserção alterada, declarada): a redação final do coordenador para o corte do e-mail.
  assert.match(ui, /rotulo: "Avisos só no app \(e-mail desligado pela pessoa\)", valor: m \? m\.avisos_cortados : "—"/);
  assert.doesNotMatch(ui, /interruptor/, "quem lê o admin não sabe qual é 'o interruptor'");
});

test("E1307-D2: a conta pausada grava conta_pausada; o corte do interruptor fica com notificacoes_desligadas", () => {
  const f = fonteSemComentarios(readFileSync("src/lib/data/pedidos-compat.ts", "utf8"));
  const i = f.indexOf("async function avisarDono(");
  const a = f.slice(i, f.indexOf("\n}\n", i));
  assert.match(a, /else if \(contaPausada\([^)]*\)\) \{\s*canal = "nenhum";\s*motivoNaoEnvio = MOTIVO_CONTA_PAUSADA;/);
  assert.doesNotMatch(a, /notificacoes_desligadas/, "a pausa não usa mais o motivo do interruptor");
  const p = fonteSemComentarios(readFileSync("src/lib/notifications/proativos-servidor.ts", "utf8"));
  assert.match(p, /emailCortado \? \{ canal: "nenhum", motivo_nao_envio: MOTIVO_EMAIL_CORTADO \}/);
});
