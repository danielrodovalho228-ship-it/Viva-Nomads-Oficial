/*
  E1368 — as três menções restantes ao "parceiro de manutenção" (decisão do Gerente, 09/12/2026).
  A manutenção é do proprietário; a Viva não oferece parceiros de manutenção. Saem:
    1. o botão "Chamar um parceiro de manutenção" da ordem vencida, do lado do proprietário (cartao-ordem.tsx);
    2. o aviso de prazo vencido "chame um parceiro de manutenção pela ordem" e o botão do aviso "Ver a ordem e chamar um
       parceiro" (manutencao-avisos.ts);
    3. a ligação nomeada /parceiro de manutenção/ das remissões da Ajuda, que já não casava com nada.
  Roda: node --test src/lib/e1368-parceiro-manutencao-fora.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fonteSemComentarios } from "./fonte-sem-comentarios.ts";
import { LIGACOES_NOMEADAS } from "./ajuda/remissoes.ts";

const SRC = new URL("../", import.meta.url).pathname;
const ler = (rel: string) => readFileSync(join(SRC, rel), "utf8");

test("E1368 — a ordem vencida do proprietário não oferece parceiro de manutenção", () => {
  const c = ler("components/manutencao/cartao-ordem.tsx");
  assert.doesNotMatch(c, /parceiro/i);
  assert.doesNotMatch(c, /ordem-chamar-parceiro/);
  assert.doesNotMatch(c, /hrefPedirServico\("manutencao"/);
});

test("E1368 — o aviso de prazo vencido deixa a solução com o proprietário", () => {
  const a = ler("lib/manutencao-avisos.ts");
  assert.doesNotMatch(a, /parceiro/i);
  assert.match(a, /vencido: `o prazo de solução da manutenção em \$\{titulo\} venceu\. A solução continua com você; soluções fora do prazo repetidas tiram o selo do anúncio\.`/);
  assert.match(a, /ctaLabel: "Ver a ordem",/);
});

test("E1368 — a Ajuda não liga mais o \"parceiro de manutenção\" a lugar nenhum", () => {
  assert.ok(!LIGACOES_NOMEADAS.some((l) => /parceiro/i.test(l.trecho.source)), "sem ligação nomeada de parceiro");
});

test("E1368 — nenhum texto do produto fala em \"parceiro(s) de manutenção\"", () => {
  const achados: string[] = [];
  const andar = (dir: string) => {
    for (const n of readdirSync(dir)) {
      const p = join(dir, n);
      if (statSync(p).isDirectory()) andar(p);
      else if (/\.(tsx?|mjs)$/.test(n) && !/\.test\.tsx?$/.test(n) && /parceiros? de manutenção/i.test(fonteSemComentarios(readFileSync(p, "utf8")))) achados.push(p.slice(SRC.length));
    }
  };
  andar(SRC);
  assert.deepEqual(achados, []);
});
