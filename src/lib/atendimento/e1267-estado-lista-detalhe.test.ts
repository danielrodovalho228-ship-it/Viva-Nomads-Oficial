/*
  E1267 (ORDEM-DUET 1609) — no Fale com a Viva (Minha conta), a lista "Meus chamados" e o detalhe do chamado mostravam
  o estado por duas contas diferentes: a lista pela derivação do Prompt 50 (Aberto · Respondido · Resolvido, e
  "aguardando você" quando a vez é da pessoa); o detalhe pelo status cru (seis rótulos: "Em análise pela equipe",
  "Em andamento", "Encerrado"…). Um chamado "Respondido" na lista aparecia "Em andamento" no detalhe; um encerrado,
  "Resolvido" num e "Encerrado" no outro. Agora há UMA derivação (rotuloDoChamado, em estado-chamado.ts), que a lista e o
  detalhe usam, sobre o mesmo conjunto de estados do E1273 (a decisão da Central deixa o chamado resolvido).
    L1  a derivação única: o estado e o rótulo de cada um dos seis status, com e sem primeira resposta;
    L2  lista e detalhe: o mesmo rótulo para o mesmo chamado — as duas telas chamam rotuloDoChamado, e o mapa do status
        cru do detalhe saiu;
    L3  a leitura do detalhe traz a primeira resposta (sem ela, o detalhe não distingue Aberto de Respondido);
    L4  o caso do E1273: a resposta da equipe deixa "Respondido · aguardando você"; a decisão da Central
        (resolverChamadoPelaDecisao) deixa "Resolvido" — na lista e no detalhe.
  Roda: node --test src/lib/atendimento/e1267-estado-lista-detalhe.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { criarBanco } from "../testes/banco-falso.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { resolverChamadoPelaDecisao } from "./resolver-chamado.ts";
import { estadoDoChamado, rotuloDoChamado } from "./estado-chamado.ts";

const R = "2026-12-01T10:00:00Z";

test("L1 — a derivação única: o estado e o rótulo de cada status, com e sem primeira resposta", () => {
  const casos: [string, string | null, string, string][] = [
    ["aberto", null, "aberto", "Aberto"],
    ["aberto", R, "respondido", "Respondido"],
    ["em_andamento", null, "aberto", "Aberto"],
    ["em_andamento", R, "respondido", "Respondido"],
    ["aguardando_aprovacao", null, "aberto", "Aberto"],
    ["aguardando_aprovacao", R, "respondido", "Respondido"],
    ["aguardando_usuario", R, "respondido", "Respondido · aguardando você"],
    ["aguardando_usuario", null, "aberto", "Aberto · aguardando você"],
    ["resolvido", R, "resolvido", "Resolvido"],
    ["resolvido", null, "resolvido", "Resolvido"],
    ["encerrado", R, "resolvido", "Resolvido"],
    ["encerrado", null, "resolvido", "Resolvido"],
  ];
  for (const [status, primeiraRespostaEm, estado, rotulo] of casos) {
    assert.equal(estadoDoChamado({ status, primeiraRespostaEm }), estado, `${status}/${primeiraRespostaEm}`);
    assert.equal(rotuloDoChamado({ status, primeiraRespostaEm }), rotulo, `${status}/${primeiraRespostaEm}`);
  }
});

const tela = fonteSemComentarios(readFileSync("src/components/ajuda/central-ajuda.tsx", "utf8"));

test("L2 — a lista e o detalhe usam a mesma derivação; o mapa do status cru saiu", () => {
  const usos = tela.match(/rotuloDoChamado\(\{ status: [^}]+\}\)/g) ?? [];
  assert.equal(usos.length, 2, "uma chamada na lista e outra no detalhe");
  assert.ok(usos.some((u) => /status: c\.status, primeiraRespostaEm: c\.primeira_resposta_em \?\? null/.test(u)), "a lista");
  assert.ok(usos.some((u) => /status: dados\.chamado\.status, primeiraRespostaEm: dados\.chamado\.primeira_resposta_em \?\? null/.test(u)), "o detalhe");
  assert.doesNotMatch(tela, /const STATUS: Record<string, string>/, "o mapa do status cru do detalhe saiu");
  assert.doesNotMatch(tela, /STATUS\[dados\.chamado\.status\]/);
  assert.doesNotMatch(tela, /" · aguardando você"/, "o sufixo vive só na derivação");
});

test("L3 — a leitura do detalhe traz a primeira resposta", () => {
  const acoes = fonteSemComentarios(readFileSync("src/lib/data/atendimento-actions.ts", "utf8"));
  const i = acoes.indexOf("export async function meuChamado(");
  assert.ok(i > 0, "meuChamado");
  const corpo = acoes.slice(i, acoes.indexOf("\nexport ", i + 10));
  assert.match(corpo, /"id, numero_publico, assunto, status, prioridade, tipo, criado_em, atualizado_em, primeira_resposta_em, nota_satisfacao, responsavel_tipo"/);
});

test("L4 — o caso do E1273: a resposta da equipe e depois a decisão da Central, na lista e no detalhe", async () => {
  const CH = "11111111-1111-4111-8111-111111111111";
  const db = criarBanco({ chamados: [{ id: CH, status: "aguardando_usuario", primeira_resposta_em: R, resolvido_em: null }], chamado_eventos: [] });
  const ler = () => {
    const c = db.banco.chamados[0] as { status: string; primeira_resposta_em: string | null };
    return rotuloDoChamado({ status: c.status, primeiraRespostaEm: c.primeira_resposta_em ?? null });
  };
  assert.equal(ler(), "Respondido · aguardando você", "depois da resposta da equipe");
  await resolverChamadoPelaDecisao(db.admin, { chamadoId: CH, autorId: "22222222-2222-4222-8222-222222222222", detalhe: "decisão da Central" });
  assert.equal(ler(), "Resolvido", "depois da decisão da Central");
});
