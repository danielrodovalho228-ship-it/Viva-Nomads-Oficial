/*
  A4, só a parte da página pública (ranking do embaraço; coordenador 03/12, ordem do Gerente 04/12): a página de
  credenciamento mostra como é a avaliação de teste e o que o laudo traz. "Nada inventado": os passos seguem o processo do
  código (pedido → conferência → avaliação de teste num imóvel de teste → revisão → ativo, E30/E690) e cada linha de
  "O que o laudo traz" aponta para uma secção REAL do modelo do laudo (conteudoLaudo). Sem exemplo de laudo: não há
  exemplo aprovado para divulgação — fica a descrição. Sem valores nem preços (a pista não toca em dinheiro).
  Roda: node --test src/lib/vistoria/a4-avaliacao-de-teste.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PASSOS_AVALIACAO_TESTE, O_QUE_O_LAUDO_TRAZ, TITULO_AVALIACAO_TESTE, TITULO_LAUDO } from "./avaliacao-de-teste.ts";
import { conteudoLaudo } from "./laudo-documento.ts";
import { ROTULO_RESULTADO } from "./laudo.ts";

/** Um laudo montado pelo modelo real, só para ler as secções que ele tem (nada disto vai para a página). */
const laudo = conteudoLaudo({
  imovel: "—", cidade: "—", visitaEm: "2026-12-01T12:00:00Z", avaliador: { nomeCurto: "—", numero: "—" },
  resultado: { resultado: "aprovado", graves: [], ressalvas: [] } as never, nivel: "essencial" as never, resumo: [], naoConformes: [], ruido: null,
  internet: [], prazoRessalvaAte: null, motivoVersao: null, termoAssinatura: "—",
});
const rotulosDoQuadro = laudo.quadro!.map(([r]) => r);
const secoesDoCorpo = laudo.corpo.filter((l) => l === l.toUpperCase() && /[A-Z]/.test(l));

test("A4: os passos da avaliação de teste, na ordem do processo", () => {
  assert.equal(TITULO_AVALIACAO_TESTE, "Como é a avaliação de teste");
  assert.equal(PASSOS_AVALIACAO_TESTE.length, 4);
  assert.match(PASSOS_AVALIACAO_TESTE[0], /pedido de credenciamento/);
  assert.match(PASSOS_AVALIACAO_TESTE[1], /imóvel de teste/);
  assert.match(PASSOS_AVALIACAO_TESTE[2], /checklist da Viva/);
  assert.match(PASSOS_AVALIACAO_TESTE[3], /revis/);
  assert.match(PASSOS_AVALIACAO_TESTE[3], /ativo/);
});

test("A4: cada linha de 'O que o laudo traz' existe no modelo do laudo (nada inventado)", () => {
  assert.equal(TITULO_LAUDO, "O que o laudo traz");
  for (const l of O_QUE_O_LAUDO_TRAZ) {
    assert.ok(l.quadro.length + l.secoes.length > 0, l.texto);
    for (const q of l.quadro) assert.ok(rotulosDoQuadro.includes(q), `quadro: ${q}`);
    for (const s of l.secoes) assert.ok(secoesDoCorpo.includes(s), `secção: ${s}`);
  }
  // As secções do corpo do modelo estão todas descritas (o que o laudo traz, sem esquecer nenhuma).
  const descritas = new Set(O_QUE_O_LAUDO_TRAZ.flatMap((l) => l.secoes));
  for (const s of secoesDoCorpo) assert.ok(descritas.has(s), `secção sem descrição: ${s}`);
  // Os resultados possíveis saem dos rótulos do modelo.
  const resultado = O_QUE_O_LAUDO_TRAZ.find((l) => l.quadro.includes("Resultado"))!;
  for (const r of Object.values(ROTULO_RESULTADO)) assert.match(resultado.texto, new RegExp(r, "i"));
});

test("A4: sem dinheiro e sem exemplo inventado", () => {
  const tudo = [...PASSOS_AVALIACAO_TESTE, ...O_QUE_O_LAUDO_TRAZ.map((l) => l.texto)].join(" ");
  assert.doesNotMatch(tudo, /R\$|valor|preço|pag|taxa|cobr/i);
  assert.doesNotMatch(tudo, /[A-Z]{3}-\d{3}|VIS-\d{4}/);
});

test("A4: a página de credenciamento mostra o bloco, entre 'Como é pago' e a faixa final", () => {
  const p = readFileSync(new URL("../../app/(public)/parceiros/avaliadores/page.tsx", import.meta.url), "utf8");
  const i = (s: string) => p.indexOf(s);
  assert.ok(i('data-testid="recrutamento-teste"') > i('data-testid="recrutamento-pagamento"'));
  assert.ok(i('data-testid="recrutamento-teste"') < i('data-testid="recrutamento-faixa"'));
  assert.match(p, /PASSOS_AVALIACAO_TESTE\.map/);
  assert.match(p, /O_QUE_O_LAUDO_TRAZ\.map/);
});
