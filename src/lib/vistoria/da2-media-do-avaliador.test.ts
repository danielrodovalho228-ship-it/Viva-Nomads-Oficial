/*
  DA-2 (ordem do Gerente, 19/12): a média do avaliador (a nota de conduta) só se mostra a partir de 5 avaliações, pela
  constante já fundida MINIMO_AVALIACOES_PARA_MEDIA (lib/anuncio/pagina-nova.ts), a mesma regra da nota do imóvel. Abaixo,
  fica só a contagem. O "Novo na Viva" não muda (vem da nota publicada, escondida ou não). O comentário da constante,
  que a dava só como regra do imóvel, fica corrigido.
  A contagem é a que as telas já mostram ao lado da nota ("N avaliações": avaliacoes_feitas). Ver as Dúvidas do PR.
  §83 (coordenador, 19/12): a contagem passou a ser a das NOTAS (notas_conduta, 0424); ver notas-do-avaliador-0424.test.ts.
  Roda: node --test src/lib/vistoria/da2-media-do-avaliador.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { MINIMO_AVALIACOES_PARA_MEDIA } from "../anuncio/pagina-nova.ts";
import { TEXTO_NOTA_A_PARTIR_DE, notaVisivelDoAvaliador, novoNaViva, reputacaoNoCartao } from "./vitrine-avaliadores.ts";
import { descricaoDoAvaliador } from "./descricao-avaliador.ts";
import { estrelasDaNota } from "../conta/tela-avaliacoes.ts";

const bruto = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const ler = (f: string) => fonteSemComentarios(bruto(f));

test("DA2-1: a nota do avaliador só a partir de MINIMO_AVALIACOES_PARA_MEDIA (5); abaixo, nenhuma", () => {
  assert.equal(MINIMO_AVALIACOES_PARA_MEDIA, 5);
  for (const n of [0, 1, 2, 3, 4]) assert.equal(notaVisivelDoAvaliador(n, 4.8), null, `${n} avaliações`);
  for (const n of [5, 6, 40]) assert.equal(notaVisivelDoAvaliador(n, 4.8), 4.8, `${n} avaliações`);
  assert.equal(notaVisivelDoAvaliador(12, null), null, "sem nota publicada, nada");
  assert.equal(notaVisivelDoAvaliador(Number.NaN, 4.8), null);
  // A fonte é a constante fundida, não um número escrito outra vez.
  const vit = ler("./vitrine-avaliadores.ts");
  assert.match(vit, /import \{ MINIMO_AVALIACOES_PARA_MEDIA \} from "\.\.\/anuncio\/pagina-nova\.ts";/);
  // ASSERÇÃO ALTERADA (§83): a regra conta as NOTAS (notas_conduta), não os laudos.
  assert.match(vit, /Number\(notasConduta\) >= MINIMO_AVALIACOES_PARA_MEDIA/);
});

test("DA2-2: o cartão da escolha do dono — abaixo de 5, só a contagem, estrelas vazias; o «Novo na Viva» não muda", () => {
  // ASSERÇÃO ALTERADA (§83): o cartão recebe os laudos e as notas; a média conta as notas e leva o rótulo delas;
  // abaixo de 5 notas, «{n} imóveis avaliados» (o «N avaliações» misturava laudos com notas).
  assert.deepEqual(reputacaoNoCartao(3, 3, 4.8), { novo: false, cheias: 0, texto: "3 imóveis avaliados" });
  assert.deepEqual(reputacaoNoCartao(4, 4, 5), { novo: false, cheias: 0, texto: "4 imóveis avaliados" });
  assert.deepEqual(reputacaoNoCartao(5, 5, 4.8), { novo: false, cheias: estrelasDaNota(4.8), texto: "4,8 (5 notas de proprietários)" });
  assert.deepEqual(reputacaoNoCartao(5, 1, 4.8), { novo: false, cheias: 0, texto: "5 imóveis avaliados" }, "5 laudos e 1 nota: sem média");
  assert.deepEqual(reputacaoNoCartao(0, 0, null), { novo: true, cheias: 0, texto: "Novo na Viva" });
  assert.equal(novoNaViva(0, 4.8), false, "a nota publicada, mesmo escondida, tira o «Novo na Viva»");
});

test("DA2-3: a descrição de partilha só fala da nota quando a página a mostra", () => {
  const base = { numero: "UDI-003", cidade: "Uberlândia", credenciado: true };
  assert.equal(
    // ASSERÇÃO ALTERADA (§83): a descrição conta as notas (notasConduta).
    descricaoDoAvaliador({ ...base, avaliacoesFeitas: 3, notasConduta: 3, notaConduta: 4.8 }),
    "Avaliador credenciado nº UDI-003 da Viva Nomads em Uberlândia. Avalia imóveis mobiliados pelo checklist da Viva; o perfil mostra as avaliações feitas.",
  );
  assert.equal(
    descricaoDoAvaliador({ ...base, avaliacoesFeitas: 5, notasConduta: 5, notaConduta: 4.8 }),
    "Avaliador credenciado nº UDI-003 da Viva Nomads em Uberlândia. Avalia imóveis mobiliados pelo checklist da Viva; o perfil mostra as avaliações feitas e a nota de conduta.",
  );
});

test("DA2-4: as telas leem a nota pela regra (vitrine, perfil do credenciado e perfil do piloto)", () => {
  const vit = ler("../../components/vistoria/vitrine-avaliadores.tsx");
  // ASSERÇÃO ALTERADA (§83): as telas contam as notas e mostram a média com o rótulo delas.
  assert.match(vit, /const nota = notaVisivelDoAvaliador\(c\.notasConduta, c\.notaConduta\);/);
  assert.match(vit, /\{nota != null && <span className="font-semibold">\{textoDaMediaDoAvaliador\(nota, c\.notasConduta\)\}<\/span>\}/);
  assert.doesNotMatch(vit, /c\.notaConduta\.toLocaleString/);
  const perfil = ler("../../app/(public)/avaliadores/[numero]/page.tsx");
  assert.equal((perfil.match(/const nota = notaVisivelDoAvaliador\((a|perfil)\.notas_conduta, notaPublicada\);/g) ?? []).length, 2);
  assert.equal((perfil.match(/const novo = novoNaViva\((a|perfil)\.avaliacoes_feitas, notaPublicada\);/g) ?? []).length, 2);
  // Sem nota à vista: "Ainda sem avaliações de conduta" só quando não há nenhuma; com nota escondida, diz a partir de quando aparece.
  assert.match(perfil, /\{nota != null \? textoDaMediaDoAvaliador\(nota, notas\) : notaPublicada != null \? TEXTO_NOTA_A_PARTIR_DE : "Ainda sem avaliações de conduta"\}/);
  assert.equal(TEXTO_NOTA_A_PARTIR_DE, "A nota aparece a partir de 5 notas de proprietários.");
  assert.match(perfil, /\{nota != null && <span data-testid="avaliador-nota">· \{textoDaMediaDoAvaliador\(nota, notas\)\}<\/span>\}/);
  const desc = ler("./descricao-avaliador.ts");
  assert.match(desc, /notaVisivelDoAvaliador\(a\.notasConduta, a\.notaConduta\) == null \? "as avaliações feitas"/);
});

test("DA2-5: o comentário da constante diz a regra inteira (o imóvel e o avaliador), não só a do imóvel", () => {
  const f = bruto("../anuncio/pagina-nova.ts");
  assert.doesNotMatch(f, /a média das avaliações do imóvel só a partir de 5 avaliações\. \*\//);
  assert.match(
    f,
    /\/\*\* Regra decidida: a média das avaliações só se mostra a partir de 5; abaixo, só a contagem\. Vale para a nota do imóvel \(textoNotaPublica, Reviews\) e para a do avaliador \(notaVisivelDoAvaliador, DA-2\)\. \*\/\nexport const MINIMO_AVALIACOES_PARA_MEDIA = 5;/,
  );
});

// DA-2 do #4839 (a nota da Pista 4): os números do avaliador do cartão "Seu perfil público" e da linha pública. Aqui a
// contagem é a das notas dos proprietários (n); a média só a partir de 5, abaixo só a contagem.
import { linhaResumoAvaliador, numerosDoPapel, pecaDasNotasDoAvaliador } from "../perfil/numeros-de-confianca.ts";

const av = (imoveisAvaliados: number, notas: { media: number; n: number } | null) => ({ imoveisAvaliados, notas, desde: "2025-03-10T12:00:00Z" });
const textos = (a: ReturnType<typeof av>) => {
  const r = numerosDoPapel({ papel: "avaliador", avaliador: a });
  return r.estado === "numeros" ? r.numeros.map((x) => x.texto) : r;
};

test("DA2-6: os números do avaliador — abaixo de 5 notas, só a contagem; a partir de 5, a média", () => {
  assert.equal(pecaDasNotasDoAvaliador({ media: 4.8, n: 1 }), "1 nota de proprietário");
  assert.equal(pecaDasNotasDoAvaliador({ media: 4.8, n: 4 }), "4 notas de proprietários");
  assert.equal(pecaDasNotasDoAvaliador({ media: 4.8, n: 5 }), "4,8 (5 notas de proprietários)");
  assert.deepEqual(textos(av(3, { media: 4.5, n: 2 })), ["3 imóveis avaliados", "2 notas de proprietários"]);
  assert.deepEqual(textos(av(9, { media: 4.5, n: 6 })), ["9 imóveis avaliados", "4,5 (6 notas de proprietários)"]);
  assert.equal(linhaResumoAvaliador(av(3, { media: 4.5, n: 2 })), "3 imóveis avaliados · 2 notas de proprietários · Na Viva desde março de 2025");
  const fonte = ler("../perfil/numeros-de-confianca.ts");
  assert.match(fonte, /import \{ MINIMO_AVALIACOES_PARA_MEDIA \} from "\.\.\/anuncio\/pagina-nova\.ts";/);
  assert.match(fonte, /r\.n >= MINIMO_AVALIACOES_PARA_MEDIA \? textoNotasDeProprietarios\(r\)/);
  assert.match(fonte, /out\.push\(\{ chave: "notas", texto: pecaDasNotasDoAvaliador\(a\.notas\) \}\)/);
});

test("DA2-7: o comentário de numerosDoAvaliador deixa de dizer «a mesma regra da página pública» e diz a diferença", () => {
  const f = bruto("../data/confianca-do-perfil.ts");
  assert.doesNotMatch(f, /a mesma regra da página pública/);
  assert.match(f, /NÃO é a contagem da página pública/);
});
