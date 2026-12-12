/*
  E1470 F2 — a ligação dos prazos e avisos: o aviso do chamado novo (push e sino; urgente por WhatsApp e furando o
  silêncio), o prazo passado no cron (proprietário e moradora), o "pedir ajuda à Viva" e a migração 0407.
  Roda: node --test --experimental-strip-types src/lib/chamados-estadia/e1470-f2-ligacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const trecho = (src: string, de: string, ate: string) => {
  const i = src.indexOf(de);
  assert.ok(i >= 0, de);
  const j = src.indexOf(ate, i + de.length);
  return src.slice(i, j < 0 ? undefined : j);
};

test("F2-1: o chamado novo avisa o proprietário — WhatsApp só pelos canais do urgente, push no chamado, sino com a ordem", () => {
  const aviso = trecho(ler("src/lib/atendimento/servidor.ts"), "export async function avisarProprietarioManutencao(", "\n}\n");
  assert.match(aviso, /\.select\("email, full_name, phone, notif_whatsapp"\)/);
  assert.match(aviso, /const canais = canaisDoAvisoNovo\(ordem\.urgencia, \{ telefone: dono\.phone as string \| null, notifWhatsapp: dono\.notif_whatsapp as boolean \| null \}\);/);
  assert.match(aviso, /phone: canais\.whatsapp \? \(dono\.phone as string\) : undefined,/);
  assert.match(aviso, /prazoHoje: canais\.prazoHoje,/);
  assert.match(aviso, /refId: ordem\.serviceOrderId,/);
  assert.match(aviso, /pushUrl: ordem\.contratoId \? HREF_CHAMADOS\(ordem\.contratoId\) : "\/dashboard\/solicitacoes",/);
  assert.match(ler("src/lib/atendimento/servidor.ts"), /propertyId: ct\.property_id as string \| null, contratoId: ct\.id as string \} \};/);
  // O sino guarda: o evento tem o canal "central" na matriz.
  assert.match(ler("src/config/matriz-notificacoes.ts"), /manutencao_nova: \{ categoria: "decisao", papeis: \["proprietario"\], canais: TODOS_OS_CANAIS, prazo: true \}/);
  assert.match(ler("src/config/matriz-notificacoes.ts"), /const TODOS_OS_CANAIS: CanalNotificacao\[\] = \["push", "central", "email"\];/);
});

test("F2-2: no cron, o prazo passado pela regra única; o proprietário e a moradora avisados, com o link do chamado", () => {
  const cron = ler("src/app/api/cron/atendimento/route.ts");
  assert.match(cron, /if \(!so \|\| !prazoPassado\(\{ priority: so\.priority, openedAt: so\.opened_at, status: so\.status, firstResponseAt: so\.first_response_at \}, new Date\(\)\)\) continue;/);
  assert.match(cron, /const linkChamado = so\.contrato_id \? HREF_CHAMADOS\(so\.contrato_id\) : "\/dashboard\/solicitacoes";/);
  const atrasada = trecho(cron, 'event: "manutencao_atrasada",', "}).catch");
  assert.match(atrasada, /pushUrl: linkChamado,/);
  const moradora = trecho(cron, "// E1470 F2: a moradora também", "}).catch");
  assert.match(moradora, /event: "manutencao_prazo",/);
  assert.match(moradora, /userId: so\.tenant_id,/);
  assert.match(moradora, /\$\{TEXTO_PRAZO_PASSADO_MORADORA\}/);
  assert.match(ler("src/config/matriz-notificacoes.ts"), /manutencao_prazo: \{ categoria: "decisao", papeis: DUAS_PARTES, canais: TODOS_OS_CANAIS, prazo: true \}/);
});

test("F2-3: pedir ajuda — só as partes, só com o prazo passado, um por lado; sobe o chamado da Central e avisa a equipe", () => {
  const acoes = ler("src/lib/data/chamados-estadia-actions.ts");
  const f = trecho(acoes, "export async function pedirAjudaDaViva(", "\n}\n");
  assert.match(f, /const papel: Lado \| null = o\?\.tenant_id === user\.id \? "inquilino" : o\?\.owner_id === user\.id \? "proprietario" : null;/);
  assert.match(f, /if \(!o \|\| !papel\) return \{ ok: false, error: "Chamado não encontrado\." \};/);
  const iPode = f.indexOf("if (!podePedirAjuda({ ordem, agora: new Date(), papel, jaPediram }))");
  const iGrava = f.indexOf('tipo: "ajuda_pedida" });');
  const iEquipe = f.indexOf("await equipeEntraNoChamado(admin, {");
  assert.ok(iPode > 0 && iPode < iGrava && iGrava < iEquipe, "confere → grava → a equipa entra");
  assert.match(f, /error\.code === "23505" \? MSG_JA_PEDIU/, "o índice único é a última trava");
  // E1470 F3: subir, humano e avisar a equipe é a regra partilhada com o cron (equipe-servidor).
  const eq = ler("src/lib/chamados-estadia/equipe-servidor.ts");
  const iSobe = eq.indexOf('.update({ prioridade: nova, responsavel_tipo: "humano" })');
  const iAvisa = eq.indexOf("await avisarEquipe(");
  assert.ok(iSobe > 0 && iSobe < iAvisa);
  assert.match(eq, /const nova = prioridadeAcima\(c\.prioridade\);/);
});

test("F2-4: o cartão marca 'Prazo passado' e oferece o pedido de ajuda aos dois lados; o histórico diz quem pediu", () => {
  const cartao = ler("src/components/manutencao/cartao-ordem.tsx");
  assert.match(cartao, /data-testid="ordem-prazo-passado"/);
  assert.match(cartao, /\{!demo && <PedirAjuda o=\{o\} papel=\{papel\}/);
  const pedir = trecho(cartao, "function PedirAjuda(", "\n}\n");
  assert.match(pedir, /if \(!prazoPassado\(o, new Date\(\)\)\) return null;/);
  assert.match(pedir, /if \(jaPediram\.includes\(papel\)\)/);
  assert.match(ler("src/lib/data/manutencao-actions.ts"), /tipo: e\.tipo === "aberto" \? "aberto" : e\.tipo === "ajuda_pedida" \? "ajuda" : "status",/);
  assert.match(ler("src/lib/data/chamados-estadia-actions.ts"), /\.from\("service_order_eventos"\)\.select\("service_order_id, papel"\)\.in\("service_order_id", ids\)\.eq\("tipo", "ajuda_pedida"\)/);
});

test("F2-5: a migração 0407 — o tipo novo e um pedido por lado; aplicar idempotente e registado; rollback", () => {
  const m = ler("supabase/migrations/0407_ajuda_no_chamado_e1470.sql");
  assert.match(m, /'aviso', 'ajuda_pedida'\)\);/);
  assert.match(m, /create unique index if not exists service_order_eventos_ajuda_uma_por_lado\n\s+on public\.service_order_eventos \(service_order_id, papel\) where tipo = 'ajuda_pedida';/);
  const a = ler("supabase/producao/aplicar-0407.sql");
  assert.match(a, /\nbegin;\n/);
  assert.ok(a.includes(m.slice(m.indexOf("alter table")).trim()));
  assert.match(a, /select '20261212000407', '0407_ajuda_no_chamado_e1470'\nwhere not exists \(select 1 from supabase_migrations\.schema_migrations where version = '20261212000407'\);\ncommit;\n$/);
  assert.match(ler("supabase/producao/rollback/0407_rollback.sql"), /delete from public\.service_order_eventos where tipo = 'ajuda_pedida';/);
});
