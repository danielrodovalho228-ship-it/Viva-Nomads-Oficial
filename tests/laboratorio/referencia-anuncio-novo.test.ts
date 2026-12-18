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
  MEDIDAS,
  impressaoNoNavegador,
  verificarSoMoldura,
} from "../../docs/capturas/anuncio-novo/referencia-celular.mjs";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../src/lib/fonte-sem-comentarios.ts";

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

/*
  Resposta do coordenador às dúvidas (18/12):
  - a letra: a troca para a Inter é condição da captura, como na tela 6; troca-se SÓ a família; o tamanho, a altura da
    linha, o peso e o espaçamento das letras ficam, e o script falha se outra propriedade do texto mudar;
  - a 1280 passa pelo mesmo script, só com duas coisas: tirar as anotações «melhoria» e a letra; não alarga nem junta.
*/
import { CSS_DA_LETRA, OPERACOES_COMPUTADOR, CSS_PERMITIDO_COMPUTADOR, linhaDaLetraValida } from "../../docs/capturas/anuncio-novo/referencia-celular.mjs";

const letra = CSS_DA_LETRA("/repo/src/app/fonts");

test("letra: o CSS da captura só declara a família (Inter da casa), peso a peso, e nada mais", () => {
  assert.equal(letra.length, 6);
  for (const l of letra) assert.ok(linhaDaLetraValida(l), l);
  assert.equal(letra.at(-1), "body,body *{font-family:InterRef !important}");
  for (const w of [400, 500, 600, 700, 800]) assert.ok(letra.some((l) => l.includes(`font-weight:${w};`) && l.includes(`inter-latin-${w}-normal.woff2`)));
});

test("letra: uma linha que mexa noutra propriedade do texto não é válida", () => {
  for (const l of [
    "body,body *{font-family:InterRef !important;font-size:15px}",
    "body,body *{font-family:InterRef !important;letter-spacing:1px}",
    "body,body *{font-family:InterRef !important;line-height:1.2}",
    "body *{font-weight:700}",
    '@font-face{font-family:InterRef;font-weight:400;size-adjust:110%;src:url("file:///repo/src/app/fonts/inter-latin-400-normal.woff2") format("woff2")}',
  ])
    assert.equal(linhaDaLetraValida(l), false, l);
});

test("letra: com a letra acrescentada, o verificador passa; a família não conta, o resto sim", () => {
  const a = antes();
  const d = depois();
  d.estilosAcrescentados = [...CSS_PERMITIDO, ...letra];
  assert.equal(verificarSoMoldura(a, d).ok, true);
  const d2 = depois();
  d2.estilosAcrescentados = [...CSS_PERMITIDO, ...letra.slice(0, -1), "body,body *{font-family:InterRef !important;font-size:15px}"];
  assert.match(verificarSoMoldura(a, d2).problemas.join("\n"), /CSS/);
  const d3 = depois();
  d3.estilosAcrescentados = [...CSS_PERMITIDO, ...letra];
  d3.conteudo[0] = e("Sobre o imóvel", { medidas: { ...d3.conteudo[0].medidas, "font-size": "15px" } });
  assert.match(verificarSoMoldura(a, d3).problemas.join("\n"), /font-size/);
});

test("1280: só tirar as anotações (e a letra como condição); não alarga nem junta", () => {
  assert.deepEqual(OPERACOES_COMPUTADOR, ["tirar as etiquetas e os contornos «melhoria»"]);
  assert.deepEqual(CSS_PERMITIDO_COMPUTADOR, [".tag{display:none !important}", ".mark{outline:none !important}"]);
  const d = { ...depois(), estilosAcrescentados: [...CSS_PERMITIDO_COMPUTADOR, ...letra] };
  assert.equal(verificarSoMoldura(antes(), d, CSS_PERMITIDO_COMPUTADOR).ok, true);
  const d2 = { ...depois(), estilosAcrescentados: [CSS_PERMITIDO[0], ...CSS_PERMITIDO_COMPUTADOR] };
  assert.match(verificarSoMoldura(antes(), d2, CSS_PERMITIDO_COMPUTADOR).problemas.join("\n"), /CSS/, "alargar a 1280 não é permitido");
});

// Defeito X9 da Pista 3 (#4873, comentário 7836873706): nada prendia a lista do que o script mede. Tirar "font-size"
// (U9), ou as quatro medidas da letra (U9b), deixava a suíte verde, e um tamanho de letra mudado no conteúdo passava
// calado. Estas três travas prendem a lista, a passagem dela ao navegador e a recusa de uma lista incompleta.
const DA_LETRA = ["font-size", "line-height", "font-weight", "letter-spacing"];

test("X9: a lista MEDIDAS do script tem as quatro medidas da letra (tamanho, altura da linha, peso, espaçamento)", () => {
  for (const m of DA_LETRA) assert.ok(MEDIDAS.includes(m), `MEDIDAS perdeu ${m}`);
  assert.ok(!MEDIDAS.includes("font-family"), "a família é a condição da captura e fica fora da comparação");
  assert.equal(new Set(MEDIDAS).size, MEDIDAS.length);
});

test("X9: a impressão no navegador recusa correr sem a lista, ou com uma lista sem as medidas da letra", () => {
  assert.throws(() => impressaoNoNavegador({ seletor: ".page" } as never), /medidas da letra/);
  for (const m of DA_LETRA)
    assert.throws(() => impressaoNoNavegador({ seletor: ".page", medidas: MEDIDAS.filter((x: string) => x !== m) } as never), new RegExp(m));
});

test("X9: as quatro capturas (antes e depois, a 390 e a 1280) passam a lista exportada, e o navegador mede por ela", () => {
  const s = fonteSemComentarios(readFileSync(new URL("../../docs/capturas/anuncio-novo/referencia-celular.mjs", import.meta.url), "utf8"));
  assert.equal(s.match(/page\.evaluate\(impressaoNoNavegador, \{[^}]*medidas: MEDIDAS \}\)/g)?.length, 4);
  assert.equal(s.match(/page\.evaluate\(impressaoNoNavegador/g)?.length, 4);
  const funcao = s.slice(s.indexOf("export function impressaoNoNavegador"), s.indexOf("\n}\n", s.indexOf("export function impressaoNoNavegador")));
  assert.match(funcao, /^export function impressaoNoNavegador\(\{[^)]*medidas: lista \}\)/);
  assert.match(funcao, /for \(const m of lista\) medidas\[m\] = String\(cm\.get\(m\)/, "o navegador mede pela lista recebida");
  assert.doesNotMatch(funcao, /\[\s*"font-size"[^\]]*"padding-top"/, "sem uma segunda lista de medidas dentro da função");
});
