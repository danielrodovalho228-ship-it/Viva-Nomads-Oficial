/**
 * E1778 (ORDEM-DUET-1778): a corrida completa da main a276f01bc caiu em 5 specs. Quatro delas fixavam um
 * comportamento que um item APROVADO mudou (veredicto A). Esta trava prende cada asserção nova à fonte aprovada.
 *   - t1770 (E718): o botão "Pedir ajuda para publicar" leva a DESTINO_PEDIR_AJUDA (P1, PR 4319).
 *   - t277: o cartão diz "Livre agora" / "Livre a partir de …" (E1306, PR 4324; texto do coordenador, 03/12).
 *   - t67: a folha "Mais filtros" não tem mais o grupo "Estadia" (I1, PR 4334; decisão do coordenador, 03/12, opção a).
 *   - t118: o limite de 155 caracteres da description continua para todas as páginas. A única exceção é o texto
 *     literal da /buscar em pré-lançamento (E1297-c, PR 4327; texto do coordenador, 03/12, 189 caracteres).
 * Roda: node --test tests/laboratorio/e1778-asercoes-aprovadas.test.ts
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DESTINO_PEDIR_AJUDA } from "../../src/lib/anuncio/pedir-ajuda.ts";
import { descricaoBuscar } from "../../src/lib/seo/descricoes-pre-lancamento.ts";

const spec = (n: string) => readFileSync(`tests/e2e/specs/${n}`, "utf8");

test("t1770: o link 'Pedir ajuda para publicar' espera o destino do P1, lido da fonte", () => {
  const s = spec("t1770-e718-e726-prova-de-tela.spec.ts");
  const linha = s.split("\n").find((l) => l.includes('"Pedir ajuda para publicar"') && l.includes("toHaveAttribute"));
  assert.ok(linha, "a asserção do href existe");
  assert.ok(linha.includes(`"href", "${DESTINO_PEDIR_AJUDA}"`), `espera ${DESTINO_PEDIR_AJUDA}`);
});

test("t277: o rótulo do cartão é 'Livre …' (E1306), nunca 'Disponível …'", () => {
  const s = spec("t277-preco-grade-47.spec.ts");
  const linha = s.split("\n").find((l) => l.includes('getByTestId("cartao-disponivel")') && l.includes("toHaveText"));
  assert.ok(linha, "a asserção do rótulo existe");
  assert.match(linha, /toHaveText\(\/\^Livre \(agora\|a partir de /);
  assert.doesNotMatch(linha, /Disponível/);
});

test("t67: a folha 'Filtros' não exige 'Estadia' e passa a proibi-la (I1)", () => {
  const s = spec("t67-busca-celular.spec.ts");
  const exige = s.split("\n").find((l) => l.includes('"Quartos"') && l.includes("toContainText(t)") && !l.includes(".not."));
  const proibe = s.split("\n").find((l) => l.includes("not.toContainText(t)") && l.includes('"Estadia"'));
  assert.ok(exige, "a lista do que a folha mostra existe");
  assert.doesNotMatch(exige, /"Estadia"/);
  assert.ok(proibe, "'Estadia' está na lista do que a folha não mostra");
});

test("t118: a exceção dos 155 caracteres é só o texto literal aprovado da /buscar", () => {
  const s = spec("t118-varredura-texto.spec.ts");
  const m = s.match(/const DESCRICAO_BUSCAR_APROVADA_E1297C =\s*"([^"]+)";/);
  assert.ok(m, "a exceção nomeada existe, com o texto literal");
  assert.equal(m[1], descricaoBuscar(true), "o literal é o texto aprovado que a /buscar serve");
  assert.equal([...m[1]].length, 189);
  assert.match(s, /achadoTamanhoDescription\(metas\[0\] === DESCRICAO_BUSCAR_APROVADA_E1297C \? "" : metas\[0\]\)/);
  // O limite em si não mudou.
  assert.match(readFileSync("src/lib/varredura-texto.ts", "utf8"), /export function achadoTamanhoDescription\(description: string \| null \| undefined, limite = 155\)/);
});
