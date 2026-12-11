// E1391 lote 2 (D4): na casca do painel (≥ lg) quem rola é o <main>, não a janela — a vista vai ao elemento rolando o
// contêiner dele. Fora de um contêiner rolável, segue rolando a janela abaixo do cabeçalho preso.
import { test } from "node:test";
import assert from "node:assert/strict";
import { rolarParaVer } from "./rolar-para-ver.ts";

type No = { parentElement: No | null; estilo: Record<string, string>; scrollHeight?: number; clientHeight?: number; scrollTop?: number; topo: number; rolou?: number; scrollTo?: (o: { top: number }) => void; getBoundingClientRect: () => { top: number; bottom: number } };
function no(pai: No | null, estilo: Record<string, string>, topo: number, extra: Partial<No> = {}): No {
  const n: No = { parentElement: pai, estilo, topo, getBoundingClientRect: () => ({ top: n.topo, bottom: n.topo + 10 }), ...extra };
  n.scrollTo = (o) => { n.rolou = o.top; };
  return n;
}
function ambiente(cabecalhos: No[]) {
  const janela: { rolou?: number } = {};
  const raiz = no(null, { overflowY: "visible", scrollPaddingTop: "0px" }, 0);
  Object.assign(globalThis, {
    document: { documentElement: raiz, querySelectorAll: () => cabecalhos },
    getComputedStyle: (e: No) => ({ position: "static", overflowY: "visible", scrollPaddingTop: "0px", ...e.estilo }),
    window: { scrollY: 500, scrollTo: (o: { top: number }) => { janela.rolou = o.top; } },
  });
  return { janela, raiz };
}

test("dentro de um contêiner rolável (o <main> do painel), rola o contêiner e não a janela", () => {
  const { janela, raiz } = ambiente([]);
  const main = no(raiz, { overflowY: "auto" }, 64, { scrollHeight: 3000, clientHeight: 700, scrollTop: 900 });
  const alvo = no(main, {}, -400);
  rolarParaVer(alvo as unknown as HTMLElement);
  assert.equal(main.rolou, 900 + (-400 - 64) - 8);
  assert.equal(janela.rolou, undefined);
});

test("sem contêiner rolável, rola a janela até logo abaixo do cabeçalho preso", () => {
  const cab = no(null, { position: "sticky" }, 0);
  cab.getBoundingClientRect = () => ({ top: 0, bottom: 64 });
  const { janela, raiz } = ambiente([cab]);
  const alvo = no(raiz, {}, -300);
  rolarParaVer(alvo as unknown as HTMLElement);
  assert.equal(janela.rolou, 500 - 300 - 72);
});

// Pista 3 (mordida da ORDEM-2320): só conta o contêiner que ROLA de facto na vertical. Um antepassado com overflow-x
// auto (fileira rolável, tabela larga) tem overflow-y calculado "auto" sem nada para rolar: rolá-lo não mostra o
// elemento e a janela ficava parada. Sem este caso, tirar "pai.scrollHeight > pai.clientHeight" passava tudo.
test("antepassado com overflow auto mas sem nada para rolar na vertical não conta: rola a janela", () => {
  const cab = no(null, { position: "sticky" }, 0);
  cab.getBoundingClientRect = () => ({ top: 0, bottom: 64 });
  const { janela, raiz } = ambiente([cab]);
  const fileira = no(raiz, { overflowY: "auto" }, -300, { scrollHeight: 120, clientHeight: 120, scrollTop: 0 });
  const alvo = no(fileira, {}, -300);
  rolarParaVer(alvo as unknown as HTMLElement);
  assert.equal(fileira.rolou, undefined, "a fileira não é rolada");
  assert.equal(janela.rolou, 500 - 300 - 72, "a janela leva o elemento para baixo do cabeçalho");
});
