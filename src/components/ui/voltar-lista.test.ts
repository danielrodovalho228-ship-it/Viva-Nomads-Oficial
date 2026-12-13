/* Roda: node --test src/components/ui/voltar-lista.test.ts — E176-IMPL (parte logada): o padrão ÚNICO de voltar. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fonteSemComentarios } from "../../lib/fonte-sem-comentarios.ts";

const ler = (p: string) => readFileSync(p, "utf8");

test("E176: as telas de detalhe logadas usam o MESMO voltar '← <lista>' no topo (estadia = contrato = Fechamento = visita)", () => {
  const telas: [string, RegExp][] = [
    // A estadia leva à lista do papel: o dono a Contratos (como o detalhe do contrato), o morador a Minha estadia.
    // Asserção alterada (E1421, ordem 2397): o voltar diz o nome da subaba, "Minha estadia" (era "Minhas estadias").
    ["src/app/(dashboard)/dashboard/estadia/[contratoId]/page.tsx", /<VoltarLista href="\/dashboard\/contratos" rotulo="Contratos" \/> : <VoltarLista href="\/dashboard\/locacoes" rotulo="Minha estadia" \/>/],
    ["src/components/contrato/contrato-detalhe.tsx", /<VoltarLista href=\{voltarHref\} rotulo=\{voltarRotulo\} \/>/],
    // Asserção alterada (E1475): o voltar do Fechamento vem de `voltar` (por omissão, "← Interessados"); dentro de
    // Ferramentas é null, porque o "← Voltar" das ferramentas já está no topo (um voltar só).
    ["src/app/(dashboard)/dashboard/fechamento/closing-flow.tsx", /voltar = \{ href: "\/dashboard\/leads", rotulo: "Interessados" \}[\s\S]*\{voltar && <VoltarLista href=\{voltar\.href\} rotulo=\{voltar\.rotulo\} \/>\}/],
    ["src/app/(dashboard)/dashboard/visitas/[id]/page.tsx", /<VoltarLista href=/],
  ];
  for (const [arq, re] of telas) {
    const f = ler(arq);
    assert.match(f, re, arq);
    // Nenhum outro "Voltar" de texto na tela (o padrão é um só, no topo).
    assert.doesNotMatch(fonteSemComentarios(f), />\s*Voltar\b/, `${arq}: "Voltar" fora do padrão`);
  }
  // O componente é o "← <lista>" (sempre a lista de origem, nunca o histórico).
  const c = ler("src/components/ui/voltar-lista.tsx");
  assert.match(c, /<span aria-hidden>←<\/span> \{rotulo\}/);
  assert.doesNotMatch(c, /history\.back|router\.back/);
});
