/*
  t400 — a cura da ORDEM-DUET-2080: a ligação da ACÇÃO de publicar à PORTA (faltaParaPublicar), provada no código.

  A spec t400 prova no banco real que a porta recusa (prontidaoDoImovel → podePublicar false, com o motivo do padrão
  mínimo). O que ela não prova é que a acção passa pela porta: a mordida da Pista 3 (c64027a18) deixou viver cinco dos
  sete mutantes. Aqui, três pontos (a especificação da ordem):
    1. o corpo EXACTO da porta, e a porta chamada em três sítios só — a declaração e as duas acções (criar e actualizar);
    2. nas duas acções, a chamada à porta e a recusa JUNTAS, sem condição a mais, dentro do ramo de publicar e ANTES de
       gravar o estado;
    3. o botão chega à acção como "publicar" (asDraft falso), no editor e no assistente.
  Mutantes que morrem aqui: T1, T2 (a acção chama a porta e ignora a recusa), T3 (a porta deixa sempre passar), T4 (a
  porta deixa passar o imóvel não encontrado), T5 (a recusa só vale para o já publicado), B1 (o Publicar do editor grava
  como rascunho), B2 (o Publicar do assistente grava como rascunho).
  Roda: node --test src/lib/data/t400-porta-publicar.test.ts
*/
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fonteSemComentarios } from "../fonte-sem-comentarios.ts";

const ler = (p: string) => fonteSemComentarios(readFileSync(new URL(p, import.meta.url), "utf8"));
const ACOES = ler("./actions.ts");
const EDITOR = ler("../../app/(dashboard)/dashboard/imoveis/[id]/editar/editar-client.tsx");
const ASSISTENTE = ler("../../app/(dashboard)/dashboard/imoveis/novo/page.tsx");
const REVISAR = ler("../../app/(dashboard)/dashboard/imoveis/novo/etapa-revisar.tsx");

/** O corpo de uma função de topo: da declaração até à próxima função de topo do ficheiro. */
function corpoDe(fonte: string, cabeca: string): string {
  const i = fonte.indexOf(cabeca);
  assert.ok(i >= 0, `achei ${cabeca}`);
  const fim = fonte.slice(i + cabeca.length).search(/\n(?:export )?(?:async )?function /);
  return fonte.slice(i, fim < 0 ? undefined : i + cabeca.length + fim);
}

/** O bloco `{ … }` que abre em `abre` (o índice do "{"), por equilíbrio de chaves. */
function bloco(fonte: string, abre: number): string {
  assert.equal(fonte[abre], "{");
  let d = 0;
  for (let k = abre; k < fonte.length; k++) {
    if (fonte[k] === "{") d++;
    else if (fonte[k] === "}" && --d === 0) return fonte.slice(abre, k + 1);
  }
  throw new Error("bloco sem fecho");
}

/** Profundidade de chaves de `ate` dentro do bloco (1 = directamente no bloco, sem condição a mais por cima). */
function profundidade(b: string, ate: number): number {
  let d = 0;
  for (let k = 0; k < ate; k++) d += b[k] === "{" ? 1 : b[k] === "}" ? -1 : 0;
  return d;
}

test("t400-1 a porta: o corpo exacto, e três sítios só (a declaração e as duas acções)", () => {
  const porta = corpoDe(ACOES, "async function faltaParaPublicar(");
  const corpo = porta.slice(porta.indexOf("{", porta.indexOf("): Promise<string | null>")));
  assert.equal(
    corpo.replace(/\s+/g, " ").trim(),
    '{ const pr = await prontidaoDoImovel(supabase, ownerId, id); if (!pr) return "Imóvel não encontrado."; if (pr.podePublicar) return null; return `Ainda falta para publicar: ${pr.faltam.join("; ")}.`; }',
  );
  assert.equal((ACOES.match(/\bfaltaParaPublicar\(/g) ?? []).length, 3, "a porta: declarada uma vez e chamada pelas duas acções");
  assert.equal((ACOES.match(/\bfaltaParaPublicar\b/g) ?? []).length, 3, "nenhuma outra referência (nem passada por valor)");
});

const CASOS = [
  {
    acao: "createProperty",
    ramo: "if (!input.asDraft) {",
    par: /const falta = await faltaParaPublicar\(supabase, user\.id, data\.id as string\);\s*if \(falta\) return \{ ok: false, id: data\.id, error: `\$\{falta\} O anúncio ficou salvo como rascunho\.` \};/,
    // MUDANÇA DECLARADA (Central, fatia 1b, 12/12/2026): publicar o anúncio novo é enviá-lo para a revisão da Central
    // (o "active" vem da aprovação). A porta recusa antes do envio.
    grava: "await enviarParaRevisao(createAdminClient(), data.id as string, user.id)",
  },
  {
    acao: "updateProperty",
    ramo: "if (input.asDraft === false) {",
    par: /const falta = await faltaParaPublicar\(supabase, user\.id, id\);\s*if \(falta\) return \{ ok: false, id, error: `\$\{falta\} Suas alterações foram salvas\.` \};/,
    grava: 'status: "active",',
  },
] as const;

for (const c of CASOS) {
  test(`t400-2 ${c.acao}: a porta e a recusa juntas, sem condição a mais, no ramo de publicar e antes de gravar o estado`, () => {
    const corpo = corpoDe(ACOES, `export async function ${c.acao}(`);
    // O ramo de publicar onde a porta mora: o último "${c.ramo}" antes da chamada (a acção tem outros ramos iguais —
    // a cidade fechada antes, os avisos depois de publicar).
    const chamada = corpo.indexOf("await faltaParaPublicar(");
    assert.ok(chamada > 0, `${c.acao}: chama a porta`);
    const abre = corpo.lastIndexOf(c.ramo, chamada);
    assert.ok(abre > 0, `${c.acao}: a porta mora num "${c.ramo}"`);
    const ramo = bloco(corpo, abre + c.ramo.length - 1);
    assert.ok(abre + ramo.length > chamada, `${c.acao}: a chamada está DENTRO do ramo de publicar`);
    const m = ramo.match(c.par);
    assert.ok(m, `${c.acao}: a chamada à porta e a recusa, juntas e à letra`);
    assert.equal(profundidade(ramo, m.index!), 1, `${c.acao}: a porta corre directamente no ramo de publicar (sem condição por cima)`);
    assert.equal((corpo.match(/\bfaltaParaPublicar\(/g) ?? []).length, 1, `${c.acao}: uma chamada só à porta`);
    assert.equal((corpo.match(/\bfalta\b/g) ?? []).length, 3, `${c.acao}: "falta" só se declara, se testa e se devolve`);
    const grava = corpo.indexOf(c.grava);
    assert.ok(grava > 0, `${c.acao}: achei a gravação do estado`);
    assert.ok(abre + m.index! < grava, `${c.acao}: a porta recusa ANTES de gravar o estado`);
  });
}

test("t400-3 o botão chega à acção como \"publicar\" (asDraft falso), no editor e no assistente", () => {
  // Editor: Publicar → publish() → saveSection("publicar", false) → updateProperty(id, buildInput(asDraft)) → { asDraft }.
  const pubEditor = corpoDe(EDITOR, "async function publish(");
  // MUDANÇA DECLARADA (Central, fatia 1b): o Publicar do rascunho envia para a revisão; o do pausado volta ao ar.
  assert.match(pubEditor, /const r = await saveSection\("publicar", false\);\s*if \(r === "revisao"\) setEnviadoAgora\(true\);\s*else if \(r\) setPublicadoAgora\(true\);/);
  assert.match(EDITOR, /<Button variant="gold" size="sm" onClick=\{publish\} disabled=\{!comp\.podePublicar \|\| !aceitouIa \|\| publishing\}>\s*(?:\{[^}]*\}\s*)*Publicar\s*<\/Button>/);
  const salvar = corpoDe(EDITOR, "async function saveSection(key: string, asDraft?: boolean)");
  assert.match(salvar, /await semQuedaDeRede\(updateProperty\(property\.id, buildInput\(asDraft\)\)\)/);
  const build = corpoDe(EDITOR, "function buildInput(asDraft?: boolean)");
  assert.match(build, /\n\s*asDraft,\n/, "buildInput leva o asDraft recebido, tal e qual");
  assert.doesNotMatch(build.slice(build.indexOf("{")), /\basDraft\s*(?::|=(?!=))/, "nada reescreve o asDraft no caminho");
  // Assistente: os dois "Publicar anúncio" (barra do celular e coluna do computador) chamam publish(false).
  assert.match(ASSISTENTE, /onClick=\{\(\) => publish\(false\)\}[^>]*data-testid="publicar-anuncio"/);
  // MUDANÇA DECLARADA (E1328, etapa D — Passo 10, decisão do coordenador de 06/12): um Publicar só, no rodapé do
  // assistente (todas as larguras) — a Revisão já não tem o seu.
  assert.doesNotMatch(REVISAR, /data-testid="publicar-anuncio"/);
  assert.equal((ASSISTENTE.match(/data-testid="publicar-anuncio"/g) ?? []).length, 1);
  assert.match(ASSISTENTE, /\n\s*publish=\{publish\}\n/, "a Revisão recebe o MESMO publish");
  const pubAssist = corpoDe(ASSISTENTE, "async function publish(asDraft = false, irParaQualificacao = false)");
  assert.match(pubAssist, /\n\s*asDraft,\n/, "o pedido leva o asDraft do botão");
  assert.doesNotMatch(pubAssist.slice(pubAssist.indexOf("{")), /\basDraft\s*(?::|=(?!=))/, "nada reescreve o asDraft no caminho");
  assert.match(pubAssist, /const res = targetId \? await updateProperty\(targetId, payload\) : await createProperty\(payload\);/);
});
