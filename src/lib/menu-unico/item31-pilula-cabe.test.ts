/*
  Item 31 da lista-master (prova ao vivo do menu, 18/12, 21:09–21:27 CST; frente (a), dona Code 4): a pílula do seletor
  de modo cabe o nome inteiro de cada papel, sem corte nem sobreposição, nos três modos. Antes, com três papéis, as células
  iguais (≈ 81 px a 308) não cabiam "ícone + Proprietário" (99 px): as células saíam da pílula, o polegar ficava mais
  estreito que o nome e os ícones encostavam nos textos vizinhos. A prova na tela: t9625 (a 390 e a 1920).
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  DESCONTO_ATE_A_PILULA,
  FOLGA_DO_NOME,
  LARGURA_DA_LINHA_DO_CONVITE,
  LARGURA_DO_NOME,
  colunasDaPilula,
  larguraDasColunas,
  larguraPedida,
  pesosDaPilula,
  pilulaCompacta,
  polegarDaPilula,
  type CelulaDaPilula,
} from "./pilula-do-seletor.ts";
import { ANUNCIAR_DO_SELETOR, linhasDoConvite, seletorDeModo, type ContaDoMenu } from "./menu-unico.ts";
import type { ModoDoMenu } from "../../config/menu-por-papel.ts";

const RAIZ = join(import.meta.dirname, "../../..");
const ler = (p: string) => readFileSync(join(RAIZ, p), "utf8");

/** As larguras REAIS do painel da casca (casca-estilo.ts) e a do mockup A (o protótipo da t2512). */
const PAINEIS = [308, 322, 330];

const conta = (proprietario: boolean, avaliador: boolean, modo: ModoDoMenu): ContaDoMenu => ({
  morador: true,
  proprietario,
  avaliador,
  equipe: false,
  estadiaAtiva: false,
  imoveisAtivos: proprietario ? 1 : 0,
  indicacoes: false,
  modo,
});

/** As células da pílula como a casca as monta (opções do seletor + o convite da conta sem imóvel). */
function celulasDe(c: ContaDoMenu, modo: ModoDoMenu): CelulaDaPilula[] {
  const s = seletorDeModo(c, modo);
  return [
    ...s.opcoes.map((o) => ({ tipo: "opcao" as const, rotulo: o.rotulo })),
    ...(s.anunciar ? [{ tipo: "convite" as const, linhas: linhasDoConvite(s.anunciar.rotulo) }] : []),
  ];
}

const CONTAS: [string, boolean, boolean, ModoDoMenu[]][] = [
  ["três papéis (parceira com imóvel)", true, true, ["morador", "proprietario", "parceiro"]],
  ["parceira sem imóvel (morador, avaliador e o convite)", false, true, ["morador", "parceiro"]],
  ["dois papéis (morador e proprietário)", true, false, ["morador", "proprietario"]],
];

test("item 31 — cada nome que o seletor mostra tem largura medida (nenhum fica estimado)", () => {
  for (const [, dono, avaliador, modos] of CONTAS)
    for (const m of modos)
      for (const o of seletorDeModo(conta(dono, avaliador, m), m).opcoes) assert.ok(o.rotulo in LARGURA_DO_NOME, `"${o.rotulo}" sem largura medida`);
  for (const l of linhasDoConvite(ANUNCIAR_DO_SELETOR.rotulo)) assert.ok(l in LARGURA_DA_LINHA_DO_CONVITE, `"${l}" sem largura medida`);
});

test("item 31 — com três células, cada coluna cabe o nome inteiro com folga, nos três modos e nas larguras reais", () => {
  for (const [nome, dono, avaliador, modos] of CONTAS) {
    for (const m of modos) {
      const celulas = celulasDe(conta(dono, avaliador, m), m);
      const pesos = pesosDaPilula(celulas);
      for (const painel of PAINEIS) {
        const colunas = larguraDasColunas(pesos, painel);
        // As colunas enchem exatamente a pílula (nada sai dela).
        assert.ok(Math.abs(colunas.reduce((a, b) => a + b, 0) - (painel - DESCONTO_ATE_A_PILULA)) < 0.01, `${nome}, ${painel}`);
        if (!pilulaCompacta(celulas.length)) continue;
        celulas.forEach((c, i) => {
          // Largura do texto medida aqui, sem passar por larguraPedida: o convite conta pela
          // linha mais larga (Q10 da Pista 3 — pela mais estreita a coluna ficaria curta).
          const texto = c.tipo === "opcao" ? LARGURA_DO_NOME[c.rotulo] : Math.max(...c.linhas.map((l) => LARGURA_DA_LINHA_DO_CONVITE[l]));
          assert.equal(larguraPedida(c), texto + 2 * FOLGA_DO_NOME);
          const folga = (colunas[i] - texto) / 2;
          assert.ok(folga >= 7.5, `${nome}, modo ${m}, ${painel} px: "${c.tipo === "opcao" ? c.rotulo : c.linhas.join(" ")}" com ${folga.toFixed(1)} px de folga`);
        });
      }
    }
  }
});

test("item 31 — o polegar cobre a célula ativa inteira (mesmas proporções da grelha); duas células ficam como o mockup A", () => {
  const celulas = celulasDe(conta(true, true, "proprietario"), "proprietario");
  const pesos = pesosDaPilula(celulas);
  assert.ok(pilulaCompacta(celulas.length));
  assert.deepEqual(pesos, [71.7, 93.2, 77.3]);
  assert.equal(colunasDaPilula(pesos), "minmax(0, 71.7fr) minmax(0, 93.2fr) minmax(0, 77.3fr)");
  const total = pesos.reduce((a, b) => a + b, 0);
  for (let i = 0; i < pesos.length; i++) {
    const antes = pesos.slice(0, i).reduce((a, b) => a + b, 0) / total;
    assert.deepEqual(polegarDaPilula(pesos, i), {
      left: `calc(4px + (100% - 8px) * ${+antes.toFixed(6)})`,
      width: `calc((100% - 8px) * ${+(pesos[i] / total).toFixed(6)})`,
    });
  }
  // O polegar da última célula termina na borda útil (4 px + todo o espaço): não fica curto nem passa.
  const ultimo = polegarDaPilula(pesos, 2);
  const fimFr = Number(ultimo.left.match(/\* ([\d.]+)\)$/)![1]) + Number(ultimo.width.match(/\* ([\d.]+)\)$/)![1]);
  assert.ok(Math.abs(fimFr - 1) < 1e-5);
  // Duas células: pesos iguais, sem pílula compacta (a trava de píxeis t2512 continua a valer).
  const duas = celulasDe(conta(true, false, "morador"), "morador");
  assert.equal(pilulaCompacta(duas.length), false);
  assert.deepEqual(pesosDaPilula(duas), [1, 1]);
});

test("item 31 — o seletor desenha a pílula compacta com três células: grelha, polegar pela conta, sem ícones", () => {
  const c = ler("src/components/menu-unico/seletor-de-modo.tsx");
  assert.match(c, /const compacta = pilulaCompacta\(vagas\);/);
  assert.match(c, /style=\{compacta \? \{ gridTemplateColumns: colunasDaPilula\(pesos\) \} : undefined\}/);
  assert.match(c, /\? \{ \.\.\.polegarDaPilula\(pesos, indice\), \.\.\.movimento \}/);
  assert.match(c, /\{!compacta && <Icone \/>\}/);
  assert.match(c, /className=\{compacta \? EST_SELETOR\.pilulaCompacta : EST_SELETOR\.pilula\}/);
  assert.match(c, /compacta \? EST_SELETOR\.pontoCompacto : EST_SELETOR\.ponto/);
  // Q19 da Pista 3: o polegar compacto usa a classe que transita left e width (não só transform).
  assert.match(c, /className=\{compacta \? EST_SELETOR\.polegarCompacto : EST_SELETOR\.polegar\}/);
  assert.match(c, /compacta \? EST_SELETOR\.opcaoCompacta : EST_SELETOR\.opcao/);
  // As células da conta são as opções e o convite, pela mesma divisão em linhas que o desenho usa.
  assert.match(c, /\{ tipo: "convite" as const, linhas: linhasDoConvite\(seletor\.anunciar\.rotulo\) \}/);
  const e = ler("src/lib/menu-unico/seletor-estilo.ts");
  assert.match(e, /pilulaCompacta: "relative grid h-\[46px\]/);
  assert.match(e, /opcaoCompacta: "relative z-\[2\] flex min-w-0 items-center justify-center whitespace-nowrap/);
  assert.match(e, /polegarCompacto: "absolute top-1 h-9 [^"]*motion-safe:transition-\[left,width\]"/);
  assert.doesNotMatch(e, /polegarCompacto: "[^"]*transition-transform/);
  assert.match(e, /pontoCompacto: "absolute right-1 top-px h-2 w-2 rounded-full bg-forest"/);
  // O desconto do painel até à pílula é a soma das classes do bloco e da pílula (mx-4, borda 1,5, px 10, borda 1, p-1).
  assert.equal(DESCONTO_ATE_A_PILULA, 65);
  assert.match(e, /bloco: "relative mx-4 [^"]*border-\[1\.5px\] [^"]*px-\[10px\]/);
  assert.match(e, /pilula: "relative flex h-\[46px\] rounded-full border [^"]*p-1"/);
});
