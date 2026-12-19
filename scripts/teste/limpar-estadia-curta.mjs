#!/usr/bin/env node
/*
  Desfaz a estadia curta da prova da saída (scripts/teste/semente-estadia-curta.mjs), SÓ no banco de TESTE. Apaga só o
  que tem a marca "[semente] estadia curta 17/12": o imóvel do proprietario2 com esse título exacto e o que pende dele.
  Ordem: (1) os contratos do imóvel; (2) as linhas que NÃO caem em cascata (on delete set null: ficariam órfãs) — as
  notas fiscais, as ordens de serviço, os pedidos a parceiros (a limpeza), as pendências de conforto e as avaliações
  desses contratos; (3) as fotos da vistoria (bucket "conferencia", pasta do contrato); (4) o imóvel — e com ele, em
  cascata, o contrato, o bloco, as instruções, os pagamentos, as vistorias e os itens, o acerto, o encerramento.
  No fim relê: se o imóvel marcado ainda existe, falha (nunca diz "limpo" sem conferir).
  Fica (imutável por desenho): documentos_registro, o livro de registro, que não aceita delete (marcado is_teste), e
  documentos_fiscais — o exercício da saída emite nota (o acerto da caução) e a nota não aceita delete (0083
  documentos_fiscais_sem_delete). A limpeza lê e relata as notas do contrato (tipo, número, valor, se são do
  proprietario2 e se levam CPF/CNPJ, nunca o número do documento) e deixa o on delete set null desligá-las da estadia,
  o que a 0376 permite (os ids só mudam para NULL). Relê depois: nota ainda ligada ao contrato é erro.
  Passo único no fim do exercício (decisão do coordenador, 17/12).

  Uso (o workflow semear-teste.yml, com limpar_estadia_curta = true):
    TESTE_SUPABASE_URL=… TESTE_SUPABASE_SERVICE_ROLE_KEY=… TESTE_SENHA=… PRODUCAO_SUPABASE_HOST=… \
    node scripts/teste/limpar-estadia-curta.mjs
*/
import { fileURLToPath } from "node:url";
import { DONO, MARCA, PERFIS, perfilDaSemente, portoSupabase as portoDaSemente, travaDaSementeCurta } from "./semente-estadia-curta.mjs";

/** As FKs para contratos com on delete set null (as outras 25 são cascade): apagadas à mão antes do imóvel. */
export const TABELAS_SEM_CASCATA = [
  { tabela: "service_orders", coluna: "contrato_id" },
  { tabela: "parceiro_pedidos", coluna: "contrato_id" },
  { tabela: "conforto_pendencias", coluna: "contrato_id" },
  { tabela: "avaliacoes", coluna: "contrato_id" },
];

/** As notas fiscais: set null para contratos também, mas imutáveis e sem DELETE — ficam, desligadas da estadia. */
export const DOCUMENTOS_QUE_FICAM = [
  { tabela: "documentos_fiscais", coluna: "contrato_id" },
  { tabela: "documentos_fiscais", coluna: "encerramento_contrato_id" },
];

/** PURO. O que se relata de cada nota: nunca o CPF/CNPJ, só se ele existe e se a nota é do proprietario2. */
export function resumoDosDocumentos(docs, donoId) {
  const temDoc = (v) => typeof v === "string" && v.trim() !== "";
  return docs.map((d) => ({ id: d.id, tipo: d.tipo, numero: d.numero, valor: d.valor, do_proprietario: d.owner_id === donoId, doc_do_locador: temDoc(d.locador_doc) }));
}

/** PURO. Os ids a apagar; recusa (lança) tudo o que não seja exactamente a marca, do proprietario2. */
export function alvoDaLimpeza({ donoId, imoveis, marca = MARCA }) {
  for (const i of imoveis) {
    if (i.title !== marca) throw new Error(`o imóvel ${i.id} não tem a marca exacta: não apago`);
    if (i.owner_id !== donoId) throw new Error(`o imóvel ${i.id} não é do proprietario2: não apago`);
  }
  return { imoveis: imoveis.map((i) => i.id) };
}

export async function limparEstadiaCurta(porto, perfil = PERFIS.curta) {
  const dono = await porto.acharConta(DONO);
  if (!dono) throw new Error(`a conta ${DONO} (proprietario2) não existe no banco de teste`);
  const alvo = alvoDaLimpeza({ donoId: dono.id, imoveis: await porto.imoveisMarcados(), marca: perfil.marca });
  if (alvo.imoveis.length === 0) return { imoveis: 0, contratos: 0, documentos: [], documentosAindaLigados: 0 };
  const contratos = await porto.contratosDosImoveis(alvo.imoveis);
  let documentos = [];
  if (contratos.length) {
    documentos = resumoDosDocumentos(await porto.documentosFiscais(contratos), dono.id);
    for (const { tabela, coluna } of TABELAS_SEM_CASCATA) await porto.apagarPor(tabela, coluna, contratos);
    await porto.apagarFotos(contratos);
  }
  await porto.apagarImoveis(alvo.imoveis);
  const resta = await porto.imoveisMarcados();
  if (resta.length) throw new Error(`o imóvel marcado ainda existe depois da limpeza (${resta.map((i) => i.id).join(", ")})`);
  const ligadas = contratos.length ? await porto.documentosFiscais(contratos) : [];
  if (ligadas.length) throw new Error(`${ligadas.length} nota(s) fiscal(is) ainda ligada(s) ao contrato depois da limpeza`);
  return { imoveis: alvo.imoveis.length, contratos: contratos.length, documentos, documentosAindaLigados: 0 };
}

export function portoSupabase(admin, perfil = PERFIS.curta) {
  const base = portoDaSemente(admin, perfil);
  const falha = (o, e) => {
    if (e) throw new Error(`${o}: ${e.message}`);
  };
  return {
    acharConta: base.acharConta,
    imoveisMarcados: base.imoveisMarcados,
    async contratosDosImoveis(ids) {
      const { data, error } = await admin.from("contratos").select("id").in("property_id", ids);
      falha("contratos do imóvel", error);
      return (data ?? []).map((c) => c.id);
    },
    async documentosFiscais(contratoIds) {
      // Só leitura: as notas ligadas ao contrato por qualquer das duas colunas (DOCUMENTOS_QUE_FICAM).
      const lista = contratoIds.join(",");
      const { data, error } = await admin
        .from("documentos_fiscais")
        .select("id, tipo, numero, valor, owner_id, locador_doc, contrato_id, encerramento_contrato_id")
        .or(`contrato_id.in.(${lista}),encerramento_contrato_id.in.(${lista})`);
      falha("ler as notas fiscais do contrato", error);
      return data ?? [];
    },
    async apagarPor(tabela, coluna, ids) {
      // Conta antes: o service_role não tem DELETE em documentos_fiscais (imutável, corrida 50052668587); sem linhas,
      // não há nada a apagar. Com linhas e delete recusado, falha aqui — antes do imóvel, nada fica órfão.
      const { count, error } = await admin.from(tabela).select("id", { count: "exact", head: true }).in(coluna, ids);
      falha(`contar ${tabela}.${coluna}`, error);
      if (!count) return;
      falha(`apagar ${count} linha(s) de ${tabela}.${coluna}`, (await admin.from(tabela).delete().in(coluna, ids)).error);
    },
    async apagarFotos(contratoIds) {
      for (const id of contratoIds) {
        const { data, error } = await admin.storage.from("conferencia").list(id, { limit: 1000 });
        falha("listar as fotos da vistoria", error);
        const caminhos = (data ?? []).map((f) => `${id}/${f.name}`);
        if (caminhos.length) falha("apagar as fotos da vistoria", (await admin.storage.from("conferencia").remove(caminhos)).error);
      }
    },
    async apagarImoveis(ids) {
      falha("apagar o imóvel", (await admin.from("properties").delete().in("id", ids).eq("title", perfil.marca)).error);
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const env = process.env;
  const erros = travaDaSementeCurta(env);
  for (const e of erros) console.error(`::error::limpar estadia curta: ${e}`);
  if (erros.length) process.exit(1);
  try {
    const { createClient } = await import("@supabase/supabase-js");
    const admin = createClient(env.TESTE_SUPABASE_URL, env.TESTE_SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
    const perfil = perfilDaSemente(env.SEMENTE_PERFIL);
    const r = await limparEstadiaCurta(portoSupabase(admin, perfil), perfil);
    for (const d of r.documentos)
      console.log(`nota fiscal que fica (desligada): ${d.tipo} nº ${d.numero}, R$ ${d.valor}, do proprietario2: ${d.do_proprietario ? "sim" : "não"}, CPF/CNPJ do locador: ${d.doc_do_locador ? "presente" : "ausente"}`);
    console.log(r.imoveis ? `✅ estadia curta apagada: ${r.imoveis} imóvel, ${r.contratos} contrato(s), ${r.documentos.length} nota(s) fiscal(is) desligada(s); a releitura acha 0 imóveis e 0 notas ligadas` : "✓ nada com a marca: nada apagado");
  } catch (e) {
    console.error(`::error::limpar estadia curta: ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
}
