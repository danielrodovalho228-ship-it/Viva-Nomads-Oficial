/*
  E1470 F3 — a ligação da resolução e da equipa: a janela de 7 dias no cartão e no servidor, o encerramento com motivo
  por quem abriu, a equipa no chamado (pedida ou com o prazo passado) a falar com os dois lados e a Central a ver o
  mesmo chamado (detalhe E1098).
  Roda: node --test --experimental-strip-types src/lib/chamados-estadia/e1470-f3-ligacao.test.ts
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

test("F3-1: a moradora confirma ou reabre em 7 dias — a regra única, o texto do servidor e o 'Responda até' do cartão", () => {
  assert.match(ler("src/lib/manutencao-solucao.ts"), /export const CONFIRMACAO_MORADOR_H = 7 \* 24;/);
  const acoes = ler("src/lib/data/manutencao-actions.ts");
  assert.match(acoes, /if \(!moradorPodeResponder\(paraSolucao\(alvo\.ordem\), agora\)\) return \{ ok: false, error: "O prazo de 7 dias para confirmar ou reabrir já passou\." \};/);
  assert.match(ler("src/components/manutencao/cartao-ordem.tsx"), /Date\.parse\(o\.solucaoMarcadaEm!\) \+ CONFIRMACAO_MORADOR_H \* 3_600_000/);
});

test("F3-2: encerrar — só quem abriu, só aberto, com motivo; motivo na conversa, histórico, Central fechada, proprietário avisado", () => {
  const f = trecho(ler("src/lib/data/manutencao-actions.ts"), "export async function encerrarChamado(", "\n}\n");
  const iMotivo = f.indexOf("const m = validarMotivoEncerrar(motivo);");
  const iParte = f.indexOf('if (alvo.papel !== "inquilino") return { ok: false, error: "Só quem abriu o chamado pode encerrá-lo." };');
  const iAberto = f.indexOf("if (!podeEncerrar({ status: alvo.ordem.status as string }, alvo.papel))");
  const iGrava = f.indexOf('.update({ status: "encerrado" })');
  assert.ok(iMotivo > 0 && iMotivo < iParte && iParte < iAberto && iAberto < iGrava, "motivo → parte → aberto → grava");
  assert.match(f, /\.eq\("tenant_id", s\.uid\)\n\s+\.not\("status", "in", "\(resolvido,encerrado\)"\)/);
  assert.match(f, /body: textoDoEncerramento\(m\.motivo\) \}\);/);
  assert.match(f, /await historico\(id, s\.uid, "inquilino", "status", "encerrado"\);/);
  assert.match(f, /\.update\(\{ status: "encerrado", encerrado_em: agora, atualizado_em: agora \}\)/);
  assert.match(f, /acao: "encerrado_pela_parte", de: ch\.status as string, para: "encerrado", detalhe: m\.motivo/);
  assert.match(f, /await avisarOutraParte\(alvo\.ordem, "inquilino", "manutencao_atualizada", \{ tipo: "status", para: "encerrado" \}\);/);
  const cartao = ler("src/components/manutencao/cartao-ordem.tsx");
  assert.match(cartao, /\{!demo && podeEncerrar\(o, papel === "inquilino" \? "inquilino" : "proprietario"\) && <EncerrarChamado o=\{o\}/);
  assert.match(cartao, /onClick=\{\(\) => void rodar\(\(\) => encerrarChamado\(o\.id, motivo\)\)\} data-testid="ordem-encerrar-confirmar"/);
});

test("F3-3: a equipa entra quando pedida ou quando o prazo passa — o cron põe-na no chamado com a regra partilhada", () => {
  const cron = ler("src/app/api/cron/atendimento/route.ts");
  const iAtraso = cron.indexOf('acao: "manutencao_atrasada", para: so.priority });');
  const iEquipe = cron.indexOf("await equipeEntraNoChamado(admin, {", iAtraso);
  assert.ok(iAtraso > 0 && iEquipe > iAtraso, "uma vez por ordem: depois de gravar o atraso");
  assert.match(cron.slice(iEquipe, iEquipe + 400), /acao: "equipe_entrou_prazo",/);
  const eq = ler("src/lib/chamados-estadia/equipe-servidor.ts");
  assert.match(eq, /\.eq\("service_order_id", i\.serviceOrderId\)/);
  assert.match(eq, /if \(!c\) return false;/);
});

test("F3-4: a equipa fala com os dois lados — só a equipe, só quando já está no chamado e aberto; contatos não; avisa as duas partes", () => {
  const acoes = ler("src/lib/data/chamados-estadia-actions.ts");
  const f = trecho(acoes, "export async function falarNoChamadoComoEquipe(", "\n}\n");
  const iAdmin = f.indexOf("const ctx = await adminDaCentral();");
  const iQa = f.indexOf("const recusaQa = await recusaObservador(ctx.uid);");
  const iContato = f.indexOf("if (g.masked || g.documento) return { ok: false, error: MSG_CONTATO_NO_CHAMADO };");
  const iFechado = f.indexOf('if (["resolvido", "encerrado"].includes(l.o.status))');
  const iEquipe = f.indexOf("if (!l.naEquipe)");
  const iGrava = f.indexOf('.from("service_order_messages").insert({ service_order_id: l.o.id, sender_id: ctx.uid, body: v.texto });');
  assert.ok(iAdmin > 0 && iAdmin < iQa && iQa < iContato && iContato < iFechado && iFechado < iEquipe && iEquipe < iGrava);
  assert.match(f, /for \(const uid of \[l\.o\.tenant_id, l\.o\.owner_id\]\) \{/);
  assert.match(f, /event: "manutencao_mensagem",/);
  assert.match(trecho(acoes, "async function adminDaCentral(", "\n}\n"), /if \(!user \|\| !\(await ehAdmin\(supabase, user\.id\)\)\) return null;/);
  // As partes leem a equipe como "Equipe Viva" e veem o aviso de que a equipa está no chamado.
  const detalhe = trecho(ler("src/lib/data/manutencao-actions.ts"), "export async function detalheSolicitacao(", "\n}\n");
  assert.match(detalhe, /autor: autorDaMensagem\(m\.sender_id as string, lados\),/);
  assert.match(detalhe, /equipeNoChamado: naEquipe \} \};/);
  const cartao = ler("src/components/manutencao/cartao-ordem.tsx");
  assert.match(cartao, /equipe: "Equipe Viva" \};/);
  assert.match(cartao, /\{equipe && \(\n\s+<p [^>]*data-testid="ordem-equipe-no-chamado">/);
});

test("F3-5: a Central vê o mesmo chamado (E1098) — a ordem ligada, a conversa e a caixa da equipe", () => {
  const pagina = ler("src/app/(dashboard)/admin/atendimento/[id]/page.tsx");
  assert.match(pagina, /const ordemEstadia = dados\.chamado\.service_order_id \? await ordemDaEstadiaNaCentral\(id\) : null;/);
  assert.match(pagina, /ordemEstadia=\{ordemEstadia\}/);
  assert.match(ler("src/app/(dashboard)/admin/atendimento/[id]/chamado-client.tsx"), /\{ordemEstadia && <OrdemDaEstadiaCentral chamadoId=\{c\.id\} ordem=\{ordemEstadia\} \/>\}/);
  const painel = ler("src/app/(dashboard)/admin/atendimento/[id]/ordem-da-estadia-central.tsx");
  assert.match(painel, /\{ordem\.equipePode \? \(/);
  assert.match(painel, /falarNoChamadoComoEquipe\(chamadoId, texto\)/);
  const acoes = ler("src/lib/data/chamados-estadia-actions.ts");
  assert.match(acoes, /equipePode: l\.naEquipe && !\["resolvido", "encerrado"\]\.includes\(l\.o\.status\),/);
  assert.match(acoes, /const lados = \{ uid: null, ownerId: o\.owner_id, tenantId: o\.tenant_id \};/);
});
