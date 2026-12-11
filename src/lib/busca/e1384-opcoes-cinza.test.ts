/*
  E1384 (classe C, achado do Zeus): na /buscar, as opções que dariam 0 imóveis (Garagem, Quartos 2+/3+, faixas de preço…)
  ficam desativadas, em cinza — e até aqui sem explicação. Decisão: continuam desativadas, mas a explicação fica VISÍVEL
  logo abaixo do grupo (no celular não há hover) e também no atributo de acessibilidade de cada opção (aria-describedby).
  O critério do código (facetas.ts): a opção desativa quando a busca com ELA somada aos outros filtros escolhidos dá 0 —
  é a combinação, não a cidade inteira; por isso o texto é o da combinação.
  Trava: opção desativada sem a linha de explicação visível = falha.
  Roda: node --test src/lib/busca/e1384-opcoes-cinza.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { TEXTO_OPCOES_CINZA, algumaEmCinza, faceta, facetaUnica } from "./facetas.ts";
import { FILTROS_PAINEL_VAZIOS } from "./painel-filtros.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (p: string) => fonteSemComentarios(readFileSync(join(RAIZ, p), "utf8"));
const PILULAS = "src/components/busca/barra-pilulas.tsx";
const PAINEL = "src/components/busca/painel-filtros-celular.tsx";
const EXPLICA = "src/components/busca/explicacao-cinza.tsx";

test("O1: o texto é o da combinação com os outros filtros — o critério do código", () => {
  assert.equal(TEXTO_OPCOES_CINZA, "Opções em cinza: nenhum imóvel com isso nos filtros que você escolheu.");
  // o critério: a contagem é a da busca com a opção SOMADA aos outros filtros (não a da cidade inteira).
  const vistos: unknown[] = [];
  const contar = (f: typeof FILTROS_PAINEL_VAZIOS) => (vistos.push(f), f.minBedrooms >= 2 && f.petsOnly ? 0 : 5);
  const r = { ...FILTROS_PAINEL_VAZIOS, petsOnly: true };
  assert.equal(facetaUnica(contar, r, "minBedrooms", 2).desabilitado, true);
  assert.equal(facetaUnica(contar, FILTROS_PAINEL_VAZIOS, "minBedrooms", 2).desabilitado, false);
  assert.equal((vistos[0] as typeof r).petsOnly, true, "os outros filtros entram na conta");
});

test("O2: algumaEmCinza — só quando há opção desativada (a escolhida em 0 não conta: continua clicável)", () => {
  assert.equal(algumaEmCinza([faceta(3, false), faceta(1, false)]), false);
  assert.equal(algumaEmCinza([faceta(3, false), faceta(0, false)]), true);
  assert.equal(algumaEmCinza([faceta(0, true)]), false);
  assert.equal(algumaEmCinza([]), false);
});

test("O3: a linha da explicação é visível (não sr-only, não title) e tem o id que as opções citam", () => {
  const e = ler(EXPLICA);
  assert.match(e, /export function ExplicacaoCinza\(\{ id \}: \{ id: string \}\)/);
  assert.match(e, /<p id=\{id\} className="[^"]*text-sm text-muted[^"]*" data-testid="opcoes-cinza-explicacao">\s*\{TEXTO_OPCOES_CINZA\}\s*<\/p>/);
  assert.doesNotMatch(e, /sr-only|hidden|title=|aria-hidden/);
  // Cura dos mutantes G2/G3 (Pista 3): "opacity-0" ou "invisible" a mais passavam na regex acima (e o toBeVisible do
  // Playwright dá opacity 0 como visível). A classe da linha é exata.
  assert.match(e, /<p id=\{id\} className="mt-2 text-sm text-muted" data-testid="opcoes-cinza-explicacao">/);
});

// Asserção alterada (E1390, 10/12): na barra à FF só a duração (painel das datas) tem opções na barra; Tipo, Preço e
// Nível moram na folha "Filtros", pelo Grupo (O5), e Quartos/Banheiros nas barras segmentadas (O6). A regra continua.
// Asserção alterada (E1397, 11/12): a duração saiu do painel da barra para a folha "Buscar" (folha-busca.tsx). A regra é a
// mesma; ali os botões − e + dos Moradores também desativam (nos limites), por isso conta-se só o desativar das opções.
test("O4: folha Buscar (duração em \"Quando?\") — grupo com opção em cinza mostra a linha; a opção desativada a cita", () => {
  assert.doesNotMatch(ler(PILULAS), /disabled=\{/);
  const s = ler("src/components/busca/folha-busca.tsx");
  assert.match(s, /const temCinza = algumaEmCinza\(cinzaEstadia\.map\(\(x\) => x\.fc\)\);/);
  assert.match(s, /\{temCinza && <ExplicacaoCinza id=\{idCinza\} \/>\}/);
  assert.match(s, /aria-describedby=\{fc\.desabilitado && temCinza \? idCinza : undefined\}/);
  // nenhuma opção desativada fora de um grupo com explicação
  assert.equal((s.match(/disabled=\{fc\./g) ?? []).length, 1, "um só sítio desativa opções na folha: a duração");
});

test("O6: barras de Quartos e Banheiros — com opção em cinza, a linha aparece e a opção a cita", () => {
  const s = ler("src/components/busca/folha-quartos.tsx");
  assert.match(s, /const cinza = algumaEmCinza\(itens\.map\(\(i\) => i\.f\)\);/);
  assert.match(s, /\{cinza && <ExplicacaoCinza id=\{id\} \/>\}/);
  assert.match(s, /aria-describedby=\{s\.f\.desabilitado && cinza \? id : undefined\}/);
});

test("O5: folha de filtros (Quartos, Do seu jeito, Porte, Internet, Contrato, Comodidades) — idem, pelo Grupo", () => {
  const s = ler(PAINEL);
  assert.match(s, /const cinza = Children\.toArray\(children\)\.some\(\(c\) => isValidElement<\{ f\?: Faceta \}>\(c\) && !!c\.props\.f\?\.desabilitado\);/);
  assert.match(s, /<ExplicacaoGrupo\.Provider value=\{cinza \? id : undefined\}>/);
  assert.match(s, /\{cinza && <ExplicacaoCinza id=\{id\} \/>\}/);
  assert.match(s, /const descritoPor = useContext\(ExplicacaoGrupo\);/);
  assert.match(s, /aria-describedby=\{f\.desabilitado \? descritoPor : undefined\}/);
  assert.equal((s.match(/<ChipFaceta\b/g) ?? []).length, (s.match(/<ChipFaceta\b[\s\S]*?<\/ChipFaceta>/g) ?? []).length);
  // todo ChipFaceta mora dentro de um <Grupo> (senão a opção desativada ficaria sem explicação)
  const fora = s.replace(/<Grupo\b[\s\S]*?<\/Grupo>/g, "");
  assert.doesNotMatch(fora.replace(/function ChipFaceta[\s\S]*$/, ""), /<ChipFaceta\b/, "ChipFaceta fora de um Grupo");
});

// Pista 3 (ORDEM-DUET-2302): na folha nova, as caixas rápidas do topo (Contas incluídas, Aceita pets) desativavam em 0
// SEM a linha que explica o cinza — a t2368 ficou vermelha no laboratório ("faceta-contas cita a explicação": null).
// A regra vale para TODA opção que desativa na folha: cita a linha do seu grupo, e mora dentro de um <Grupo>.
test("O7: folha de filtros — toda opção que desativa cita a explicação; as caixas rápidas moram num Grupo", () => {
  const s = ler(PAINEL);
  const desativa = (s.match(/disabled=\{f\.desabilitado\}/g) ?? []).length;
  const cita = (s.match(/aria-describedby=\{f\.desabilitado \? descritoPor : undefined\}/g) ?? []).length;
  assert.ok(desativa >= 3, `opções que desativam: ${desativa}`);
  assert.equal(cita, desativa, "cada opção que desativa cita a linha do grupo (aria-describedby)");
  const fora = s.replace(/<Grupo\b[\s\S]*?<\/Grupo>/g, "").replace(/function ChipFaceta[\s\S]*$/, "");
  assert.doesNotMatch(fora, /<CaixaRapida\b/, "CaixaRapida fora de um Grupo (sem a linha que explica o cinza)");
  assert.match(s, /<Grupo titulo="Filtros rápidos" escondido testId="caixas-rapidas" grade>/);
});

// Pista 3 (ORDEM-DUET-2302): o "Número exato" desativa quando o número escolhido daria 0 — e ficava sem explicação.
test("O8: 'Número exato' em cinza mostra a linha e a cita", () => {
  const s = ler("src/components/busca/folha-quartos.tsx");
  const caixa = s.slice(s.indexOf("function CaixaExato("));
  assert.match(caixa, /aria-describedby=\{f\.desabilitado \? id : undefined\}/);
  assert.match(caixa, /\{f\.desabilitado && <ExplicacaoCinza id=\{id\} \/>\}/);
});
