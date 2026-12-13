/*
  Pista 3, mordida do #4605 (fatia 3, o painel). Os testes do PR não seguravam quatro coisas no closing-flow:
  C1 o painel usar a origem que o servidor manda (ctx.valoresDoFecho); C2 o "Tirar dúvidas" só com a conversa;
  C3 o primeiro nome do morador; C4 a nota contar a limpeza de preparo só quando ela aparece no quadro.
  C4 não é cosmético: numa cópia anterior à 0395 sem limpeza no anúncio, contar a preparação faria a nota dizer
  "Os outros são os do anúncio" sobre uma linha que nem está no quadro.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";
import { ROTULO_MENSAL, ROTULO_PREPARACAO } from "../precos.ts";
import { notaDosValores, valoresDoFecho, NOTA_TODOS_DO_ACEITE, NOTA_PARTE_DO_ACEITE } from "./primeiro-pagamento-do-fecho.ts";

const painel = () => fonteSemComentarios(readFileSync("src/app/(dashboard)/dashboard/fechamento/closing-flow.tsx", "utf8"));
const linhas = () => painel().split("\n").map((l) => l.trim());

test("P3-C1 o painel usa a origem que o servidor manda; o cálculo local só sem ela", () => {
  assert.ok(linhas().some((l) => l.startsWith("const VALORES_DO_FECHO = ctx.valoresDoFecho ?? {")));
});

test("P3-C2 o 'Tirar dúvidas' só aparece quando há conversa", () => {
  const p = painel();
  const i = p.indexOf('data-testid="fecho-tirar-duvidas"');
  assert.ok(i > 0);
  const antes = p.slice(p.lastIndexOf("{", p.lastIndexOf("<a ", i)), i);
  assert.match(antes, /^\{ctx\.conversaUrl && \(\s*<a href=\{ctx\.conversaUrl\}/);
});

test("P3-C3 o botão diz o primeiro nome do morador (e o nome inteiro se não houver primeiro)", () => {
  assert.ok(linhas().includes("Tirar dúvidas com {ctx.tenantName.trim().split(/\\s+/)[0] || ctx.tenantName} na conversa"));
});

test("P3-C4 a nota conta a limpeza de preparo só quando o quadro a mostra", () => {
  assert.ok(
    linhas().includes(
      "{notaDosValores([...PRECO_FECHAMENTO.parcelasMes.map((x) => x.rotulo), ...(PREPARACAO > 0 ? [ROTULO_PREPARACAO] : [])], VALORES_DO_FECHO)}",
    ),
  );
  const antiga = valoresDoFecho({ comProposta: false, copia: { limpezaPreparo: null } });
  assert.equal(notaDosValores([ROTULO_MENSAL], antiga), NOTA_TODOS_DO_ACEITE, "sem preparo no quadro: tudo é do aceite");
  assert.equal(notaDosValores([ROTULO_MENSAL, ROTULO_PREPARACAO], antiga), NOTA_PARTE_DO_ACEITE, "a testemunha: contar o preparo muda a frase");
});
