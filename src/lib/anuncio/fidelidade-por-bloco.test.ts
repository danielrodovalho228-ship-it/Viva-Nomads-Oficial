/*
  Fatia 4 da página nova do anúncio: a medida por bloco (decisão do coordenador, 18/12, opção A), com as cinco cercas:
   1. os blocos cobrem a página toda: a soma dá pelo menos 95% da área;
   2. tapar tem limite: acima de 25% tapado num bloco, o bloco não aprova por píxeis e passa à medida da estrutura;
   3. cada zona tapada tem uma razão de um de três tipos (dados do exemplo, regra decidida, nota de desenho), além da
      moldura (o telefone e o cabeçalho comum a todas as páginas);
   4. o arranjo do conjunto: a ordem dos blocos é a do mockup e o espaço entre vizinhos fica a ±4 px;
   5. cada bloco aprovado fica preso por teste (a lista BLOCOS_APROVADOS e a t9612).
  Roda: node --test src/lib/anuncio/fidelidade-por-bloco.test.ts
*/
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  semZonas,
  LIMIAR_DO_FUNDO,
  ehCorDoFundo,
  arranjoExigido,
  coberturaComFundo,
  COBERTURA_MINIMA,
  FOLGA_ENTRE_BLOCOS,
  LIMITE_TAPADO,
  TIPOS_DE_ZONA,
  cobertura,
  fracaoTapada,
  medirArranjo,
  medirEstrutura,
  modoDoBloco,
  zonaValida,
  type Bloco,
} from "./fidelidade-por-bloco.ts";

const b = (id: string, x: number, y: number, largura: number, altura: number): Bloco => ({ id, caixa: { x, y, largura, altura } });

test("os números das cercas", () => {
  assert.equal(COBERTURA_MINIMA, 0.95);
  assert.equal(LIMITE_TAPADO, 0.25);
  assert.equal(FOLGA_ENTRE_BLOCOS, 4);
  assert.deepEqual(TIPOS_DE_ZONA, ["dados", "regra", "nota", "moldura"]);
});

test("cerca 1: a cobertura conta a área dos blocos e da moldura, sem contar duas vezes o que se sobrepõe", () => {
  const blocos = [b("a", 0, 0, 100, 50), b("b", 0, 50, 100, 40)];
  assert.equal(cobertura(blocos, [], { largura: 100, altura: 100 }), 0.9);
  assert.equal(cobertura(blocos, [{ x: 0, y: 90, largura: 100, altura: 10 }], { largura: 100, altura: 100 }), 1);
  assert.equal(cobertura([b("a", 0, 0, 100, 60), b("b", 0, 40, 100, 60)], [], { largura: 100, altura: 100 }), 1);
});

test("cerca 2: a fração tapada de um bloco, e o modo: píxeis até 25%, estrutura acima", () => {
  const caixa = { x: 0, y: 0, largura: 100, altura: 100 };
  assert.equal(fracaoTapada(caixa, [{ x: 0, y: 0, largura: 50, altura: 50 }]), 0.25);
  assert.equal(fracaoTapada(caixa, [{ x: 0, y: 0, largura: 50, altura: 50 }, { x: 25, y: 25, largura: 50, altura: 50 }]), 0.4375);
  assert.equal(fracaoTapada(caixa, [{ x: 90, y: 90, largura: 50, altura: 50 }]), 0.01, "só conta o que cai dentro do bloco");
  assert.equal(modoDoBloco(0.25), "pixeis");
  assert.equal(modoDoBloco(0.2501), "estrutura");
});

test("cerca 3: uma zona só vale com um tipo da lista e uma razão escrita", () => {
  assert.equal(zonaValida({ tipo: "dados", razao: "pessoas do exemplo UBE-003" }), true);
  assert.equal(zonaValida({ tipo: "regra", razao: "REGRA_CAUCAO" }), true);
  assert.equal(zonaValida({ tipo: "nota", razao: "texto do designer" }), true);
  assert.equal(zonaValida({ tipo: "moldura", razao: "barra de estado" }), true);
  assert.equal(zonaValida({ tipo: "gosto", razao: "fica melhor" }), false);
  assert.equal(zonaValida({ tipo: "dados", razao: "" }), false);
});

test("cerca 4: a ordem dos blocos é a do mockup (por coluna, de cima para baixo)", () => {
  const ref = [b("cabeca", 0, 0, 1000, 100), b("sobre", 0, 110, 600, 50), b("destaques", 0, 170, 600, 50), b("preco", 650, 110, 350, 80)];
  assert.equal(medirArranjo(ref, ref).ordem, true);
  const trocada = [b("cabeca", 0, 0, 1000, 100), b("destaques", 0, 110, 600, 50), b("sobre", 0, 170, 600, 50), b("preco", 650, 110, 350, 80)];
  const r = medirArranjo(ref, trocada);
  assert.equal(r.ordem, false);
  assert.match(r.problemas.join("\n"), /ordem/);
});

test("cerca 4: o espaço entre vizinhos fica a ±4 px do mockup; fora disso falha, com o par nomeado", () => {
  const ref = [b("sobre", 0, 0, 100, 50), b("destaques", 0, 62, 100, 50)];
  assert.equal(medirArranjo(ref, [b("sobre", 0, 0, 100, 50), b("destaques", 0, 66, 100, 50)]).espacos, true);
  const r = medirArranjo(ref, [b("sobre", 0, 0, 100, 50), b("destaques", 0, 67, 100, 50)]);
  assert.equal(r.espacos, false);
  assert.match(r.problemas.join("\n"), /sobre → destaques: 17 px.*12 px/);
});

test("cerca 4: um bloco que falta ou sobra na página é problema do arranjo", () => {
  const ref = [b("sobre", 0, 0, 100, 50), b("destaques", 0, 62, 100, 50)];
  assert.match(medirArranjo(ref, [b("sobre", 0, 0, 100, 50)]).problemas.join("\n"), /falta.*destaques/);
  assert.match(medirArranjo(ref, [...ref, b("extra", 0, 200, 100, 10)]).problemas.join("\n"), /sobra.*extra/);
});

test("cerca 2: a medida da estrutura compara a ordem dos textos, os tamanhos de letra e os espaçamentos", () => {
  const ref = [
    { texto: "Regras da estadia", tamanho: 16.5, peso: 800, espacoAntes: 0 },
    { texto: "Duração", tamanho: 14, peso: 400, espacoAntes: 8 },
  ];
  assert.equal(medirEstrutura(ref, ref).ok, true);
  assert.equal(medirEstrutura(ref, [ref[0], { ...ref[1], espacoAntes: 12 }]).ok, true, "±4 px");
  assert.match(medirEstrutura(ref, [ref[0], { ...ref[1], espacoAntes: 13 }]).problemas.join("\n"), /espaço/);
  assert.match(medirEstrutura(ref, [ref[0], { ...ref[1], tamanho: 15 }]).problemas.join("\n"), /tamanho/);
  assert.match(medirEstrutura(ref, [ref[1], ref[0]]).problemas.join("\n"), /ordem|tamanho/);
  assert.match(medirEstrutura(ref, [ref[0]]).problemas.join("\n"), /quantidade/);
});

test("cerca 1: o fundo só conta como coberto onde está limpo; conteúdo sem bloco fora dos blocos baixa a cobertura", () => {
  // Página 10×10, um bloco 10×5 em cima; o resto é fundo.
  const blocos = [{ id: "a", caixa: { x: 0, y: 0, largura: 10, altura: 5 } }];
  const pagina = { largura: 10, altura: 10 };
  assert.equal(coberturaComFundo(blocos, [], pagina, () => true), 1);
  // Uma faixa 10×2 fora dos blocos não é fundo (conteúdo sem data-bloco): 80% coberto, abaixo de 95%.
  const sujo = (_x: number, y: number) => !(y >= 7 && y < 9);
  assert.equal(coberturaComFundo(blocos, [], pagina, sujo), 0.8);
  // Dentro dos blocos não se pergunta ao fundo.
  assert.equal(coberturaComFundo(blocos, [], pagina, (_x, y) => y >= 5), 1);
  // A moldura também conta.
  assert.equal(coberturaComFundo(blocos, [{ x: 0, y: 7, largura: 10, altura: 2 }], pagina, sujo), 1);
});

test("cerca 4 e 5: o arranjo exigido só fala dos blocos aprovados (falta, ordem e espaço entre vizinhos aprovados)", () => {
  const ref = [b("a", 0, 0, 100, 50), b("b", 0, 62, 100, 50), b("c", 0, 124, 100, 50)];
  // b ainda não aprovado e com espaço errado: não conta enquanto não for aprovado.
  const pag = [b("a", 0, 0, 100, 50), b("b", 0, 80, 100, 50), b("c", 0, 142, 100, 50)];
  assert.deepEqual(arranjoExigido(ref, pag, ["a"]), []);
  assert.deepEqual(arranjoExigido(ref, pag, ["c"]), []);
  // a e b aprovados: o espaço a → b (30 contra 12) falha.
  assert.match(arranjoExigido(ref, pag, ["a", "b"]).join("\n"), /a → b: 30 px.*12 px/);
  // a e c aprovados, não vizinhos no mockup: não se mede o espaço entre eles.
  assert.deepEqual(arranjoExigido(ref, pag, ["a", "c"]), []);
  // um aprovado que falta na página falha.
  assert.match(arranjoExigido(ref, [pag[0]], ["a", "c"]).join("\n"), /falta.*c/);
  // a ordem dos aprovados troca: falha.
  const trocada = [b("a", 0, 200, 100, 50), b("b", 0, 62, 100, 50), b("c", 0, 0, 100, 50)];
  assert.match(arranjoExigido(ref, trocada, ["a", "c"]).join("\n"), /ordem/);
});

test("cerca 4: as colunas juntam os blocos que se sobrepõem na largura (a galeria de ponta a ponta e os cartões a 390)", () => {
  // 390: a galeria começa em x=0 e os cartões em x=14; é tudo uma coluna.
  const ref = [b("galeria", 0, 0, 390, 230), b("sobre", 14, 242, 362, 100), b("barra", 0, 400, 390, 77)];
  const r = medirArranjo(ref, ref);
  assert.ok(r.ok, r.problemas.join("\n"));
  assert.match(medirArranjo(ref, [ref[0], b("sobre", 14, 260, 362, 100), ref[2]]).problemas.join("\n"), /galeria → sobre: 30 px.*12 px/);
  // 1280: a caixa do preço (360 de largura, à direita) é outra coluna; a faixa de ponta a ponta fica na da esquerda.
  const largo = [b("faixa", 26, 0, 1068, 36), b("sobre", 26, 60, 674, 100), b("preco", 734, 60, 360, 500), b("avaliacoes", 26, 172, 674, 100)];
  assert.ok(medirArranjo(largo, largo).ok);
  assert.match(medirArranjo(largo, [largo[0], largo[1], largo[2], b("avaliacoes", 26, 200, 674, 100)]).problemas.join("\n"), /sobre → avaliacoes: 40 px/);
});

test("cerca 1: a cor do fundo é estrita: o branco de um cartão não passa pelo fundo #f4f7f8", () => {
  assert.ok(ehCorDoFundo(244, 247, 248, [244, 247, 248]));
  assert.ok(ehCorDoFundo(242, 245, 247, [244, 247, 248]));
  assert.ok(!ehCorDoFundo(255, 255, 255, [244, 247, 248]));
  assert.equal(LIMIAR_DO_FUNDO, 6);
});

test("cerca 2 com as zonas: na estrutura, os textos tapados saem e o espaço através de uma zona não se compara", () => {
  const it = (texto: string, y: number, altura = 20, espacoAntes = 0) => ({ texto, tamanho: 14, peso: 400, espacoAntes, caixa: { x: 0, y, largura: 100, altura } });
  // título, três linhas de dados (tapadas), o total.
  const ref = [it("título", 0), it("aluguel", 30, 20, 10), it("condomínio", 60, 20, 10), it("contas", 90, 20, 10), it("total", 120, 20, 10)];
  const zonasRef = [{ x: 0, y: 28, largura: 100, altura: 84 }];
  // na página há uma linha de dados só (tapada), e o total vem mais cedo.
  const pag = [it("título", 0), it("valor mensal", 30, 20, 10), it("total", 60, 20, 10)];
  const zonasPag = [{ x: 0, y: 28, largura: 100, altura: 24 }];
  const r = semZonas(ref, zonasRef);
  const p = semZonas(pag, zonasPag);
  assert.deepEqual(r.map((x) => x.texto), ["título", "total"]);
  assert.deepEqual(p.map((x) => x.texto), ["título", "total"]);
  assert.equal(r[1].espacoAntes, null, "o espaço através da zona tapada não se compara");
  assert.ok(medirEstrutura(r, p).ok);
  // Sem zona entre eles, o espaço compara-se como antes.
  const r2 = semZonas([it("a", 0), it("b", 30, 20, 10)], []);
  assert.equal(r2[1].espacoAntes, 10);
  assert.match(medirEstrutura(r2, semZonas([it("a", 0), it("b", 40, 20, 20)], [])).problemas.join("\n"), /espaço antes 20 px.*10 px/);
  // Um texto que só toca a zona pela borda não sai: conta o centro.
  assert.equal(semZonas([it("a", 0), it("b", 30)], [{ x: 0, y: 45, largura: 100, altura: 50 }]).length, 2);
});

test("cerca 2 com as zonas: o espaço não se compara quando só UM dos lados o tem nulo (zona só de um lado)", () => {
  const it = (texto: string, espacoAntes: number | null) => ({ texto, tamanho: 14, peso: 400, espacoAntes });
  // Só a referência tem uma zona antes do texto (espaço nulo); a página tem um número longe dos ±4 px.
  assert.deepEqual(medirEstrutura([it("a", 0), it("b", null)], [it("a", 0), it("b", 90)]), { ok: true, problemas: [] }, "nulo só na referência");
  // Só a página tem a zona antes do texto; a referência tem o número.
  assert.deepEqual(medirEstrutura([it("a", 0), it("b", 90)], [it("a", 0), it("b", null)]), { ok: true, problemas: [] }, "nulo só na página");
  // Pelo caminho real: a zona só na página tira um texto e anula o espaço do seguinte; a referência não tem zona.
  const comCaixa = (texto: string, y: number, espacoAntes: number) => ({ texto, tamanho: 14, peso: 400, espacoAntes, caixa: { x: 0, y, largura: 100, altura: 20 } });
  const ref = semZonas([comCaixa("título", 0, 0), comCaixa("total", 30, 10)], []);
  const pag = semZonas([comCaixa("título", 0, 0), comCaixa("contas à parte", 30, 10), comCaixa("total", 80, 30)], [{ x: 0, y: 28, largura: 100, altura: 24 }]);
  assert.deepEqual([ref[1].espacoAntes, pag[1].espacoAntes], [10, null]);
  assert.ok(medirEstrutura(ref, pag).ok, "zona só na página");
  assert.ok(medirEstrutura(pag, ref).ok, "zona só na referência");
});

test("cerca 2: só o peso da letra diferente (o mesmo tamanho) é problema da estrutura", () => {
  const ref = [{ texto: "R$ 4.100", tamanho: 14, peso: 700, espacoAntes: 0 }];
  const r = medirEstrutura(ref, [{ ...ref[0], peso: 400 }]);
  assert.equal(r.ok, false);
  assert.deepEqual(r.problemas, ["#0 «R$ 4.100»: tamanho/peso 14/400 na página, 14/700 no mockup (ordem dos textos)"]);
  assert.equal(medirEstrutura(ref, [{ ...ref[0], peso: 800 }]).ok, false, "mais pesado também falha");
});
