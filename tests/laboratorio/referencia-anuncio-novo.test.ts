/*
  Fatia 4 da página nova do anúncio, cercas 1 e 2 do coordenador (18/12, opção A): o script que tira a referência de
  390 do mockup só mexe na moldura. Aqui fica a parte pura do script: o verificador que compara a impressão do
  conteúdo antes e depois da transformação e falha se um texto, uma imagem, uma medida interna ou a ordem mudar.
  A corrida completa, no navegador, contra o mockup real, é a t9613.
  Roda: node --test tests/laboratorio/referencia-anuncio-novo.test.ts
*/
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CSS_PERMITIDO,
  OPERACOES,
  TELAS_DA_PAGINA,
  LARGURA_DO_ECRA,
  verificarSoMoldura,
} from "../../docs/capturas/anuncio-novo/referencia-celular.mjs";

type Entrada = { tag: string; classe: string; texto: string; estilo: string; imagem: string; medidas: Record<string, string> };
const e = (texto: string, o: Partial<Entrada> = {}): Entrada => ({
  tag: "p",
  classe: "txt",
  texto,
  estilo: "",
  imagem: "",
  medidas: { "font-size": "14px", "padding-top": "0px", "margin-top": "0px", "border-radius": "0px", height: "auto" },
  ...o,
});
const folha = "body{margin:0}.txt{font-size:14px}";
const antes = () => ({ conteudo: [e("Sobre o imóvel"), e("Casa espaçosa"), e("Nível Essencial")], folhas: [folha], estilosAcrescentados: [] as string[] });
const depois = () => ({ conteudo: [e("Sobre o imóvel"), e("Casa espaçosa"), e("Nível Essencial")], folhas: [folha], estilosAcrescentados: [...CSS_PERMITIDO] });

test("as quatro operações da cerca 1, e só elas", () => {
  assert.deepEqual(OPERACOES, [
    "alargar o ecrã para 390 px",
    "juntar os ecrãs da página numa só coluna",
    "deixar o cabeçalho e a barra de baixo uma vez cada",
    "tirar as etiquetas e os contornos «melhoria»",
  ]);
  assert.equal(LARGURA_DO_ECRA, 390);
});

test("os ecrãs juntados são os da página (parte 1 e parte 2), não os estados nem a isca", () => {
  assert.deepEqual(TELAS_DA_PAGINA, ["A página, parte 1", "A página, parte 2"]);
});

test("o CSS acrescentado é só o da moldura e o que esconde as etiquetas e os contornos", () => {
  for (const c of CSS_PERMITIDO) assert.match(c, /^(\.phone|\.scr|\.tag|\.mark)[^{]*\{[^}]*\}$/);
  assert.ok(CSS_PERMITIDO.some((c) => c.startsWith(".tag") && /display:none/.test(c)));
  assert.ok(CSS_PERMITIDO.some((c) => c.startsWith(".mark") && /outline:none/.test(c)));
  assert.ok(!CSS_PERMITIDO.some((c) => /font|padding|margin|radius|height|line-height|gap/.test(c.replace(/^\S+\{/, "").replace(/width:\d+px/g, ""))), "nenhuma medida interna");
});

test("igual antes e depois: passa", () => {
  const r = verificarSoMoldura(antes(), depois());
  assert.equal(r.ok, true, r.problemas.join("\n"));
});

test("cerca 2: um texto do conteúdo mudado faz falhar", () => {
  const d = depois();
  d.conteudo[1] = e("Casa espaçosa e linda");
  const r = verificarSoMoldura(antes(), d);
  assert.equal(r.ok, false);
  assert.match(r.problemas.join("\n"), /texto/);
});

test("cerca 2: uma imagem mudada faz falhar", () => {
  const a = antes();
  a.conteudo[0] = e("Sobre o imóvel", { imagem: '<svg width="19"><circle r="9"/></svg>' });
  const d = depois();
  d.conteudo[0] = e("Sobre o imóvel", { imagem: '<svg width="19"><circle r="8"/></svg>' });
  assert.match(verificarSoMoldura(a, d).problemas.join("\n"), /imagem/);
});

test("cerca 2 e 3: uma medida interna mudada faz falhar (espaçamento, altura, letra, raio)", () => {
  for (const [campo, valor] of [["font-size", "15px"], ["padding-top", "2px"], ["margin-top", "1px"], ["border-radius", "4px"], ["height", "231px"]]) {
    const d = depois();
    d.conteudo[2] = e("Nível Essencial", { medidas: { ...d.conteudo[2].medidas, [campo]: valor } });
    const r = verificarSoMoldura(antes(), d);
    assert.equal(r.ok, false, campo);
    assert.match(r.problemas.join("\n"), new RegExp(campo));
  }
});

test("cerca 2: a ordem do conteúdo mudada faz falhar", () => {
  const d = depois();
  [d.conteudo[0], d.conteudo[1]] = [d.conteudo[1], d.conteudo[0]];
  assert.equal(verificarSoMoldura(antes(), d).ok, false);
});

test("cerca 2: conteúdo a mais ou a menos faz falhar", () => {
  const d = depois();
  d.conteudo.pop();
  assert.match(verificarSoMoldura(antes(), d).problemas.join("\n"), /quantidade/);
  const d2 = depois();
  d2.conteudo.push(e("Deslogado: a isca"));
  assert.equal(verificarSoMoldura(antes(), d2).ok, false);
});

test("cerca 2: a folha de estilo do mockup mexida, ou CSS acrescentado fora da lista, faz falhar", () => {
  const d = depois();
  d.folhas = ["body{margin:0}.txt{font-size:15px}"];
  assert.match(verificarSoMoldura(antes(), d).problemas.join("\n"), /folha/);
  const d2 = depois();
  d2.estilosAcrescentados = [...CSS_PERMITIDO, ".txt{font-size:15px}"];
  assert.match(verificarSoMoldura(antes(), d2).problemas.join("\n"), /CSS/);
});

test("cerca 2: o estilo em linha de um elemento mexido faz falhar", () => {
  const d = depois();
  d.conteudo[0] = e("Sobre o imóvel", { estilo: "margin-top:4px" });
  assert.match(verificarSoMoldura(antes(), d).problemas.join("\n"), /estilo/);
});
