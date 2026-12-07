/*
  LABORATÓRIO — dados de teste determinísticos no Supabase LOCAL (nunca produção).

  Personas (e-mails no domínio reservado .test — nunca chegam a ninguém):
    Ana (3 inquilinas), Paulo (proprietário: Gratuito, Essencial, Profissional,
    Gestor com 20 imóveis aprovados), Roberta (admin), Gustavo (o "invasor"
    dos testes de segurança, conta de inquilino comum).
  Imóveis com 8 fotos geradas (cômodos em cores, sem pessoas).

  Senha: UMA por noite, gerada pelo workflow (LAB_SENHA) e nunca gravada no
  repositório. Saídas:
    • GITHUB_ENV (quando existir): TESTES_* para a suíte E2E existente;
    • tests/laboratorio/saida/contas.json: só papéis e e-mails (sem senha).

  Contrato: Paulo Essencial × Ana Souza no imóvel 1 (60 dias, comissão 8% sobre o
  valor total do contrato = aluguel × 2 meses), para as telas de contrato terem dado REAL (sem modo demo).

  Rodar de novo no mesmo banco: as personas do laboratório (só e-mails
  @lab.vivanomads.test) são apagadas antes — a trava abaixo garante que isso só
  acontece no Supabase LOCAL.

  Uso: NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321 SUPABASE_SERVICE_ROLE_KEY=… LAB_SENHA=… node scripts/lab/seed-lab.mjs
*/
import { createClient } from "@supabase/supabase-js";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { ativarTotp } from "./totp.mjs";
import { semearPrecosDoLaboratorio } from "./precos-lab.mjs";
import { PERSONAS, urlsDasFotos as urlsDasFotosCom, criarContrato as criarContratoCom, cpfLab, criarImovel as criarImovelCom, criarParceiro as criarParceiroCom } from "./personas.mjs";

export { PERSONAS };

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const chave = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const senha = process.env.LAB_SENHA ?? "";

// TRAVA: só banco LOCAL. (O banco de produção é *.supabase.co, não o domínio do site.)
const host = (() => {
  try {
    return new URL(url).hostname;
  } catch {
    return "";
  }
})();
if (!["127.0.0.1", "localhost"].includes(host)) {
  console.error(`✗ Recusando: o laboratório só semeia o Supabase LOCAL (127.0.0.1/localhost). URL recebida: ${host || "(vazia)"}`);
  process.exit(1);
}
if (!chave || senha.length < 16) {
  console.error("✗ Faltou SUPABASE_SERVICE_ROLE_KEY ou LAB_SENHA (mínimo 16 caracteres).");
  process.exit(1);
}

const admin = createClient(url, chave, { auth: { persistSession: false, autoRefreshToken: false } });
// E1271: os construtores vivem em personas.mjs (puros, recebem o cliente); aqui ficam ligados ao cliente do laboratório.
const urlsDasFotos = () => urlsDasFotosCom(admin);
const criarContrato = (...a) => criarContratoCom(admin, ...a);
// ORDEM-DUET-2123: id FIXO por número de imóvel, só no laboratório. A /buscar (relevância) e a t245 (03, 04 e 06)
// desempatam pelo id; com ids sorteados, cada base semeada mostrava outros anúncios e a captura mudava entre o lab local
// e o do GitHub. Os fixos começam por "0000" (antes de qualquer id sorteado, salvo 1 em 65 536) e por um número próprio
// nos 6 primeiros caracteres (o código VN-XXXXXX de cada um continua único). O id do t2051 (00000000-…2051) segue o menor.
const idFixoDoImovel = (i) => `0000${i.toString(16).padStart(2, "0")}00-0000-4000-8000-${String(i).padStart(12, "0")}`;
const criarImovel = (ownerId, i, fotos, extra = {}) => criarImovelCom(admin, ownerId, i, fotos, { id: idFixoDoImovel(i), ...extra });
const criarParceiro = (...a) => criarParceiroCom(admin, ...a);


/**
 * Apaga as personas de uma rodada anterior (só e-mails do domínio reservado do
 * laboratório). O apagar em auth.users leva junto perfil, imóveis e o resto em
 * cascata. Só chega aqui depois da trava de banco LOCAL lá em cima.
 */
async function limparPersonas() {
  const emails = new Set(PERSONAS.map((p) => p.email));
  const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) throw new Error(`listar usuários: ${error.message}`);
  const antigos = (data?.users ?? []).filter((u) => u.email && emails.has(u.email) && u.email.endsWith("@lab.vivanomads.test"));
  for (const u of antigos) {
    // Imóveis antes do usuário: apagar em cascata pelo Auth esbarra no gatilho
    // recalc_listing_quality, que o serviço de Auth não pode executar.
    // Chamados também: a regra chamados_check (dono OU e-mail de visitante)
    // impede o "set null" da exclusão — achado P1, correção em migração própria.
    await admin.from("chamados").delete().eq("usuario_id", u.id);
    // Parceiros do t2045: galeria antes do parceiro, parceiro antes do usuário (como a massa da varredura).
    const { data: parcs } = await admin.from("parceiros").select("id").eq("user_id", u.id);
    for (const pc of parcs ?? []) await admin.from("parceiro_galeria").delete().eq("parceiro_id", pc.id);
    await admin.from("parceiros").delete().eq("user_id", u.id);
    const { error: eImoveis } = await admin.from("properties").delete().eq("owner_id", u.id);
    if (eImoveis) throw new Error(`apagar imóveis de ${u.email}: ${eImoveis.message}`);
    const { error: e } = await admin.auth.admin.deleteUser(u.id);
    if (e) throw new Error(`apagar ${u.email}: ${e.message || e.code || "erro do Auth"}`);
  }
  if (antigos.length) console.log(`✓ ${antigos.length} persona(s) da rodada anterior apagada(s)`);
}

// A admin do lab liga os alertas operacionais (padrão da coluna é false): sem isso avisarEquipe não manda o e-mail do chamado (t24/t30).
async function garantirUsuario(p) {
  const { data, error } = await admin.auth.admin.createUser({ email: p.email, password: senha, email_confirm: true, user_metadata: { full_name: p.nome } });
  if (error) throw new Error(`${p.email}: ${error.message}`);
  const id = data.user.id;
  const { error: e2 } = await admin
    .from("profiles")
    .upsert({ id, email: p.email, full_name: p.nome, role: p.role, cpf: cpfLab(PERSONAS.indexOf(p) + 1), ...(p.gestor ? { account_type: "gestor" } : {}), ...(p.role === "admin" ? { recebe_alertas_operacionais: true } : {}) }, { onConflict: "id" });
  if (e2) throw new Error(`perfil ${p.email}: ${e2.message}`);
  if (p.plano) {
    const { error: e3 } = await admin.from("subscriptions").insert({ owner_id: id, plan: p.plano, status: "active", gateway: "asaas" });
    if (e3) throw new Error(`assinatura ${p.email}: ${e3.message}`);
  }
  return id;
}

async function main() {
  await limparPersonas();
  const fotos = await urlsDasFotos();
  const ids = {};
  for (const p of PERSONAS) {
    ids[p.chave] = await garantirUsuario(p);
    console.log(`✓ ${p.chave.padEnd(22)} ${p.email}`);
  }
  // Paulo Essencial: o imóvel publicado da suíte E2E (R$ 3.200/mês).
  const imovel1 = await criarImovel(ids.PROPRIETARIO, 1, fotos, { ready_to_live_badge: true });
  await criarImovel(ids.PROPRIETARIO_GRATUITO, 2, fotos);
  await criarImovel(ids.PROPRIETARIO_PRO, 3, fotos);
  // Paulo Gestor: 20 imóveis com documentação APROVADA (elegível ao Gestor).
  for (let i = 0; i < 20; i++) {
    const pid = await criarImovel(ids.PROPRIETARIO_GESTOR, 100 + i, fotos);
    const { error } = await admin
      .from("qualification_checklists")
      .insert({ property_id: pid, owner_id: ids.PROPRIETARIO_GESTOR, document_status: "approved", document_reviewed_at: new Date().toISOString() });
    if (error) throw new Error(`qualificação ${i}: ${error.message}`);
  }
  console.log("✓ imóveis: 3 avulsos + 20 do Gestor (8 fotos cada)");
  // t2050 (E579): dono PJ que declarou emitir nota, com 1 anúncio ativo — o chip "Emite nota fiscal" da /buscar conta 1.
  {
    const { error } = await admin.from("profiles").update({ person_type: "pj", emite_nota_locacao: true }).eq("id", ids.PROPRIETARIO_PJ_NOTA);
    if (error) throw new Error(`t2050 dono PJ: ${error.message}`);
    await criarImovel(ids.PROPRIETARIO_PJ_NOTA, 4, fotos);
    console.log("✓ t2050: Dora Nota (PJ, emite nota) com 1 anúncio ativo");
  }
  // t2045 (E306): dois parceiros publicados — Lia com capa própria e galeria; Gil sem capa, só galeria.
  await criarParceiro(ids.PARCEIRO_CAPA, { nome: "Lia Capa Fotografia", slug: "lab-lia-capa", categoria: "fotografia", capa: true, n: 41 });
  await criarParceiro(ids.PARCEIRO_GALERIA, { nome: "Gil Galeria Limpeza", slug: "lab-gil-galeria", categoria: "limpeza", capa: false, n: 42 });
  await criarParceiro(ids.PARCEIRO_FOTO, { nome: "Caio Foto Manutenção", slug: "lab-caio-foto", categoria: "manutencao", capa: false, galeria: false, avatar: true, n: 43 });
  console.log("✓ t2045: parceiros publicados (A lab-gil-galeria só galeria; B lab-lia-capa com capa; C lab-caio-foto só foto de perfil)");
  // E604 (Gerente, 16/11): o caso duplicado para a t2051 — o imóvel 1 tem "TV" nas comodidades E o extra LEGADO "tv"
  // salvo (anúncio antigo), com nível calculado para o bloco "Extras" aparecer. A ficha mostra TV só nas comodidades.
  {
    const { error: eCom } = await admin.from("property_amenities").insert({ property_id: imovel1, category: "conforto", label: "TV", sort_order: 1 });
    if (eCom) throw new Error(`E604 comodidade: ${eCom.message}`);
    const { error: eNiv } = await admin.from("imovel_nivel").upsert({ property_id: imovel1, nivel: "essencial" }, { onConflict: "property_id" });
    if (eNiv) throw new Error(`E604 nível: ${eNiv.message}`);
    const { error: eExt } = await admin.from("imovel_extras").insert([{ property_id: imovel1, chave: "tv" }, { property_id: imovel1, chave: "air_fryer" }]);
    if (eExt) throw new Error(`E604 extras: ${eExt.message}`);
    console.log("✓ E604: imóvel 1 com TV nas comodidades e o extra legado 'tv'");
  }
  // t2049 e t2051 (ORDEM-DUET-112): massa de teste marcada para os dois testes órfãos que pulavam por falta de dado no
  // laboratório (sonda 44323854417). Os dois anúncios são do Paulo Profissional (persona de teste) e dizem no título que
  // são massa; o resto é igual aos outros anúncios semeados.
  {
    // t2049 (E522): um anúncio que aceita caução — o chip "Caução" da /buscar conta 1 e filtra (antes: 0, chip desabilitado).
    await criarImovel(ids.PROPRIETARIO_PRO, 5, fotos, { title: "Imóvel mobiliado de teste 5 — laboratório (massa t2049: aceita caução)", garantias_aceitas: ["caucao_avista"] });
    // t2051 (E604): um anúncio com nível calculado e um extra que NÃO é comodidade (Air fryer), para o bloco "Extras"
    // aparecer. A t2051 abre só os 6 primeiros da /buscar, e a relevância desempata pelo id (E810, ids sorteados): o id é
    // fixo e o menor possível, para este anúncio ser sempre um dos 6.
    const extras = await criarImovel(ids.PROPRIETARIO_PRO, 6, fotos, { id: "00000000-0000-4000-8000-000000002051", title: "Imóvel mobiliado de teste 6 — laboratório (massa t2051: extra fora das comodidades)" });
    const { error: eNiv } = await admin.from("imovel_nivel").upsert({ property_id: extras, nivel: "essencial" }, { onConflict: "property_id" });
    if (eNiv) throw new Error(`t2051 nível: ${eNiv.message}`);
    const { error: eExt } = await admin.from("imovel_extras").insert({ property_id: extras, chave: "air_fryer" });
    if (eExt) throw new Error(`t2051 extra: ${eExt.message}`);
    console.log("✓ t2049/t2051: massa marcada — 1 anúncio que aceita caução e 1 com extra fora das comodidades (id fixo, 1.º da relevância)");
    // ORDEM-DUET-2125 (caminho a): a t245, caso 08, captura o topo da página de um imóvel com a linha "Disponível a
    // partir de". O anúncio de exemplo calcula a data no servidor com o relógio real (emDias), e a base envelhecia a
    // cada dia. Este imóvel é só da t245 (nenhuma outra spec o toca) e tem a data LITERAL bem no futuro; quando 2028 se
    // aproximar, regenerar a base 08 é manutenção nomeada. O id (i = 200) fica depois de todos os outros na relevância, e
    // o created_at antigo tira-o dos destaques da home (os mais recentes). Na /buscar ele entra no fim, e a linha "Livre a
    // partir de" do cartão alonga as linhas da grelha (alturas iguais): as bases 03 e 04 a 1280 foram refeitas com ele.
    await criarImovel(ids.PROPRIETARIO_PRO, 200, fotos, { title: "Imóvel mobiliado de teste 200 — laboratório (massa t245: data fixa)", available_from: "2028-03-01", created_at: "2020-01-01T12:00:00Z" });
    console.log("✓ t245: imóvel da captura 08 com data fixa (01/03/2028)");
  }
  const contratoId = await criarContrato(imovel1, ids.INQUILINO3);
  console.log("✓ contrato: Paulo Essencial × Ana Souza (60 dias, comissão 8%)");
  // Documento de verdade para a conferência pública (/conferir/<código>):
  // informe anual, o único tipo que não exige pagamento ou acerto.
  const codigoConferir = randomBytes(16).toString("hex");
  const { error: eDoc } = await admin.from("documentos_fiscais").insert({
    tipo: "informe_anual",
    numero: `INF-LAB-${Date.now()}`,
    ano: new Date().getFullYear(),
    contrato_id: contratoId,
    owner_id: ids.PROPRIETARIO,
    tenant_id: ids.INQUILINO3,
    locador_nome: "Paulo Essencial",
    locatario_nome: "Ana Souza",
    valor: 3200,
    hash: randomBytes(32).toString("hex"),
    codigo_verificacao: codigoConferir,
    pdf_path: "lab/informe-de-teste.pdf",
  });
  if (eDoc) throw new Error(`documento de teste: ${eDoc.message}`);
  console.log("✓ documento de teste para /conferir");

  // E1291 (ORDEM-1708): a carga fixa de preços de Uberlândia ("Uberlandia", como na produção) — só no laboratório.
  await semearPrecosDoLaboratorio(admin);
  console.log("✓ carga fixa de preços (Uberlandia: 3 portes em vigor)");

  // Rondas de teste da Central de Agentes (só no banco local; marcadas [lab]).
  await admin.from("agentes_rondas").delete().like("resumo", "[lab]%");
  const minAtras = (m) => new Date(Date.now() - m * 60_000).toISOString();
  const rondasLab = [
    ["bruno", 5, "alerta", "[lab] Varri site, banco e Vercel. Duas coisas para a fila.", [{ prioridade: "P1", titulo: "Função sem search_path no Supabase" }, { prioridade: "P2", titulo: "Sitemap com URL que dá 404" }]],
    ["otavio", 180, "ok", "[lab] Conferi em produção os 3 itens do último pacote; todos verificados.", []],
    ["carla", 60, "ok", "[lab] Relatório do dia: 0 contratos novos, 2 pedidos, 23 imóveis (dados de teste).", []],
    ["helena", 240, "alerta", "[lab] Pendências do Daniel atualizadas.", [{ prioridade: "P2", titulo: "Contador ainda não respondeu sobre o CNPJ" }]],
    ["rafael", 600, "ok", "[lab] SEO: páginas de cidade indexáveis.", [{ prioridade: "P3", titulo: "Título da home com 70 caracteres" }]],
    ["marina", 2880, "falhou", "[lab] A ronda parou antes de ler os saldos dos serviços.", []],
  ];
  for (const [slug, m, status, resumo, achados] of rondasLab) {
    const { error } = await admin.from("agentes_rondas").insert({ agente_slug: slug, iniciada_em: minAtras(m), concluida_em: minAtras(m - 2), status, resumo, achados });
    if (error) throw new Error(`ronda ${slug}: ${error.message}`);
  }
  // Como em produção: a Viva está no ar (chat da /ajuda), sem tarefa agendada.
  await admin.from("agentes").update({ status: "ativo", rotina_texto: "No site, 24 h (chat da /ajuda)", trigger_id: null }).eq("slug", "viva");
  console.log("✓ rondas de teste da Central de Agentes");

  // 2FA da admin de teste (portão AAL2 do /admin, #422): cria e verifica o fator TOTP e guarda o
  // segredo para a suíte E2E (TESTES_ADMIN_TOTP_SEGREDO). Sem a chave anon (uso local avulso), pula.
  let segredoTotpAdmin = "";
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  if (anon) {
    const roberta = PERSONAS.find((p) => p.chave === "ADMIN");
    const cliente = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
    segredoTotpAdmin = await ativarTotp(cliente, roberta.email, senha);
    console.log("✓ 2FA (TOTP) da admin de teste ativado");
  }

  // Saídas: env para a suíte E2E (sem imprimir a senha) + lista de contas sem senha.
  const ge = process.env.GITHUB_ENV;
  if (ge) {
    for (const p of PERSONAS) {
      appendFileSync(ge, `TESTES_${p.chave}_EMAIL=${p.email}\nTESTES_${p.chave}_SENHA=${senha}\nTESTES_${p.chave}_NOME=${p.nome}\n`);
    }
    appendFileSync(ge, `TESTES_CONFERIR_CODIGO=${codigoConferir}\n`);
    if (segredoTotpAdmin) {
      console.log(`::add-mask::${segredoTotpAdmin}`);
      appendFileSync(ge, `TESTES_ADMIN_TOTP_SEGREDO=${segredoTotpAdmin}\n`);
    }
  }
  mkdirSync("tests/laboratorio/saida", { recursive: true });
  writeFileSync("tests/laboratorio/saida/contas.json", JSON.stringify(PERSONAS.map(({ chave, email, nome, role }) => ({ chave, email, nome, role })), null, 2));
  console.log("\n✅ Laboratório semeado.");
}

main().catch((e) => {
  console.error("✗ Falha no seed do laboratório:", e?.message ?? e);
  process.exit(1);
});
