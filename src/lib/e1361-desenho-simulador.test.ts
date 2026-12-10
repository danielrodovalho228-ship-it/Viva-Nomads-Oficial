/*
  E1361 — a perna de DESENHO do simulador do imóvel (Gerente, 09/12/2026; o cálculo já está provado ao vivo, #4471).
  (a) O exemplo abre PRÉ-preenchido e editável, com o aviso de que é exemplo, e nunca entra no anúncio (coordenador).
      O botão do exemplo só aparece depois de "Limpar", para voltar a ele.
  (b) A linha visível "o que esta conta não inclui", pedida pelo Daniel — o rodapé "Estimativa ilustrativa" não a
      substitui. Fica no topo da coluna do resultado, à vista com ou sem conta.
  (a2) Gerente, 09/12/2026 (dúvida 1 do #4479): a origem fica à vista. Cada campo que o exemplo preencheu leva o selo
      "do exemplo" até o dono o editar (como "do seu anúncio" no E1360); o aviso do exemplo só sai quando não houver mais
      valor do exemplo. "Usar dados do meu imóvel" troca só os campos do anúncio — os outros seguem "do exemplo".
  (c) O teaser de /para-proprietarios perde "A Viva não preenche valor nenhum por você" e alinha com a leitura nova.
  Roda: node --test src/lib/e1361-desenho-simulador.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import {
  CAMPOS_DO_EXEMPLO,
  MARCA_DO_EXEMPLO,
  O_QUE_NAO_INCLUI,
  campoDoExemplo,
  entradaDoExemplo,
  marcadosDoExemplo,
  restaExemplo,
  semCamposDoAnuncio,
  valorDoCampo,
} from "./exemplo-simulador.ts";
import { TEASER_SIMULADOR } from "./simulador-na-conta.ts";

const ler = (rel: string) => fonteSemComentarios(readFileSync(new URL(`../${rel}`, import.meta.url), "utf8"));
const TELA = ler("app/(dashboard)/dashboard/simulador/page.tsx");
const PROP = ler("app/(public)/para-proprietarios/page.tsx");

test("E1361 (a): a tela abre com o exemplo preenchido, editável e com o aviso", () => {
  assert.match(TELA, /useState<EntradaImovel>\(entradaDoExemplo\)/);
  // O aviso deriva dos campos: fica enquanto houver valor do exemplo.
  assert.match(TELA, /const \[marcadosExemplo, setMarcadosExemplo\] = useState<ValoresDoExemplo>\(marcadosDoExemplo\);/);
  assert.match(TELA, /const exemplo = restaExemplo\(e, marcadosExemplo\);/);
  assert.doesNotMatch(TELA, /setExemplo\(/);
  assert.match(TELA, /\{exemplo && \(\s*<p [^>]*data-testid="sim-exemplo-aviso">\s*\{AVISO_EXEMPLO\}/);
  // Voltar ao exemplo só depois de limpar (ou de usar o anúncio).
  assert.match(TELA, /\{!exemplo && \(\s*<button\s+type="button"\s+onClick=\{usarExemplo\}\s+data-testid="sim-exemplo"[\s\S]{0,300}?>\s*Voltar ao exemplo\s*<\/button>/);
  assert.doesNotMatch(TELA, /Ver um exemplo preenchido/);
  // O hero e o "Como calculamos" não dizem mais que nada vem preenchido.
  assert.doesNotMatch(TELA, /Nada vem preenchido|não preenche nenhum valor|não preenche valor nenhum/);
});

test("E1361 (b): a linha 'o que esta conta não inclui' fica à vista no topo do resultado, com ou sem conta", () => {
  // ASSERÇÃO ALTERADA (ORDEM-DUET-2253, redação do coordenador de 10/12): a linha do imposto.
  assert.equal(
    O_QUE_NAO_INCLUI,
    "O que esta conta não inclui: imposto de renda sobre o que você recebe pelo imóvel, manutenção e reparos do imóvel (além da reposição da mobília), seguro, limpeza, valorização do imóvel e financiamento.",
  );
  assert.match(TELA, /<p [^>]*data-testid="sim-nao-inclui">\s*\{O_QUE_NAO_INCLUI\}\s*<\/p>/);
  const resultado = TELA.indexOf('className="space-y-4" data-testid="sim-resultado"');
  const linha = TELA.indexOf('data-testid="sim-nao-inclui"');
  const vazio = TELA.indexOf('data-testid="sim-vazio"');
  assert.ok(resultado > 0 && resultado < linha && linha < vazio, "dentro da coluna do resultado, antes do estado vazio e da conta");
});

test("E1361 (c): o teaser de /para-proprietarios alinha com o exemplo e perde a frase antiga", () => {
  assert.equal(TEASER_SIMULADOR, "Estime quanto o seu imóvel pode render por mês. O simulador abre com um exemplo que você ajusta aos seus números, e nada do exemplo vai para o seu anúncio.");
  assert.doesNotMatch(PROP, /não preenche valor nenhum/);
  assert.match(PROP, /<p className="mt-1 text-base text-white\/85">\{TEASER_SIMULADOR\}<\/p>/);
});

test("E1361 (a2): os campos que o exemplo preencheu, e só esses, levam o selo \"do exemplo\" até serem editados", () => {
  assert.equal(MARCA_DO_EXEMPLO, "do exemplo");
  const ex = entradaDoExemplo();
  const m = marcadosDoExemplo();
  // Todo campo listado com valor no exemplo está marcado; campo zerado no exemplo (condomínio, contas, valor do imóvel) não.
  assert.deepEqual(
    Object.keys(m).sort(),
    CAMPOS_DO_EXEMPLO.filter((c) => valorDoCampo(ex, c) > 0).sort(),
  );
  assert.deepEqual(Object.keys(m).sort(), [
    "investimentoMobilia",
    "mesesOcupados",
    "prazoMedioMeses",
    "reposicaoPct",
    "trad.intermediacaoACadaMeses",
    "trad.mesesVazios",
    "trad.taxaAdmPct",
    "trad.valorMensal",
    "valorMensal",
    "variacaoValorPct",
  ]);
  for (const c of CAMPOS_DO_EXEMPLO) assert.equal(campoDoExemplo(ex, m, c), m[c] !== undefined, c);
  // Editado, o selo sai desse campo e fica nos outros; o aviso continua enquanto restar algum.
  const editado = { ...ex, valorMensal: 3900, tradicional: { ...ex.tradicional, taxaAdmPct: 8 } };
  assert.equal(campoDoExemplo(editado, m, "valorMensal"), false);
  assert.equal(campoDoExemplo(editado, m, "trad.taxaAdmPct"), false);
  assert.equal(campoDoExemplo(editado, m, "mesesOcupados"), true);
  assert.equal(restaExemplo(editado, m), true);
  // Sem nenhum valor do exemplo (todos editados, ou depois de limpar), o aviso sai.
  assert.equal(restaExemplo(ex, {}), false);
  assert.equal(restaExemplo({ ...ex, valorMensal: 1, mesesOcupados: 1, prazoMedioMeses: 2, variacaoValorPct: 1, investimentoMobilia: 1, reposicaoPct: 1, tradicional: { valorMensal: 1, mesesVazios: 2, taxaAdmPct: 1, intermediacaoACadaMeses: 1 } }, m), false);
  // O anúncio troca só os seus campos: esses perdem o selo do exemplo, os outros seguem.
  const semAnuncio = semCamposDoAnuncio(m, { valorMensal: 3200, condoIptu: 450 });
  assert.equal(semAnuncio.valorMensal, undefined);
  assert.equal(semAnuncio.mesesOcupados, 10);
});

test("E1361 (a2): a tela desenha o selo \"do exemplo\" em cada campo do exemplo e o anúncio só tira o dos seus campos", () => {
  // O selo é o mesmo do anúncio, com a origem no testid (marca-do-exemplo-<campo> / marca-do-anuncio-<campo>).
  const ui = ler("components/simulador/ui.tsx");
  // O NumInput desenha o selo ao lado do rótulo (o mesmo sítio do "do seu anúncio").
  assert.match(ui, /\{label\}\s*<SeloOrigem marca=\{marca\} \/>/);
  assert.match(ui, /data-testid=\{`marca-\$\{marca\.origem === "exemplo" \? "do-exemplo" : "do-anuncio"\}-\$\{marca\.id\}`\}/);
  for (const c of ["valorMensal", "mesesOcupados", "variacaoValorPct", "investimentoMobilia", "reposicaoPct", "trad.valorMensal", "trad.mesesVazios", "trad.taxaAdmPct", "trad.intermediacaoACadaMeses"]) {
    assert.match(TELA, new RegExp(`marca=\\{marca\\("${c.replace(".", "\\.")}"\\)\\}`), c);
  }
  assert.match(TELA, /<SeloOrigem marca=\{marca\("prazoMedioMeses"\)\} \/>/);
  // Anúncio primeiro; senão, exemplo.
  assert.match(TELA, /campoDoExemplo\(e, marcadosExemplo, campo\) \? \{ texto: MARCA_DO_EXEMPLO, id: campo, origem: "exemplo" as const \} : null/);
  assert.match(TELA, /setMarcadosExemplo\(\(m\) => semCamposDoAnuncio\(m, anuncio\.valores\)\)/);
  assert.match(TELA, /function limpar\(\) \{\s*setE\(entradaVazia\(\)\);\s*setMarcadosExemplo\(\{\}\);/);
  assert.match(TELA, /function usarExemplo\(\) \{\s*setE\(entradaDoExemplo\(\)\);\s*setMarcadosExemplo\(marcadosDoExemplo\(\)\);/);
});
