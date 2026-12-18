import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("pagina-fale-com-a-viva (mockup): títulos dos cartões laterais em verde, um passo maior", () => {
  const f = ler("app/(public)/ajuda/fale-com-a-viva/page.tsx");
  assert.equal((f.match(/<h2 className="flex items-center gap-2 font-title text-xl font-semibold text-forest">/g) ?? []).length, 2);
});

// Asserção alterada (E1418 F1, mockup pedido-moradia aprovado a 12/12/2026): o formulário passou a ter passos; o título
// de cada passo continua em verde, no mesmo tamanho. "Editar seu pedido" fica por cima do título na edição.
test("morador-pedir (mockup): título do formulário em verde", () => {
  const f = ler("app/(public)/pedidos/novo/page.tsx");
  assert.match(f, /className="font-title text-2xl font-semibold text-forest outline-none md:text-\[1\.75rem\]" data-testid="pedido-titulo-passo">\s*\{t\.titulo\}/);
  assert.match(f, /\{editarId && <p className="text-xs font-semibold text-muted">Editar seu pedido<\/p>\}/);
});
