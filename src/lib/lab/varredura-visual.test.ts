import { test } from "node:test";
import assert from "node:assert/strict";
import {
  EXCECOES_VISUAIS,
  LARGURAS_VARREDURA,
  PAGINAS_VARREDURA,
  conferirAchados,
  descreverAchados,
  textoCortado,
  type Achado,
  type ExcecaoVisual,
} from "./varredura-visual.ts";

/*
  T2399 (ordem 2391) — a varredura visual das superfícies 1–4 (visitante, busca, anúncio) a 390/768/1280.
  Aqui, a regra pura: o que conta como texto cortado, como as exceções explícitas filtram os achados e como uma exceção
  que já não acontece faz o teste cair ("a cura chegou: tire a entrada"). A medição na tela fica na spec t2399.
*/

const ex = (e: Partial<ExcecaoVisual>): ExcecaoVisual => ({
  pagina: "anuncio",
  checagem: "alvo-pequeno",
  alvo: "calendario",
  motivo: "motivo de teste",
  tipo: "pendente",
  pista: "Code 4",
  ...e,
});

test("as superfícies: a 1 (visitante) tem a página inicial e as institucionais; busca e anúncio vêm depois; 3 larguras", () => {
  const sup = new Set(PAGINAS_VARREDURA.map((p) => p.superficie));
  assert.deepEqual([...sup], ["visitante", "busca", "anuncio"]);
  const visitante = PAGINAS_VARREDURA.filter((p) => p.superficie === "visitante").map((p) => p.rota);
  for (const r of ["/", "/como-funciona", "/precos", "/para-proprietarios", "/sobre", "/ajuda", "/seguranca"]) assert.ok(visitante.includes(r), r);
  assert.deepEqual([...LARGURAS_VARREDURA], [390, 768, 1280]);
  assert.equal(new Set(PAGINAS_VARREDURA.map((p) => p.nome)).size, PAGINAS_VARREDURA.length, "nomes únicos");
});

test("texto cortado: corta sem reticências nem limite de linhas; o texto só para leitor de tela (sr-only) não conta", () => {
  const base = { cortaFora: true, reticencias: false, limiteLinhas: false, largura: 120, altura: 20, scrollLargura: 160, scrollAltura: 20, clipado: false };
  assert.equal(textoCortado(base), true);
  assert.equal(textoCortado({ ...base, reticencias: true }), false, "com … o corte é desenho");
  assert.equal(textoCortado({ ...base, limiteLinhas: true }), false, "line-clamp é desenho");
  assert.equal(textoCortado({ ...base, cortaFora: false }), false, "sem overflow escondido, o texto não some");
  assert.equal(textoCortado({ ...base, largura: 1, altura: 1 }), false, "sr-only (1×1)");
  assert.equal(textoCortado({ ...base, clipado: true }), false, "sr-only (clip)");
  assert.equal(textoCortado({ ...base, scrollLargura: 121 }), false, "1 px é arredondamento");
  assert.equal(textoCortado({ ...base, scrollLargura: 120, scrollAltura: 40 }), true, "corte por baixo também conta");
});

test("exceção explícita: só cobre a página, a checagem, o alvo e a largura dela; o resto é achado novo", () => {
  const achados: Achado[] = [
    { checagem: "alvo-pequeno", alvo: 'button[data-testid=calendario] "Abrir calendário"', detalhe: "36x36" },
    { checagem: "alvo-pequeno", alvo: 'button "Outro"', detalhe: "30x30" },
    { checagem: "sobreposto", alvo: 'button[data-testid=calendario] "Abrir calendário"', detalhe: "sob x" },
  ];
  const r = conferirAchados(achados, "anuncio", 390, [ex({ larguras: [390] })]);
  assert.deepEqual(r.novos.map((a) => a.alvo), ['button "Outro"', 'button[data-testid=calendario] "Abrir calendário"']);
  assert.deepEqual(r.folgas, []);
  const r768 = conferirAchados(achados, "anuncio", 768, [ex({ larguras: [390] })]);
  assert.equal(r768.novos.length, 3, "a exceção de 390 não vale a 768");
  assert.equal(conferirAchados(achados, "busca", 390, [ex({})]).novos.length, 3, "nem em outra página");
});

test("sem folga: a exceção que não aconteceu nesta página e largura cai ('a cura chegou')", () => {
  const r = conferirAchados([], "anuncio", 390, [ex({ larguras: [390] }), ex({ pagina: "busca" })]);
  assert.equal(r.folgas.length, 1);
  assert.match(descreverAchados(r), /a cura chegou/);
  assert.equal(conferirAchados([], "anuncio", 768, [ex({ larguras: [390] })]).folgas.length, 0, "fora da largura dela não cobra");
});

test("a lista de exceções é bem formada: motivo escrito, pista nos pendentes, página e checagem que existem, alvo que compila", () => {
  const nomes = new Set(PAGINAS_VARREDURA.map((p) => p.nome));
  const chaves = new Set<string>();
  for (const e of EXCECOES_VISUAIS) {
    assert.ok(nomes.has(e.pagina), `página ${e.pagina}`);
    assert.ok(e.motivo.trim().length >= 20, `motivo de ${e.pagina}/${e.alvo}`);
    if (e.tipo === "pendente") assert.ok(e.pista, `pendente sem pista: ${e.pagina}/${e.alvo}`);
    assert.doesNotThrow(() => new RegExp(e.alvo));
    for (const l of e.larguras ?? []) assert.ok((LARGURAS_VARREDURA as readonly number[]).includes(l), `largura ${l}`);
    const k = `${e.pagina}|${e.checagem}|${e.alvo}|${(e.larguras ?? []).join(",")}`;
    assert.ok(!chaves.has(k), `repetida: ${k}`);
    chaves.add(k);
  }
});

test("a mensagem lista os achados novos com checagem e alvo, e nunca o HTML", () => {
  const r = conferirAchados([{ checagem: "imagem-quebrada", alvo: 'img "Sala"', detalhe: "src=/x.jpg" }], "inicio", 1280, []);
  const m = descreverAchados(r);
  assert.match(m, /imagem-quebrada/);
  assert.match(m, /img "Sala"/);
  assert.doesNotMatch(m, /<img/);
});
