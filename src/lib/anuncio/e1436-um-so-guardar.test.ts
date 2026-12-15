/*
  E1436 (fatia 1) × Etapa 10 (coordenador, 11/12), na fusão com a principal: um só botão de guardar na revisão.
  O rodapé do mockup e1436 leva o "Salvar e sair" no rascunho (em todas as etapas); na edição de um anúncio publicado
  o rodapé não o tem, e o da revisão (o da Etapa 10) fica só aí. Assim nunca há dois "Salvar e sair" na mesma tela,
  nem nenhum na edição.
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const ler = (p: string) => readFileSync(join(process.cwd(), "src", p), "utf8");
const pagina = ler("app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const revisar = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx");

test("o rodapé tem o 'Salvar e sair' só no rascunho (sem editId)", () => {
  const rodape = pagina.slice(pagina.indexOf("<RodapeCadastro"), pagina.indexOf('data-testid="cadastro-salvar-sair"'));
  assert.match(rodape, /secundario=\{\s*editId \? null : \(/);
});

test("a revisão tem o seu 'Salvar e sair' só na edição (editingId)", () => {
  assert.match(revisar, /\{p\.editingId && \(\s*<Button[^\n]*data-testid="revisao-salvar-e-sair"/);
});
