import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TIPOS_ASSISTENTE } from "../../src/lib/anuncio/assistente-telas.ts";

// MUDANÇA DECLARADA (E1328, etapa D — Passo 1): o desenho aprovado mostra os NOVE tipos à vista, em linhas (TipoVista);
// saíram os 3 à vista e o "Ver mais tipos" (E744/E607). As specs que contavam nove fotos depois de abrir o botão agora
// contam as nove sem botão e provam que ele não existe.
test("o Passo 1 tem 9 tipos, todos à vista, sem o botão tipos-ver-mais", () => {
  const tela = readFileSync("src/app/(dashboard)/dashboard/imoveis/novo/etapa-tipo.tsx", "utf8");
  const vista = readFileSync("src/components/cadastro-v2/etapa-tipo.tsx", "utf8");
  assert.equal(TIPOS_ASSISTENTE.length, 9);
  assert.match(tela, /<TipoVista\s+tipos=\{TIPOS_ASSISTENTE\}/);
  assert.match(vista, /\{p\.tipos\.map\(\(t\) =>/, "a vista desenha a lista inteira");
  for (const s of [tela, vista]) assert.doesNotMatch(s, /TIPOS_A_VISTA|tipos-ver-mais|\.slice\(0,/);
});
for (const f of ["t691-e259-polimento-assistente", "t704-e265-tipos-sem-selo", "t706-e271-passo10-uma-vez", "t710-e265-sem-selo-em-todo-cartao"]) {
  test(`${f}: conta as nove fotos sem "Ver mais tipos" e prova que o botão não existe`, () => {
    const s = readFileSync(`tests/e2e/specs/${f}.spec.ts`, "utf8");
    assert.doesNotMatch(s, /getByTestId\("tipos-ver-mais"\)\.click|verMais\.click/);
    assert.match(s, /getByTestId\("tipos-ver-mais"\)\)\.toHaveCount\(0\)|toHaveCount\(9\)/);
  });
}
