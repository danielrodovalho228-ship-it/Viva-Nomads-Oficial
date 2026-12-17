/*
  Central da equipe, fatia 2a (mockup central-equipe-sequencia-completa, tela 4 "Fale com a Viva", aprovado pelo Daniel
  em 12/12/2026). "O atendimento. A conversa é a mesma que a pessoa vê no lado dela." / "Marcar como resolvida" /
  "As conversas de atendimento são a única caixa que a equipe lê aqui. As conversas entre moradores e proprietários são
  deles, protegidas."
   - quem resolve pela equipe (o botão do chamado e as decisões da Central) passa pela função resolver_atendimento (0411):
     o registo de acções tem a linha "atendimento_resolvido" e o chamado muda na mesma transação;
   - um chamado já resolvido ou encerrado fica como está e não entra no registo;
   - a tela diz as frases do mockup;
   - nenhuma tela da Central lê as conversas entre moradores e proprietários.
  Roda: node --test src/lib/atendimento/central-fale-com-a-viva.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { criarBanco } from "../testes/banco-falso.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { resolverChamadoPelaDecisao } from "./resolver-chamado.ts";
import { ROTULO_RESOLVER_CONVERSA, TEXTO_FALE_CONTEXTO, TEXTO_FALE_NOTA } from "../central/fale-com-a-viva.ts";

const CH = "11111111-1111-4111-8111-111111111111";
const EQUIPE = "22222222-2222-4222-8222-222222222222";
const fonte = (f: string) => fonteSemComentarios(readFileSync(f, "utf8"));
const corpoDe = (src: string, nome: string) => {
  const i = src.indexOf(`export async function ${nome}(`);
  assert.ok(i >= 0, nome);
  const j = src.indexOf("\nexport ", i + 10);
  return src.slice(i, j < 0 ? undefined : j);
};

test("a decisão da Central que resolve o chamado escreve 'atendimento_resolvido' no registo, com o número e o assunto", async () => {
  const db = criarBanco({ chamados: [{ id: CH, numero_publico: "VN-000123", assunto: "Identidade recusada", status: "aguardando_usuario", resolvido_em: null }], chamado_eventos: [], registo_acoes_equipe: [] });
  await resolverChamadoPelaDecisao(db.admin, { chamadoId: CH, autorId: EQUIPE, detalhe: "decisão da Central" });
  assert.equal(db.banco.chamados[0].status, "resolvido");
  assert.deepEqual(
    db.banco.registo_acoes_equipe.map((r) => [r.autor_id, r.acao, r.alvo_tipo, r.alvo_id, r.alvo_rotulo, r.motivo]),
    [[EQUIPE, "atendimento_resolvido", "atendimento", CH, "Chamado VN-000123 · Identidade recusada", null]],
  );
});

test("já resolvido ou encerrado: nada no registo", async () => {
  for (const status of ["resolvido", "encerrado"]) {
    const db = criarBanco({ chamados: [{ id: CH, numero_publico: "VN-000123", assunto: "x", status, resolvido_em: null }], chamado_eventos: [], registo_acoes_equipe: [] });
    await resolverChamadoPelaDecisao(db.admin, { chamadoId: CH, autorId: EQUIPE, detalhe: "x" });
    assert.equal(db.banco.registo_acoes_equipe.length, 0, status);
  }
});

test("resolverChamadoPelaDecisao resolve pela função do banco, não grava o chamado direto", () => {
  const f = fonte("src/lib/atendimento/resolver-chamado.ts");
  assert.match(f, /admin\.rpc\("resolver_atendimento", \{ p_autor: p\.autorId, p_chamado: p\.chamadoId, p_detalhe: p\.detalhe \}\)/);
  assert.doesNotMatch(f, /from\("chamados"\)\.update/);
  assert.doesNotMatch(f, /from\("chamado_eventos"\)\.insert/);
});

test("o botão do chamado (alterarChamado → resolvido) passa pela mesma função; o aviso à pessoa só quando resolveu agora", () => {
  const c = corpoDe(fonte("src/lib/data/atendimento-actions.ts"), "alterarChamado");
  const rpc = c.search(/ctx\.admin\.rpc\("resolver_atendimento", \{ p_autor: ctx\.userId, p_chamado: id, p_detalhe: "marcado como resolvido pela equipe" \}\)/);
  assert.ok(rpc >= 0, "chama resolver_atendimento");
  assert.match(c, /const STATUS = \["aberto", "aguardando_usuario", "aguardando_aprovacao", "em_andamento", "encerrado"\];/, "resolvido saiu do update direto");
  assert.doesNotMatch(c, /upd\.resolvido_em/);
  assert.match(c, /if \(resolveu\) await avisarUsuario\(c as ChamadoResumo, "chamado_resolvido"\);/);
});

test("a tela diz as frases do mockup", () => {
  assert.equal(TEXTO_FALE_CONTEXTO, "O atendimento. A conversa é a mesma que a pessoa vê no lado dela.");
  assert.equal(TEXTO_FALE_NOTA, "As conversas de atendimento são a única caixa que a equipe lê aqui. As conversas entre moradores e proprietários são deles, protegidas.");
  assert.equal(ROTULO_RESOLVER_CONVERSA, "Marcar como resolvida");
  const chamado = fonte("src/app/(dashboard)/admin/atendimento/[id]/chamado-client.tsx");
  assert.match(chamado, /alterarChamado\(c\.id, \{ status: "resolvido" \}\)\)\}>\s*\{ROTULO_RESOLVER_CONVERSA\}/);
  assert.doesNotMatch(chamado, /Marcar como resolvido/);
  assert.match(chamado, /data-testid="fale-central-nota"[^>]*>\s*\{TEXTO_FALE_NOTA\}/);
  const lista = fonte("src/app/(dashboard)/admin/atendimento/page.tsx");
  assert.match(lista, /data-testid="fale-central-contexto"[^>]*>\s*\{TEXTO_FALE_CONTEXTO\}/);
});

test("nenhuma tela da Central lê as conversas entre moradores e proprietários", () => {
  const achadas: string[] = [];
  const andar = (d: string) => {
    for (const n of readdirSync(d)) {
      const p = join(d, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (/\.(ts|tsx)$/.test(n) && fonte(p).match(/from\("(conversations|messages)"\)|rpc\("[a-z_]*conversa[a-z_]*"/)) achadas.push(p);
    }
  };
  andar("src/app/(dashboard)/admin");
  assert.deepEqual(achadas, []);
});
