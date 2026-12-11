/*
  Prompt 58 — GUARDA do inventário: nenhuma tabela com coluna de dado pessoal nem bucket fica de fora.
  Roda: node --test src/lib/minimizacao/inventario.test.ts
*/
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { BUCKETS_INVENTARIADOS, INVENTARIO, JSONB_DE_FORNECEDOR, JSONB_PROPRIO, SEM_DADO_PESSOAL } from "../../config/retencao.ts";
import { eliminaDeVerdade } from "./regras.ts";

const DIR = new URL("../../../supabase/migrations/", import.meta.url);
const migracoes = readdirSync(DIR).filter((n) => n.endsWith(".sql")).sort().map((n) => readFileSync(new URL(n, DIR), "utf8"));

/** Nome de coluna que denuncia dado pessoal (nome, contato, documento, texto livre, arquivo, IP, coordenada…). */
const PESSOAL = /^(full_name|email|phone|telefone|whatsapp|cpf|cnpj|cpf_representante|documento|nome|tenant_name|tenant_contact|visitante_email|visitante_nome|author_name|body|corpo|texto|mensagem|apresentacao|observacao|observacoes|bio|ip|ip_hash|email_hash|lat|lng|local_trabalho|destino|caminho|foto_path|arquivo_path|document_path|storage_path|path|pdf_path|caf_result|fato|comentario|comentario_publico|comment|linkedin_url|avatar_url|dados_recebimento|razao_social|locador_nome|locatario_nome|locador_doc|locatario_doc|imovel_endereco|chave|token|texto_extraido|termo|recusa_texto|motivo|descricao|anexos|destinatario_mascarado|caso_documento_path|sessao|reject_reason|instrucao_saida|nota_privada_parte|nota_privada_viva|condominio_wifi_senha|condominio_recepcao|condominio_fechadura)$/;

function tabelasPessoais(): Map<string, Set<string>> {
  const t = new Map<string, Set<string>>();
  const add = (tab: string, col: string) => PESSOAL.test(col) && (t.get(tab) ?? t.set(tab, new Set()).get(tab)!).add(col);
  for (const s of migracoes) {
    for (const m of s.matchAll(/create table (?:if not exists )?(?:public\.)?([a-z_]+)\s*\(([\s\S]*?)\n\s*\);/g)) {
      for (const c of m[2].matchAll(/^\s*([a-z_]+)\s+[a-z]/gm)) add(m[1], c[1]);
    }
    for (const m of s.matchAll(/alter table (?:if exists )?(?:only )?(?:public\.)?([a-z_]+)([\s\S]*?);/g)) {
      for (const c of m[2].matchAll(/add column (?:if not exists )?([a-z_]+)/g)) add(m[1], c[1]);
    }
  }
  // Tabelas de backup/rascunho de migração (_bkp_, _backup_) não são do produto.
  for (const k of [...t.keys()]) if (k.startsWith("_")) t.delete(k);
  return t;
}

function bucketsDasMigracoes(): Set<string> {
  const b = new Set<string>();
  for (const s of migracoes) {
    for (const m of s.matchAll(/insert into storage\.buckets\s*\(([^)]*)\)\s*values\s*([\s\S]*?)(?:on conflict|;)/gi)) {
      for (const v of m[2].matchAll(/\(\s*'([a-z0-9-]+)'/g)) b.add(v[1]);
    }
    // E237 (0255): bucket apagado por migração posterior sai da conta.
    for (const m of s.matchAll(/delete from storage\.buckets where id = '([a-z0-9-]+)'/gi)) b.delete(m[1]);
  }
  return b;
}

const origens = new Set(INVENTARIO.map((x) => x.origem));

test("GUARDA: toda tabela com coluna de dado pessoal está no inventário (ou explicada em SEM_DADO_PESSOAL)", () => {
  const faltam = [...tabelasPessoais()].filter(([t]) => !origens.has(`public.${t}`) && !(t in SEM_DADO_PESSOAL)).map(([t, c]) => `${t} (${[...c].join(", ")})`);
  assert.deepEqual(faltam, [], `fora do inventário de src/config/retencao.ts:\n${faltam.join("\n")}`);
});

test("GUARDA: todo bucket das migrações está no inventário (e nada inventado)", () => {
  const nas = bucketsDasMigracoes();
  assert.ok(nas.size >= 10, `achei só ${nas.size} buckets nas migrações`);
  assert.deepEqual([...nas].filter((b) => !BUCKETS_INVENTARIADOS.includes(b)).sort(), [], "bucket fora do inventário");
  assert.deepEqual(BUCKETS_INVENTARIADOS.filter((b) => !nas.has(b)).sort(), [], "inventário cita bucket que não existe");
});

test("inventário: cada item tem finalidade e gatilho; real só na fase 1 com base proposta/legal e prazo definido", () => {
  const ids = new Set<string>();
  for (const x of INVENTARIO) {
    assert.ok(!ids.has(x.id), `id repetido: ${x.id}`);
    ids.add(x.id);
    assert.ok(x.finalidade.length > 3 && x.dado.length > 3, x.id);
    if (x.base === "pendente") assert.equal(eliminaDeVerdade(x), false, `${x.id}: prazo pendente nunca apaga de verdade`);
  }
  const reais = INVENTARIO.filter(eliminaDeVerdade).map((x) => x.id).sort();
  // ASSERÇÃO ALTERADA (E1399, ORDEM-DUET-2323, decisão do Gerente): entra "emails_teste" (7 dias desde a criação, fase 1).
  assert.deepEqual(reais, ["emails_teste", "inquilino-docs/recusado", "matricula/arquivo", "property-photos", "qualificacao/documento"]);
});

test("SEM_DADO_PESSOAL não esconde tabela que está no inventário", () => {
  for (const t of Object.keys(SEM_DADO_PESSOAL)) assert.ok(!origens.has(`public.${t}`), t);
});

/*
  Prompt 58 — nenhuma coordenada de PESSOA sem decisão escrita. Toda tabela com lat/lng (ou ponto em jsonb) está aqui
  com o motivo; tabela nova com coordenada derruba o teste. A medição de internet guarda só a distância em metros.
*/
const COORDENADAS_PERMITIDAS: Record<string, string> = {
  properties: "lugar: o imóvel",
  property_workspaces: "lugar: o espaço de trabalho do imóvel",
  proximidades_cep: "lugar: cache de proximidades por CEP",
  parceiros: "lugar: a base de atendimento do parceiro",
  destinos: "lugar: hospital, universidade ou empresa",
  "profiles.local_trabalho": "PESSOA: endereço de trabalho digitado (Prompt 37); prazo no item 13",
  "pedidos_moradia.destino": "PESSOA: destino do pedido de moradia (Prompt 37); prazo no item 13",
  destinos_pessoais: "PESSOA: 'Outro local' da busca (DESTINO-PESSOAL-B), ponto com 3 casas, RLS só da pessoa; admin vê só o agregado de 5+",
};

test("coordenadas: só nas tabelas permitidas, com motivo; a medição de internet não guarda ponto", () => {
  const achadas = new Set<string>();
  for (const f of readdirSync(DIR).filter((x) => x.endsWith(".sql")).sort()) {
    const sql = readFileSync(new URL(f, DIR), "utf8").replace(/--.*$/gm, "");
    for (const m of sql.matchAll(/create table (?:if not exists )?(?:public\.)?(\w+)\s*\(([\s\S]*?)\n\);/gi)) {
      if (/^\s*(lat|lng|latitude|longitude)\s/im.test(m[2])) achadas.add(m[1]);
    }
    for (const m of sql.matchAll(/alter table (?:only )?(?:public\.)?(\w+)\s+add column (?:if not exists )?(\w+)\s+(\w+)/gi)) {
      if (/^(lat|lng|latitude|longitude)$/i.test(m[2])) achadas.add(m[1]);
      if (/^(local_trabalho|destino)$/i.test(m[2]) && /^jsonb$/i.test(m[3])) achadas.add(`${m[1]}.${m[2]}`);
    }
  }
  const sobrando = [...achadas].filter((t) => !(t in COORDENADAS_PERMITIDAS)).sort();
  assert.deepEqual(sobrando, [], `coordenada sem decisão escrita: ${sobrando.join(", ")}`);
  assert.ok(!achadas.has("internet_medicoes"), "a medição guarda só a distância");
});

/*
  E293 P3 — GUARDA das colunas jsonb: toda coluna jsonb das migrações está classificada — ou recebe saída de fornecedor
  (e diz o que fica nela) ou é nossa/da pessoa. Uma coluna jsonb nova sem decisão quebra este teste.
*/
function colunasJsonb(): Set<string> {
  const out = new Set<string>();
  for (const s of migracoes) {
    for (const m of s.matchAll(/create table (?:if not exists )?(?:public\.)?([a-z_0-9]+)\s*\(([\s\S]*?)\n\s*\);/g)) {
      for (const c of m[2].matchAll(/^\s*([a-z_0-9]+)\s+jsonb/gm)) out.add(`${m[1]}.${c[1]}`);
    }
    for (const m of s.matchAll(/alter table (?:if exists )?(?:only )?(?:public\.)?([a-z_0-9]+)([\s\S]*?);/g)) {
      for (const c of m[2].matchAll(/add column (?:if not exists )?([a-z_0-9]+)\s+jsonb/g)) out.add(`${m[1]}.${c[1]}`);
    }
  }
  return out;
}

test("GUARDA (E293 P3): toda coluna jsonb está classificada — de fornecedor (com o que fica) ou nossa", () => {
  const nas = colunasJsonb();
  assert.ok(nas.size >= 40, `achei só ${nas.size} colunas jsonb nas migrações`);
  const faltam = [...nas].filter((c) => !(c in JSONB_DE_FORNECEDOR) && !(c in JSONB_PROPRIO)).sort();
  assert.deepEqual(faltam, [], `coluna jsonb sem decisão (src/config/retencao.ts, JSONB_DE_FORNECEDOR ou JSONB_PROPRIO):\n${faltam.join("\n")}`);
  const inventadas = [...Object.keys(JSONB_DE_FORNECEDOR), ...Object.keys(JSONB_PROPRIO)].filter((c) => !nas.has(c)).sort();
  assert.deepEqual(inventadas, [], "a lista cita coluna jsonb que não existe nas migrações");
  const nasDuas = Object.keys(JSONB_DE_FORNECEDOR).filter((c) => c in JSONB_PROPRIO);
  assert.deepEqual(nasDuas, [], "coluna nas duas listas");
});

test("GUARDA (E293 P3): as colunas que já guardaram saída de fornecedor estão na lista de fornecedor, com o que fica", () => {
  for (const c of ["property_ownership_checks.campos_extraidos", "property_ownership_checks.onus", "qualification_checklists.conferencia", "tenant_verifications.caf_result", "proximidades_cep.itens"]) {
    assert.ok(c in JSONB_DE_FORNECEDOR, c);
  }
  for (const [c, fica] of Object.entries(JSONB_DE_FORNECEDOR)) {
    assert.ok(fica.length > 20 && /:/.test(fica), `${c}: diga o fornecedor e o que fica`);
  }
});
