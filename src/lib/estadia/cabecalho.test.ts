/*
  §29, fatia 5 (camada de dados da Estadia): as subtelas que só mostram o cabeçalho não leem a estadia inteira.
  "Mensagens programadas" e "Encerrar contrato" usavam carregarEstadia, que faz o lote inteiro da página da Estadia
  (≈16 leituras: conferências, ocupantes, notas, aditivos, recibos, instruções, fotos…) para mostrar o título do
  imóvel, o número do contrato e, no encerrar, o estado e o pedido de encerramento. Agora leem só o cabeçalho:
  - a mesma conferência de quem é parte do contrato (contextoDaEstadia), com a mesma falha ("Tentar de novo") e o
    mesmo "não encontrado";
  - o pedido de encerramento, só no encerrar, com a MESMA leitura do carregarEstadia (uma função só).
  O prazo das conferências continua a ser congelado pela página da Estadia e pela rotina (congelarAbertasNaAncora).
  Roda: node --test src/lib/estadia/cabecalho.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { cabecalhoDaLinha, encerramentoDaLinha } from "./cabecalho.ts";

const RAIZ = new URL("../../../", import.meta.url).pathname;
const ler = (rel: string) => readFileSync(join(RAIZ, rel), "utf8");
const fn = (s: string, de: string) => {
  const i = s.indexOf(de);
  assert.ok(i >= 0, de);
  const j = s.indexOf("\nexport ", i + 1);
  return s.slice(i, j < 0 ? undefined : j);
};
const DIR = "src/app/(dashboard)/dashboard/estadia/[contratoId]";

test("o cabeçalho sai da linha do contrato, com o mesmo número público e o mesmo 'Imóvel' de recurso da vista", () => {
  const c = { id: "88a55504-2162-40bf-a707-68705de8e39c", status: "ativo", property_id: "p1", properties: { title: "Apto Centro", city: "Recife" } };
  assert.deepEqual(cabecalhoDaLinha(c, "inquilino"), {
    id: c.id,
    numero: "VN-CT-88A55504",
    papel: "inquilino",
    status: "ativo",
    imovel: { id: "p1", titulo: "Apto Centro", cidade: "Recife" },
  });
  const semImovel = cabecalhoDaLinha({ ...c, properties: null }, "proprietario");
  assert.deepEqual(semImovel.imovel, { id: "p1", titulo: "Imóvel", cidade: null });
  assert.equal(semImovel.papel, "proprietario");
});

// Cura do #4885 (Pista 3, comentário 7849657831, P12): o estado do contrato passa tal como está na linha. O "Encerrar
// contrato" decide por ele (e.status !== "ativo"): com um estado fixo, um contrato encerrado voltava a mostrar o formulário.
test("P12 — o estado do cabeçalho é o da linha, qualquer que seja (nunca um 'ativo' fixo)", () => {
  const c = { id: "88a55504-2162-40bf-a707-68705de8e39c", property_id: "p1", properties: null };
  for (const status of ["encerrado", "cancelado", "pendente_assinatura", "ativo"]) {
    assert.equal(cabecalhoDaLinha({ ...c, status }, "inquilino").status, status, status);
  }
});

test("o pedido de encerramento tem a mesma forma da vista (ou null)", () => {
  assert.equal(encerramentoDaLinha(null), null);
  assert.deepEqual(encerramentoDaLinha({ id: "e1", motivo: "mudanca", status: "aberto", criado_em: "2026-12-01T10:00:00Z", texto: "saio em janeiro" }), {
    id: "e1",
    motivo: "mudanca",
    status: "aberto",
    criadoEm: "2026-12-01T10:00:00Z",
    texto: "saio em janeiro",
  });
});

test("cabecalhoDaEstadia confere quem é parte, falha como a estadia e só lê o encerramento a pedido", () => {
  const src = ler("src/lib/data/estadia.ts");
  const f = fn(src, "export async function cabecalhoDaEstadia");
  assert.match(f, /export async function cabecalhoDaEstadia\(contratoId: string, opcoes: \{ encerramento\?: boolean \} = \{\}\)/);
  assert.match(f, /const ctx = await contextoDaEstadia\(contratoId\);/);
  assert.match(f, /if \("erro" in ctx && ctx\.falhou\) throw new Error\(MSG_ESTADIA_NAO_CARREGOU\);\n\s*if \("erro" in ctx\) return null;/);
  assert.match(f, /opcoes\.encerramento \? await pedidoDeEncerramento\(ctx\.admin, ctx\.c\) : null/);
  assert.match(f, /if \(enc\?\.error\) throw new Error\(MSG_ESTADIA_NAO_CARREGOU\);/);
  // Cura do #4885 (Pista 3, P20): o pedido lido CHEGA ao resultado. Sem isto, com um pedido já aberto, o "Encerrar"
  // voltava a mostrar o formulário e a pessoa podia pedir o encerramento duas vezes.
  assert.match(f, /const linha = \(enc\?\.data \?\? null\) as \{ id: string; motivo: string; status: string; criado_em: string; texto: string \| null \} \| null;/);
  assert.match(f, /return \{ \.\.\.cabecalhoDaLinha\(ctx\.c, ctx\.papel\), encerramento: encerramentoDaLinha\(linha\) \};/);
  assert.doesNotMatch(f, /\.from\(/, "nenhuma outra leitura além do contrato e do encerramento");
});

test("o encerramento lê-se numa função só, a mesma do carregarEstadia, com os mesmos filtros", () => {
  const src = ler("src/lib/data/estadia.ts");
  const p = fn(src, "export function pedidoDeEncerramento");
  assert.match(p, /\.from\("contrato_encerramento_pedidos"\)\s*\.select\("id, motivo, status, criado_em, texto"\)\s*\.eq\("contrato_id", c\.id\)\s*\.in\("status", \["aberto", "em_conducao", "concluido"\]\)\s*\.order\("criado_em", \{ ascending: false \}\)\s*\.limit\(1\)\s*\.maybeSingle\(\)/);
  const carregar = fn(src, "export async function carregarEstadia");
  assert.match(carregar, /pedidoDeEncerramento\(admin, c\),/);
  assert.doesNotMatch(carregar, /from\("contrato_encerramento_pedidos"\)/);
  // Cura do #4885 (Pista 3, P16): a vista leva o pedido lido no lote (lEnc → enc → e), não só uma chamada qualquer.
  assert.match(carregar, /const \{ data: enc \} = lEnc;/);
  assert.match(carregar, /const e = enc as \{ id: string; motivo: string; status: string; criado_em: string; texto: string \| null \} \| null;/);
  assert.match(carregar, /encerramento: encerramentoDaLinha\(e\),/);
  assert.equal(src.match(/from\("contrato_encerramento_pedidos"\)/g)?.length, 1);
});

test("Mensagens programadas e Encerrar contrato leem só o cabeçalho, e só usam campos que o cabeçalho tem", () => {
  const CAMPOS = new Set(["id", "numero", "papel", "status", "imovel", "encerramento"]);
  for (const [rel, chamada] of [
    [`${DIR}/mensagens/page.tsx`, /cabecalhoDaEstadia\(contratoId\)/],
    [`${DIR}/encerrar/page.tsx`, /cabecalhoDaEstadia\(contratoId, \{ encerramento: true \}\)/],
  ] as const) {
    const f = ler(rel);
    assert.match(f, chamada, rel);
    assert.doesNotMatch(f, /carregarEstadia/, rel);
    for (const m of f.matchAll(/\be\.(\w+)/g)) assert.ok(CAMPOS.has(m[1]), `${rel} usa e.${m[1]}`);
  }
});
