import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

// MUDANÇA DECLARADA (E1328, etapa D — Passo 1): o desenho aprovado troca a grade (nome centrado embaixo da foto, E607)
// por linhas grandes — a foto à esquerda e o nome ao lado, em todas as larguras; a tela real desenha com a TipoVista.
test("cadastro-imovel-01 (desenho E1328): a foto à esquerda e o nome do tipo ao lado, em destaque", () => {
  assert.match(ler("app/(dashboard)/dashboard/imoveis/novo/etapa-tipo.tsx"), /<TipoVista/);
  const vista = ler("components/cadastro-v2/etapa-tipo.tsx");
  assert.match(vista, /<img src=\{t\.foto\} alt="" className="h-16 w-24 shrink-0 rounded-lg object-cover" \/>\s*<span className="flex-1 text-base font-semibold text-ink">\{t\.rotulo\}<\/span>/);
});

test("cadastro-imovel-02: 'Faltam N fotos' uma vez só (a trava embaixo já diz)", () => {
  const f = ler("app/(dashboard)/dashboard/imoveis/novo/etapa-fotos.tsx");
  // E417 (D8): a trava do cartão sai de avisoDaContagem (mesma conta do número); o "Faltam" do topo some quando ela fala.
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 2 do protótipo): o cartão da contagem saiu; o número é "N de 8 mínimas" e
  // "Faltam N fotos" diz-se uma vez, em "Para publicar, falta:" (a trava "faltam" não se repete no passo).
  assert.doesNotMatch(f, /Faltam \$\{faltam\} fotos/);
  assert.match(f, /aviso\.trava !== "faltam"/);
});
