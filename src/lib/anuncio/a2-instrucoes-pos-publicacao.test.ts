/*
  A2 (decisão do Daniel): as instruções de chegada e da casa abrem a MESMA fonte do fluxo do contrato
  (imovel_instrucoes_chegada, pelo EditorInstrucoes da estadia e por salvarInstrucoes), sem segunda casa para os mesmos
  dados. É um bloco OPCIONAL no ecrã que se segue à publicação, sem passo novo no assistente.
  Hoje não há ecrã próprio de pós-publicação: publicar leva a Meus anúncios. Leitura conservadora: Meus anúncios recebe
  ?publicado=<id> e mostra o bloco, fechado, por cima da lista.
  Roda: node --test src/lib/anuncio/a2-instrucoes-pos-publicacao.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const ler = (p: string) => readFileSync(p, "utf8");
const LIB = "src/lib/anuncio/pos-publicacao.ts";
const BLOCO = "src/components/anuncio/instrucoes-pos-publicacao.tsx";
const LISTA = "src/app/(dashboard)/dashboard/imoveis/page.tsx";
const CADASTRO = "src/app/(dashboard)/dashboard/imoveis/novo/page.tsx";
const UUID = "123e4567-e89b-42d3-a456-426614174000";

async function lib() {
  assert.ok(existsSync(LIB), "a lib pura do destino existe");
  return import("./pos-publicacao.ts");
}

test("A2-1: publicar um anúncio NOVO leva a Meus anúncios com ?publicado=<id>; o resto segue para a lista de sempre", async () => {
  const { destinoDepoisDeSalvar } = await lib();
  assert.equal(destinoDepoisDeSalvar({ asDraft: false, editando: false, id: UUID, destinoQual: null }), `/dashboard/imoveis?publicado=${UUID}`);
  assert.equal(destinoDepoisDeSalvar({ asDraft: true, editando: false, id: UUID, destinoQual: null }), "/dashboard/imoveis");
  assert.equal(destinoDepoisDeSalvar({ asDraft: false, editando: true, id: UUID, destinoQual: null }), "/dashboard/imoveis");
  assert.equal(destinoDepoisDeSalvar({ asDraft: false, editando: false, id: undefined, destinoQual: null }), "/dashboard/imoveis");
  // A qualificação, quando pedida, continua a vencer.
  assert.equal(destinoDepoisDeSalvar({ asDraft: false, editando: false, id: UUID, destinoQual: "/qualificar/x" }), "/qualificar/x");
});

test("A2-2: o id da URL só vale se for um UUID", async () => {
  const { idPublicadoDaUrl } = await lib();
  assert.equal(idPublicadoDaUrl(UUID), UUID);
  assert.equal(idPublicadoDaUrl(UUID.toUpperCase()), UUID.toUpperCase());
  for (const v of [undefined, "", "abc", `${UUID}x`, "1; drop table", ["a"] as unknown as string]) assert.equal(idPublicadoDaUrl(v), null);
});

test("A2-3: o cadastro usa o destino novo depois de salvar", () => {
  const pg = ler(CADASTRO);
  assert.match(pg, /router\.push\(destinoDepoisDeSalvar\(\{ asDraft, editando: !!editingId, id: res\.id \?\? targetId, destinoQual \}\)\);/);
  assert.doesNotMatch(pg, /router\.push\(destinoQual \?\? "\/dashboard\/imoveis"\)/);
});

test("A2-4: a mesma fonte — o leitor mora com os leitores da estadia, e o bloco grava pelo EditorInstrucoes (sem contrato)", () => {
  const est = ler("src/lib/data/estadia.ts");
  const fn = est.slice(est.indexOf("export async function instrucoesDoImovelParaEditar("));
  assert.ok(est.includes("export async function instrucoesDoImovelParaEditar("), "o leitor do dono mora em estadia.ts");
  assert.match(fn.slice(0, 900), /\.from\("imovel_instrucoes_chegada"\)\.select\("\*"\)\.eq\("property_id", propertyId\)\.maybeSingle\(\)/);
  assert.match(fn.slice(0, 900), /normalizarInstrucoes\(/);
  // Leitura falhou: null (o bloco não abre vazio a convidar a gravar por cima do que existe); sem linha: vazio.
  assert.match(fn.slice(0, 900), /if \(error\) return null;\s*return data \? normalizarInstrucoes\(data as Record<string, unknown>\) : \{\};/);
  const b = ler(BLOCO);
  assert.match(b, /import \{ EditorInstrucoes \} from "@\/app\/\(dashboard\)\/dashboard\/estadia\/\[contratoId\]\/estadia-tela";/);
  assert.match(b, /<EditorInstrucoes propertyId=\{p\.propertyId\} inicial=\{p\.inicial\} \/>/);
  // Sem segunda casa: nenhuma gravação própria nem outra tabela.
  assert.doesNotMatch(b, /\.from\(|salvarInstrucoes|createClient/);
});

test("A2-5: o bloco é opcional — fechado, diz que pode ficar para depois, sem botão primário próprio", () => {
  const b = ler(BLOCO);
  assert.match(b, /<details[^>]*data-testid="pos-publicacao-instrucoes"/);
  assert.doesNotMatch(b, /<details[^>]*\sopen\b/);
  assert.match(b, /\(opcional\)/);
  assert.match(b, /mais tarde/);
  assert.doesNotMatch(b, /variant="primary"|<Button\b/);
});

test("A2-6: Meus anúncios mostra o bloco só para o anúncio publicado do próprio dono", () => {
  const l = ler(LISTA);
  assert.match(l, /const publicadoId = idPublicadoDaUrl\(\(await searchParams\)\.publicado\);/);
  assert.match(l, /const publicado = publicadoId \? properties\.find\(\(p\) => p\.id === publicadoId && p\.status === "active"\) : undefined;/);
  assert.match(l, /instrucoesDoImovelParaEditar\(supabase, publicado\.id\)/);
  assert.match(l, /\{publicado && instrucoesDoPublicado && <InstrucoesPosPublicacao propertyId=\{publicado\.id\} titulo=\{publicado\.title\} inicial=\{instrucoesDoPublicado\} \/>\}/);
});

test("A2-7: nenhum passo novo no assistente", () => {
  const pg = ler(CADASTRO);
  assert.doesNotMatch(pg, /EditorInstrucoes|InstrucoesPosPublicacao|instrucoesDoImovelParaEditar/);
});
