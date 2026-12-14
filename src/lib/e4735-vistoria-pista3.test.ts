/*
  Trava Pista 3 (#4735, vistoria em tudo, decisão do Daniel de 13/12/2026): nenhum texto de código (fora de
  comentários e de registos de erro) chama a inspecção de entrada e saída de "conferência". A mordida de 14/12
  achou "Pedida quando a conferência de saída fecha…" em parceiros-do-imovel.tsx, visível ao dono.
  A expressão é a mesma da TERMOS_PROIBIDOS (src/lib/varredura-texto.ts).
  Roda: node --test src/lib/e4735-vistoria-pista3.test.ts
*/
import test from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const PROIBIDA = /\bconfer[êe]ncias?\s+(?:de|da|do)\s+(?:entrada|sa[íi]da)\b/i;

function semComentarios(fonte: string): string {
  return fonte
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .split("\n")
    .filter((l) => !/^\s*\/\//.test(l) && !/console\.(error|warn|log)\(/.test(l))
    .map((l) => l.replace(/(^|[^:"'`\\])\/\/.*$/, "$1"))
    .join("\n");
}

test("nenhum texto de código diz 'conferência de entrada/saída' (é vistoria)", () => {
  const arquivos = execSync("git ls-files src", { encoding: "utf8" })
    .split("\n")
    .filter((f) => /\.(ts|tsx)$/.test(f) && !/\.test\.tsx?$/.test(f));
  const achados: string[] = [];
  for (const f of arquivos) {
    semComentarios(readFileSync(f, "utf8"))
      .split("\n")
      .forEach((l, i) => {
        if (PROIBIDA.test(l)) achados.push(`${f}: ${l.trim().slice(0, 120)}`);
      });
  }
  assert.deepEqual(achados, []);
});

test("a trava pega o texto do parceiro de manutenção na forma antiga", () => {
  assert.match("Pedida quando a conferência de saída fecha com item marcado", PROIBIDA);
  assert.doesNotMatch("Pedida quando a vistoria de saída fecha com item marcado", PROIBIDA);
  assert.doesNotMatch(semComentarios("/* a conferência de saída */ const x = 1;"), PROIBIDA);
});
