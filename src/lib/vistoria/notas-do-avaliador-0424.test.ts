/*
  §83 (decisão do coordenador, 19/12/2026; falha B: um número de reputação público que engana). A regra: conta-se e
  faz-se a média da MESMA coisa, as notas dos proprietários. A média aparece só com MINIMO_AVALIACOES_PARA_MEDIA (5) ou
  mais notas, igual no público e no cartão do perfil. Os rótulos: «{n} imóveis avaliados» (os laudos) e
  «4,8 ({m} notas de proprietários)». O «5 avaliações» ao lado da média sai, porque misturava laudos com notas.
  A contagem das notas vem da 0424 (notas_conduta, nas duas funções públicas).
  A prova: um avaliador com 5 laudos e 1 nota não mostra média em lado nenhum; com 5 notas, mostra a mesma média nos
  dois sítios.
  Roda: node --test --experimental-strip-types src/lib/vistoria/notas-do-avaliador-0424.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TEXTO_NOTA_A_PARTIR_DE, notaVisivelDoAvaliador, reputacaoNoCartao, textoDaMediaDoAvaliador } from "./vitrine-avaliadores.ts";
import { descricaoDoAvaliador } from "./descricao-avaliador.ts";
import { linhaDeTermos } from "./escolha.ts";
import { pecaDasNotasDoAvaliador } from "../perfil/numeros-de-confianca.ts";
import { estrelasDaNota } from "../conta/tela-avaliacoes.ts";

const ler = (f: string) => fonteSemComentarios(readFileSync(new URL(f, import.meta.url), "utf8"));

test("N1: a média conta as NOTAS (notas_conduta), não os laudos: 1 a 4 notas, nenhuma; 5 ou mais, a média", () => {
  for (const m of [0, 1, 2, 3, 4]) assert.equal(notaVisivelDoAvaliador(m, 4.7), null, `${m} notas`);
  for (const m of [5, 6, 30]) assert.equal(notaVisivelDoAvaliador(m, 4.7), 4.7, `${m} notas`);
  assert.equal(notaVisivelDoAvaliador(9, null), null);
});

test("N2: o rótulo da média é o do cartão do perfil: «4,7 (5 notas de proprietários)», o mesmo texto nos dois sítios", () => {
  assert.equal(textoDaMediaDoAvaliador(4.7, 5), "4,7 (5 notas de proprietários)");
  assert.equal(textoDaMediaDoAvaliador(4.7, 5), pecaDasNotasDoAvaliador({ media: 4.7, n: 5 }));
  assert.equal(textoDaMediaDoAvaliador(4, 12), "4,0 (12 notas de proprietários)");
});

test("N3 (a prova): 5 laudos e 1 nota — nenhuma média em lado nenhum (escolha do dono, termos, partilha, cartão)", () => {
  const laudos = 5;
  const notas = 1;
  const nota = 4.7;
  const rep = reputacaoNoCartao(laudos, notas, nota);
  assert.equal(rep.cheias, 0, "estrelas vazias");
  assert.equal(rep.novo, false);
  assert.doesNotMatch(rep.texto, /4,7/);
  assert.doesNotMatch(rep.texto, /avaliaç/, "o «N avaliações» sai");
  assert.equal(rep.texto, "5 imóveis avaliados");
  assert.doesNotMatch(linhaDeTermos({ notaConduta: nota, avaliacoesConduta: notas }), /4,7/, "o leitor de tela também não ouve a média");
  assert.doesNotMatch(descricaoDoAvaliador({ numero: "UDI-009", cidade: "Uberlândia", credenciado: true, avaliacoesFeitas: laudos, notasConduta: notas, notaConduta: nota }), /nota de conduta/);
  assert.equal(notaVisivelDoAvaliador(notas, nota), null, "os perfis públicos e a vitrine leem esta regra");
  assert.doesNotMatch(pecaDasNotasDoAvaliador({ media: nota, n: notas }), /4,7/, "o cartão do perfil");
});

test("N3 (a prova): 5 notas — a mesma média, com o mesmo rótulo, no público e no cartão do perfil", () => {
  const notas = 5;
  const nota = 4.7;
  const noCartao = pecaDasNotasDoAvaliador({ media: nota, n: notas });
  const visivel = notaVisivelDoAvaliador(notas, nota);
  assert.ok(visivel != null);
  assert.equal(textoDaMediaDoAvaliador(visivel, notas), noCartao);
  // Mesmo com 1 laudo só (vários pedidos do mesmo imóvel), a média vem das notas.
  assert.deepEqual(reputacaoNoCartao(1, notas, nota), { novo: false, cheias: estrelasDaNota(nota), texto: noCartao });
  assert.equal(linhaDeTermos({ notaConduta: nota, avaliacoesConduta: notas }), `conduta 4,7 · ${notas} notas de proprietários`);
  assert.match(descricaoDoAvaliador({ numero: "UDI-009", cidade: "Uberlândia", credenciado: true, avaliacoesFeitas: 1, notasConduta: notas, notaConduta: nota }), /e a nota de conduta\.$/);
});

test("N4: abaixo de 5 notas, os rótulos não misturam laudos com notas", () => {
  assert.equal(reputacaoNoCartao(1, 0, null).texto, "1 imóvel avaliado");
  assert.equal(reputacaoNoCartao(3, 2, 4.9).texto, "3 imóveis avaliados");
  assert.deepEqual(reputacaoNoCartao(0, 0, null), { novo: true, cheias: 0, texto: "Novo na Viva" });
  assert.equal(linhaDeTermos({ notaConduta: 4.9, avaliacoesConduta: 1 }), "1 nota de proprietário");
  assert.equal(linhaDeTermos({ notaConduta: 4.9, avaliacoesConduta: 4 }), "4 notas de proprietários");
  assert.equal(linhaDeTermos({ notaConduta: null, avaliacoesConduta: 0 }), "sem avaliações de conduta ainda");
  assert.equal(TEXTO_NOTA_A_PARTIR_DE, "A nota aparece a partir de 5 notas de proprietários.");
});

test("N5: as telas leem notas_conduta das funções públicas e já não escrevem «avaliações» ao lado da média", () => {
  const pagina = ler("../../app/(public)/avaliadores/[numero]/page.tsx");
  assert.equal((pagina.match(/notas_conduta: number/g) ?? []).length, 2, "os dois tipos (credenciado e piloto) leem a coluna");
  assert.match(pagina, /notaVisivelDoAvaliador\(a\.notas_conduta, notaPublicada\)/);
  assert.match(pagina, /notaVisivelDoAvaliador\(perfil\.notas_conduta, notaPublicada\)/);
  assert.equal((pagina.match(/textoDaMediaDoAvaliador\(nota, /g) ?? []).length, 2, "os dois perfis mostram o rótulo das notas");
  assert.doesNotMatch(pagina, /de 5<\/span>|`\$\{nota\.toLocaleString\("pt-BR"\)\} de 5`/, "o «4,8 de 5» sai");
  assert.doesNotMatch(pagina, /<\/span> avaliações/, "o «N avaliações» do piloto sai");
  assert.match(pagina, /textoImoveisAvaliados\(perfil\.avaliacoes_feitas\)|imoveisAvaliados/);
  assert.match(pagina, /notasConduta: Number\(quem\.notas_conduta\) \|\| 0/, "a descrição de partilha conta as notas");

  const servidor = ler("./vitrine-servidor.ts");
  assert.match(servidor, /notasConduta: Number\(a\.notas_conduta\) \|\| 0/);

  const vitrine = ler("../../components/vistoria/vitrine-avaliadores.tsx");
  assert.match(vitrine, /notaVisivelDoAvaliador\(c\.notasConduta, c\.notaConduta\)/);
  assert.match(vitrine, /textoDaMediaDoAvaliador\(nota, c\.notasConduta\)/);
  assert.match(vitrine, /textoImoveisAvaliados\(c\.avaliacoesFeitas\)/);
  assert.doesNotMatch(vitrine, /textoAvaliacoes\(/);

  const bloco = ler("../../components/vistoria/bloco-avaliacao-dono.tsx");
  assert.match(bloco, /notas_conduta: number/);
  // NT-1 da Pista 4 (#4911): a origem da contagem — as notas vêm de notas_conduta, nunca de avaliacoes_feitas.
  assert.match(bloco, /const notas = Number\(pub\?\.notas_conduta\) \|\| 0;/);
  assert.match(bloco, /avaliacoesConduta: notas/);
  assert.match(bloco, /reputacaoNoCartao\(Number\(pub\?\.avaliacoes_feitas \?\? 0\), notas, nota\)/);
  assert.doesNotMatch(bloco, /Math\.max\(1, Number\(pub\?\.avaliacoes_feitas/, "os laudos já não passam por notas");
});
