/*
  Frente (c) do fecho do menu, PR 2 (§45/§46, 18/12): os TEXTOS das páginas partilhadas falam com o modo aberto.
  As páginas partilhadas (Ferramentas, Simulador, Mensagens) abrem no modo em uso (§44, troca silenciosa) e não trocam o
  modo. O texto delas acompanha esse modo: no Morador não se fala só a quem anuncia; no Proprietário não se manda buscar
  imóvel. Os cartões e os destinos não mudam (só os textos).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TEXTOS_FERRAMENTAS, SUBTITULO_SIMULADOR, ACOES_MENSAGENS_VAZIO, textoDoModo } from "./textos-por-modo.ts";

const ler = (p: string) => readFileSync(new URL(`../../../${p}`, import.meta.url), "utf8");
const MODOS = ["tenant", "owner"] as const;
// O que só faz sentido para quem anuncia, dito como se fosse da pessoa.
const SO_DO_DONO = /seus imóveis|seu anúncio|os seus números|para os interessados|antes de anunciar/i;

test("textoDoModo: cada modo lê o seu texto; os dois são diferentes", () => {
  const t = { tenant: "do morador", owner: "do dono" };
  assert.equal(textoDoModo(t, "tenant"), "do morador");
  assert.equal(textoDoModo(t, "owner"), "do dono");
});

test("Ferramentas: o subtítulo e as introduções dos grupos têm uma versão por modo, e a do morador não fala só ao dono", () => {
  for (const chave of ["subtitulo", "analise", "fechamento", "protecao", "operar"] as const) {
    const t = TEXTOS_FERRAMENTAS[chave];
    for (const m of MODOS) assert.ok(t[m].length > 10, `${chave}/${m} vazio`);
    assert.notEqual(t.tenant, t.owner, `${chave}: o morador lê o mesmo texto do dono`);
    assert.doesNotMatch(t.tenant, SO_DO_DONO, `${chave}: o texto do morador fala só a quem anuncia`);
  }
  // O texto do dono é o que já estava na página (nada muda para quem está no modo Proprietário).
  assert.equal(TEXTOS_FERRAMENTAS.subtitulo.owner, "Tudo o que ajuda você a analisar, fechar e proteger a locação — em um só lugar.");
  assert.equal(TEXTOS_FERRAMENTAS.analise.owner, "Entenda o retorno antes de anunciar ou de investir em móveis.");
});

test("Simulador: o subtítulo do morador diz para quem é a conta; o do dono fica o de antes", () => {
  assert.equal(SUBTITULO_SIMULADOR.owner, "Rentabilidade, comparação com o contrato tradicional e retorno da mobília numa conta só, com os seus números.");
  assert.match(SUBTITULO_SIMULADOR.tenant, /quem pensa em anunciar/);
  assert.doesNotMatch(SUBTITULO_SIMULADOR.tenant, SO_DO_DONO);
});

test("Mensagens sem conversa: o morador busca imóvel; o dono vê os pedidos de moradia e o como funciona do dono", () => {
  assert.deepEqual(ACOES_MENSAGENS_VAZIO.tenant, { botao: { rotulo: "Buscar imóveis", href: "/buscar" }, comoFunciona: "/como-funciona#para-inquilinos" });
  assert.equal(ACOES_MENSAGENS_VAZIO.owner.comoFunciona, "/como-funciona#para-proprietarios");
  assert.notEqual(ACOES_MENSAGENS_VAZIO.owner.botao.href, "/buscar");
  assert.match(ACOES_MENSAGENS_VAZIO.owner.botao.rotulo, /pedidos de moradia/i);
});

test("as páginas usam os textos por modo (nenhum texto de um modo só escrito à mão)", () => {
  const ferr = ler("src/app/(dashboard)/dashboard/ferramentas/page.tsx");
  assert.doesNotMatch(ferr, /subtitle="Tudo o que ajuda você/);
  assert.match(ferr, /<TextoDoModo textos=\{TEXTOS_FERRAMENTAS\.subtitulo\} \/>/);
  for (const g of ["analise", "fechamento", "protecao"]) assert.doesNotMatch(ferr, new RegExp(`id: "${g}",\\s*titulo: "[^"]+",\\s*texto: "`), `grupo ${g} com texto fixo`);
  assert.match(ferr, /<TextoDoModo textos=\{TEXTOS_FERRAMENTAS\[g\.id\]\} \/>/);
  assert.match(ferr, /<TextoDoModo textos=\{TEXTOS_FERRAMENTAS\.operar\} \/>/);
  const sim = ler("src/app/(dashboard)/dashboard/simulador/page.tsx");
  assert.match(sim, /subtitle=\{textoDoModo\(SUBTITULO_SIMULADOR, mode\)\}/);
  assert.match(sim, /const \{ mode \} = useViewMode\(\);/);
  // O componente do texto lê o modo aberto (o mesmo do 1º quadro do servidor), nunca um modo fixo.
  const comp = ler("src/components/painel/texto-do-modo.tsx");
  assert.match(comp, /const \{ mode \} = useViewMode\(\);\s*return <>\{textoDoModo\(textos, mode\)\}<\/>;/);
  const msg = ler("src/app/(dashboard)/dashboard/mensagens/messages-client.tsx");
  assert.match(msg, /const acoesVazio = ACOES_MENSAGENS_VAZIO\[modoDaCaixa\];/);
  assert.doesNotMatch(msg, /<ButtonLink href="\/buscar" variant="secondary" size="sm">/);
  assert.doesNotMatch(msg, /href="\/como-funciona#para-inquilinos"/);
});
