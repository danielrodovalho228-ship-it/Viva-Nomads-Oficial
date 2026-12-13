#!/usr/bin/env node
/*
  E1271 PR 2 — a semente do ambiente de testes (ESPEC-E1271 v2, P2.1). Idempotente e sem apagar nada:
    - encontra cada conta do elenco pelo e-mail: actualiza a que existe e cria a que falta;
    - os imóveis e o contrato têm a chave natural "[semente] …" e só se criam se faltarem;
    - cada imóvel da semente tem o documento aprovado (ORDEM-DUET-2387; só se faltar);
    - a senha vem de TESTE_SENHA; não há leitura de produção, pg_dump nem cópia;
    - no fim confere o elenco (as quatro famílias e as marcas exactas) e falha se algo estiver errado.
  As travas (P2.1a) correm ANTES de qualquer ligação: o banco tem de ser o de TESTE_SUPABASE_URL e nunca o de produção
  (PRODUCAO_SUPABASE_HOST), e nenhuma conta pode estar fora de @teste.vivanomads.test sem estar nas exceções.

  Uso (o workflow semear-teste.yml):
    TESTE_SUPABASE_URL=… TESTE_SUPABASE_SERVICE_ROLE_KEY=… TESTE_SUPABASE_ANON_KEY=… TESTE_SENHA=… \
    PRODUCAO_SUPABASE_HOST=… [SAIDA_TOTP=ficheiro] node scripts/teste/semear.mjs
*/
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { ELENCO, IMOVEIS_DA_SEMENTE, conferirElenco, contasForaDoDominio, travaDaSemente } from "./elenco.mjs";

/**
 * O núcleo, sobre um "porto" (o acesso ao banco): o CLI liga-o ao Supabase; os testes, a um banco em memória.
 * @param {{ porto: any, senha: string, excecoes: { email: string, motivo: string }[], log?: (s: string) => void }} p
 */
export async function semear({ porto, senha, excecoes, log = () => undefined }) {
  const contas = await porto.listarContas();
  const fora = contasForaDoDominio(
    contas.map((c) => c.email),
    excecoes,
  );
  if (fora.length) throw new Error(`há ${fora.length} conta(s) fora de @teste.vivanomads.test e fora das exceções: ${fora.join(", ")} — nada foi escrito`);

  const porEmail = new Map(contas.map((c) => [String(c.email).trim().toLowerCase(), c.id]));
  const ids = {};
  for (const c of ELENCO) {
    let id = porEmail.get(c.email);
    if (id) await porto.atualizarConta(id, { senha });
    else id = await porto.criarConta({ email: c.email, senha, nome: c.nome });
    await porto.gravarPerfil(id, { email: c.email, full_name: c.nome, ...c.marcas });
    if (c.totp && !(await porto.temTotp(id))) await porto.inscreverTotp(id, c.email);
    ids[c.email] = id;
    log(`✓ ${c.familia.padEnd(10)} ${c.email}`);
  }

  // E1271 PR 3 (P3.4): a caixa simulada do site de testes, um bucket privado (só se faltar).
  await porto.garantirCaixa();

  for (const im of IMOVEIS_DA_SEMENTE) {
    let pid = await porto.acharImovel(im.titulo);
    if (!pid) pid = await porto.criarImovel(ids[im.dono], im.titulo, im.campos);
    // ORDEM-DUET-2387: o documento do imóvel aprovado (só se faltar; nada muda nas regras do produto). Sem ele, o
    // anúncio não conta como ativo de verdade e os pares de teste não combinam em todas as condições.
    if (await porto.garantirDocumentoAprovado(pid, ids[im.dono])) log(`✓ documento aprovado: ${im.titulo}`);
    if (im.contratoCom) {
      const existente = await porto.acharContrato(pid);
      const contrato = existente ?? (await porto.criarContrato(pid, ids[im.contratoCom], { inicioEmDias: im.inicioEmDias, ...(im.assinado ? { assinado: true } : {}) }));
      if (contrato) log(`✓ contrato de ${im.titulo}: VN-CT-${String(contrato).slice(0, 8).toUpperCase()}`);
      // Risco 3 (ORDEM-DUET 1581, opção i): o contrato de entrada futura que já existe renova a janela enquanto estiver
      // por assinar. Só os imóveis com inicioEmDias: o contrato do Imóvel 1 nunca é escrito.
      // A estadia que nasce assinada (Z-067) nunca é renovada: as datas de um contrato assinado não mudam.
      if (existente && im.inicioEmDias != null && !im.assinado) {
        const renovou = await porto.renovarContrato(existente, { inicioEmDias: im.inicioEmDias });
        log(renovou ? `✓ datas renovadas: entrada daqui a ${im.inicioEmDias} dias (${im.titulo})` : `· contrato de ${im.titulo} já assinado (ou não ativo): as datas ficam`);
      }
    }
  }
  log(`✓ imóveis da semente: ${IMOVEIS_DA_SEMENTE.length} (e os contratos)`);

  const perfis = await porto.lerPerfis(ELENCO.map((c) => c.email));
  const qaEntradas = {};
  const totp = {};
  for (const c of ELENCO.filter((x) => x.familia === "equipe")) {
    qaEntradas[c.email] = await porto.contarQaEntradas(ids[c.email]);
    totp[c.email] = await porto.temTotp(ids[c.email]);
  }
  const erros = conferirElenco({ perfis, qaEntradas, totp });
  if (erros.length) throw new Error(`o elenco não confere:\n  ${erros.join("\n  ")}`);
  log("✓ o elenco confere (quatro famílias, marcas exactas)");
}

/**
 * A caixa simulada do site de testes (P3.4): o bucket lab-caixa, PRIVADO. Cria-o se faltar; se já existir público,
 * recusa (os envios simulados nunca podem ficar à vista de quem tiver o endereço).
 * @param {{ getBucket: (n: string) => Promise<{ data: { public?: boolean } | null }>, createBucket: (n: string, o: { public: boolean }) => Promise<{ error: { message?: string } | null }> }} storage
 */
export async function garantirCaixaCom(storage, log = console.log) {
  const { data } = await storage.getBucket("lab-caixa");
  if (data) {
    if (data.public) throw new Error("o bucket lab-caixa existe e é público: torne-o privado no painel do Supabase (a semente não o muda sozinha)");
    return;
  }
  const { error } = await storage.createBucket("lab-caixa", { public: false });
  if (error) throw new Error(`criar a caixa lab-caixa: ${error.message ?? error}`);
  // E1305: pelo registo recebido (a linha de comando fica com o console.log); um teste passa o seu e o stdout do filho do
  // node --test fica só com o protocolo.
  log("✓ caixa simulada criada (bucket privado lab-caixa)");
}

/** O porto real: o cliente de serviço do projeto de testes. Exportado para a trava F-P (ORDEM-DUET 1581) o correr com
 *  o cliente verdadeiro e uma rede falsa; a linha de comando não muda.
 * @param {{ url: string, chaveServico: string, chaveAnon: string, senha: string, saidaTotp?: string }} p */
export async function portoSupabase({ url, chaveServico, chaveAnon, senha, saidaTotp }) {
  const { createClient } = await import("@supabase/supabase-js");
  const personas = await import("../lab/personas.mjs");
  const { ativarTotp } = await import("../lab/totp.mjs");
  const admin = createClient(url, chaveServico, { auth: { persistSession: false, autoRefreshToken: false } });
  const falha = (o, e) => {
    if (e) throw new Error(`${o}: ${e.message ?? e}`);
  };
  let fotos = null;
  let n = 1;
  return {
    async listarContas() {
      const todas = [];
      for (let page = 1; ; page++) {
        const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
        falha("listar contas", error);
        const us = data?.users ?? [];
        // ORDEM-DUET-2387: a conta já apagada no Auth (deleted_at; a prova de apagar a conta, ORDEM-DUET-2362, deixa-a assim,
        // com o e-mail trocado por um valor aleatório) não é uma conta viva: não entra na guarda D7 nem na procura por
        // e-mail. Uma conta VIVA fora do domínio e fora das exceções continua a ser recusada.
        todas.push(...us.filter((u) => !u.deleted_at).map((u) => ({ id: u.id, email: u.email ?? "" })));
        if (us.length < 1000) return todas;
      }
    },
    async criarConta({ email, senha: s, nome }) {
      const { data, error } = await admin.auth.admin.createUser({ email, password: s, email_confirm: true, user_metadata: { full_name: nome } });
      falha(`criar ${email}`, error);
      return data.user.id;
    },
    async atualizarConta(id, { senha: s }) {
      const { error } = await admin.auth.admin.updateUserById(id, { password: s, email_confirm: true });
      falha("actualizar conta", error);
    },
    async gravarPerfil(id, marcas) {
      const { error } = await admin.from("profiles").upsert({ id, ...marcas }, { onConflict: "id" });
      falha(`perfil ${marcas.email}`, error);
    },
    async lerPerfis(emails) {
      const { data, error } = await admin.from("profiles").select("email, role, is_teste, qa_admin, qa_leitor, recebe_alertas_operacionais").in("email", emails);
      falha("ler perfis", error);
      return data ?? [];
    },
    async contarQaEntradas(id) {
      const { count, error } = await admin.from("qa_entradas").select("id", { count: "exact", head: true }).eq("usuario_id", id);
      falha("qa_entradas", error);
      return count ?? 0;
    },
    async temTotp(id) {
      const { data, error } = await admin.auth.admin.mfa.listFactors({ userId: id });
      falha("fatores", error);
      return (data?.factors ?? []).some((f) => f.factor_type === "totp" && f.status === "verified");
    },
    async inscreverTotp(_id, email) {
      const cliente = createClient(url, chaveAnon, { auth: { persistSession: false, autoRefreshToken: false } });
      const segredo = await ativarTotp(cliente, email, senha);
      console.log(`::add-mask::${segredo}`);
      // O segredo só vai para o ficheiro pedido (o workflow guarda-o como artefacto de 1 dia, para o Daniel o gravar em
      // TESTE_EQUIPE_TOTP). Nunca para o log.
      if (saidaTotp) writeFileSync(saidaTotp, `${segredo}\n`, { mode: 0o600 });
      console.log("✓ TOTP da equipe inscrito (o segredo está no artefacto desta corrida, não no log)");
    },
    async garantirCaixa() {
      await garantirCaixaCom(admin.storage);
    },
    async acharImovel(titulo) {
      const { data, error } = await admin.from("properties").select("id").eq("title", titulo).maybeSingle();
      falha("achar imóvel", error);
      return data?.id ?? null;
    },
    // ORDEM-DUET-2257: `campos` sobrepõe-se ao padrão do laboratório (Centro, R$ 3.200, 1 quarto) — a variedade da busca.
    async criarImovel(ownerId, titulo, campos = {}) {
      fotos ??= await personas.urlsDasFotos(admin);
      return personas.criarImovel(admin, ownerId, n++, fotos, { ...campos, title: titulo });
    },
    // ORDEM-DUET-2387: uma qualificação com o documento aprovado, como a do laboratório (seed-lab.mjs, Paulo Gestor). Só
    // se o imóvel não tiver nenhuma aprovada; nunca altera nem apaga a que existe. Devolve true se escreveu.
    async garantirDocumentoAprovado(propertyId, ownerId) {
      const { data, error } = await admin.from("qualification_checklists").select("id").eq("property_id", propertyId).eq("document_status", "approved").limit(1);
      falha("ler documento do imóvel", error);
      if ((data ?? []).length) return false;
      const { error: e2 } = await admin
        .from("qualification_checklists")
        .insert({ property_id: propertyId, owner_id: ownerId, document_status: "approved", document_reviewed_at: new Date().toISOString() });
      falha("aprovar documento do imóvel", e2);
      return true;
    },
    async acharContrato(propertyId) {
      // E1283 (ORDEM-DUET 1587, lote 63): o contrato cancelado fica como histórico e não conta — sem um vivo, a semente
      // cria outro (o cancelado não ocupa o imóvel: o novo nasce no mesmo imóvel sem conflito).
      const { data, error } = await admin.from("contratos").select("id").eq("property_id", propertyId).neq("status", "cancelado").limit(1);
      falha("achar contrato", error);
      return data?.[0]?.id ?? null;
    },
    async criarContrato(propertyId, tenantId, opcoes) {
      return personas.criarContrato(admin, propertyId, tenantId, opcoes);
    },
    async renovarContrato(contratoId, opcoes) {
      return personas.renovarContrato(admin, contratoId, opcoes);
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const env = process.env;
  const erros = travaDaSemente(env);
  if (!env.TESTE_SUPABASE_SERVICE_ROLE_KEY) erros.push("falta TESTE_SUPABASE_SERVICE_ROLE_KEY");
  if (!env.TESTE_SUPABASE_ANON_KEY) erros.push("falta TESTE_SUPABASE_ANON_KEY");
  for (const e of erros) console.error(`::error::semente: ${e}`);
  if (erros.length) process.exit(1);
  try {
    const excecoes = JSON.parse(readFileSync(new URL("./excecoes-de-dominio.json", import.meta.url), "utf8"));
    const porto = await portoSupabase({ url: env.TESTE_SUPABASE_URL, chaveServico: env.TESTE_SUPABASE_SERVICE_ROLE_KEY, chaveAnon: env.TESTE_SUPABASE_ANON_KEY, senha: env.TESTE_SENHA, saidaTotp: env.SAIDA_TOTP });
    await semear({ porto, senha: env.TESTE_SENHA, excecoes, log: (s) => console.log(s) });
    console.log("✅ ambiente de testes semeado");
  } catch (e) {
    console.error(`::error::semente: ${e instanceof Error ? e.message : e}`);
    process.exit(1);
  }
}
