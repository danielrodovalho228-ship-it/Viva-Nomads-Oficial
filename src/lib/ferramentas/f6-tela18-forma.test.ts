/*
  E1471 F6+, tela 18 na forma do mockup (veredito DEFEITO da Pista 4 à F6, comentário 7717579466: "a tela 18 tem os
  passos e a peça antiga a mais"). O painel "A sua verificação" passa a estado (título e linhas rótulo → valor, uma ação
  só), e a peça antiga do demo ("Construa a confiança…", com os três tópicos) sai: o botão de verificar fica no painel.
  Roda: node --test src/lib/ferramentas/f6-tela18-forma.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { estadoDaVerificacao } from "../identidade/estado-da-verificacao.ts";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const TELA = fonteSemComentarios(readFileSync(new URL("../../app/(dashboard)/dashboard/verificacao/page.tsx", import.meta.url), "utf8"));
const demo = () => TELA.slice(TELA.indexOf("function DemoFlow"), TELA.indexOf("function Bullet"));

test("E1: confirmada — o título do mockup e as linhas com o valor, sem ação", () => {
  const e = estadoDaVerificacao({ estado: "confirmada", validoAte: "2027-11-20T00:00:00Z", vencidaEm: null, acao: null });
  assert.equal(e.titulo, "Identidade confirmada");
  assert.equal(e.tom, "ok");
  assert.deepEqual(e.linhas.map((l) => l.rotulo), ["Documento com foto", "Prova de vida", "Validade"]);
  assert.match(e.linhas[2].valor, /^Válida até /);
  assert.equal(e.acao, null);
});

test("E2: por fazer, vencida e sem leitura — o título diz o estado e a ação é uma só", () => {
  const breve = estadoDaVerificacao({ estado: "em_breve", validoAte: null, vencidaEm: null, acao: null });
  assert.deepEqual([breve.titulo, breve.tom, breve.acao?.tipo], ["Ainda não verificada", "pendente", "avisar"]);
  const venc = estadoDaVerificacao({ estado: "vencida", validoAte: null, vencidaEm: null, acao: { texto: "Confirmar de novo", href: "/dashboard/verificacao" } });
  assert.deepEqual([venc.titulo, venc.acao?.tipo, venc.acao?.texto], ["Identidade vencida", "verificar", "Confirmar de novo"]);
  const nada = estadoDaVerificacao(null);
  assert.deepEqual([nada.tom, nada.acao?.tipo], ["sem_leitura", "tentar"]);
});

test("E3: a tela desenha o estado, não os passos; o demo sem a peça antiga e com o botão no painel", () => {
  assert.doesNotMatch(TELA, /function PassosDaVerificacao|data-testid="verificacao-passos?"|SELO_DO_PASSO/);
  assert.match(TELA, /function EstadoDaVerificacaoPainel\(/);
  assert.match(TELA, /data-testid="verificacao-estado"/);
  assert.match(TELA, /data-testid="verificacao-estado-linha"/);
  assert.match(TELA, /data-testid="verificacao-como-funciona"/);
  assert.doesNotMatch(demo(), /\{copy\.heading\}|<Bullet>/);
  assert.match(demo(), /<EstadoDaVerificacaoPainel[\s\S]*?id="verificacao-acao"[\s\S]*?onClick=\{verify\}/);
});

/* A conta de teste (o fluxo que o laboratório vê) repetia a mesma peça: o escudo e "Construa a confiança do seu
   anúncio" / "Crie seu passaporte de locação". Sai em todos os fluxos; a explicação e o botão da verificação ficam. */
test("E4: a peça antiga sai de todos os fluxos, e o teste continua com a explicação e o botão", () => {
  assert.doesNotMatch(TELA, /Construa a confiança|passaporte de locação|copy\.heading|heading:/);
  const teste = TELA.slice(TELA.indexOf("function TesteFlow"), TELA.indexOf("function RealNaoVerificado"));
  assert.match(teste, /a verificação é <strong>simulada<\/strong>/);
  assert.match(teste, /<Button id="verificacao-acao" variant="gold"[^>]*data-testid="verificacao-teste-verificar"/);
});
