/*
  Decisão do Gerente (ronda de 14/12, ponto da reverificação da Pista 4 ao #4753): a caução tem UMA frase de onde fica,
  a da tela 16, "Guardada na Viva" — a que conforma. Uma fonte só (CAUCAO_ONDE_FICA, caucao-estado.ts), lida pela
  tela 16 (cartão do contrato), pela tela 17 (a regra "Onde fica" e a linha de cada contrato) e pelo estado da caução
  recebida. Antes, três textos: "Guardada na Viva", "Paga direto a você" e "Recebida (em custódia do proprietário)".
  Roda: node --test src/lib/ferramentas/f6-caucao-frase-unica.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { CAUCAO_ONDE_FICA, estadoCaucao } from "../caucao-estado.ts";
import { CAUCAO_ONDE_FICA as DA_TELA_16 } from "./contratos-tela.ts";
import { REGRAS_CAUCAO_VISIVEIS, caucaoPorContrato } from "./garantia-tela.ts";

test("U1: a frase única é a da tela 16, e as três telas leem a mesma fonte", () => {
  assert.equal(CAUCAO_ONDE_FICA, "Guardada na Viva");
  assert.equal(DA_TELA_16, CAUCAO_ONDE_FICA);
  assert.equal(REGRAS_CAUCAO_VISIVEIS.find((r) => r.rotulo === "Onde fica")?.valor, CAUCAO_ONDE_FICA);
  assert.ok(caucaoPorContrato([{ contratoId: "c1", valor: 100, status: "A receber" }])[0].texto.includes(` · ${CAUCAO_ONDE_FICA} `));
});

test("U2: o estado da caução recebida diz a frase única; os outros estados não mudam", () => {
  const recebida = estadoCaucao({ blocos: [{ caucao: 1600, caucaoStatus: "comprovada" }], pagamentos: [] });
  assert.equal(recebida.chave, "recebida");
  assert.equal(recebida.rotulo, `Recebida · ${CAUCAO_ONDE_FICA}`);
  assert.equal(estadoCaucao({ blocos: [{ caucao: 1600, caucaoStatus: "pendente" }], pagamentos: [] }).rotulo, "A receber");
  for (const r of [recebida.rotulo, ...REGRAS_CAUCAO_VISIVEIS.map((x) => x.valor)]) assert.doesNotMatch(r, /custódia do proprietário|paga direto a você/i);
});

/*
  Ronda do Gerente (14/12, a seguir): "a frase única governa todas as superfícies, sem excepção". Na pilha das
  ferramentas faltavam o "Como funciona a caução" de /dashboard/garantias ("o dinheiro da caução nunca fica com a
  plataforma: o morador paga direto a você") e o cartão Garantia locatícia do índice ("o dinheiro nunca fica com a
  plataforma"). Os dois passam a ler CAUCAO_ONDE_FICA.
*/
const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));

test("U3: o 'Como funciona a caução' de /dashboard/garantias diz onde fica pela frase única", () => {
  const t = ler("../../app/(dashboard)/dashboard/garantias/garantias-client.tsx");
  const acordeao = t.slice(t.indexOf('data-testid="caucao-como-funciona"'), t.indexOf("</details>"));
  assert.match(acordeao, /<li>Onde fica: \{CAUCAO_ONDE_FICA\}\.<\/li>/);
  assert.doesNotMatch(t, /nunca fica com a plataforma|paga direto a você/);
});

test("U4: o cartão Garantia locatícia do índice diz onde fica pela frase única", () => {
  const t = ler("../../app/(dashboard)/dashboard/ferramentas/page.tsx");
  assert.match(t, /const CAUCAO_DA_GARANTIA = `Caução Viva: \$\{REGRA_CAUCAO\}, devolvível · \$\{CAUCAO_ONDE_FICA\}\.`;/);
  assert.doesNotMatch(t, /nunca fica com a plataforma/);
});
