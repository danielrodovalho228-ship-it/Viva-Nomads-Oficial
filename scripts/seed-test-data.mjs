/*
  Seed de dados de TESTE — idempotente. Cria as contas de teste (via env, nunca
  no código) e UM imóvel publicado do proprietário-teste, para a suíte E2E
  (T-TRAV) e o teste de XSS terem contra o que rodar.

  Uso:
    node scripts/seed-test-data.mjs

  Requer (env / .env.local / secrets — NUNCA commitado):
    NEXT_PUBLIC_SUPABASE_URL
    SUPABASE_SERVICE_ROLE_KEY            (service role — só no servidor/CI)
    TESTES_INQUILINO_EMAIL / _SENHA / _NOME
    TESTES_INQUILINO2_EMAIL / _SENHA / _NOME   (opcional — T-TRAV-C recusa a 2ª)
    TESTES_PROPRIETARIO_EMAIL / _SENHA / _NOME
    TESTES_ADMIN_EMAIL / _SENHA / _NOME

  SALVAGUARDA: recusa rodar contra um projeto cujo host contenha o domínio de
  produção — seed só em projeto de teste.
*/
import { createClient } from "@supabase/supabase-js";
import { garantirImovelPublicado } from "./seed-imovel-publicado.mjs";
import { garantirTotpDaAdminDeTeste, entregarSegredoASuite } from "./seed-admin-totp.mjs";
import { recusaDaBaseDeProducao, zerarCotaDeFotosDaContaDeTeste } from "./seed-guardas.mjs";


/** UUID fixo do imóvel semeado — torna o upsert idempotente (sem duplicar). */
const SEED_PROPERTY_ID = "11111111-1111-4111-8111-111111111111";

function need(name) {
  const v = process.env[name];
  if (!v) {
    console.error(`✗ Faltou ${name}. Configure as contas/segredos de TESTE.`);
    process.exit(1);
  }
  return v;
}

/** Papéis e seus mapeamentos env → papel do banco. */
const CONTAS = [
  { key: "INQUILINO", role: "tenant", required: true },
  { key: "INQUILINO2", role: "tenant", required: false },
  { key: "PROPRIETARIO", role: "owner", required: true },
  { key: "ADMIN", role: "admin", required: true },
];

function lerConta({ key, role, required }) {
  const email = process.env[`TESTES_${key}_EMAIL`];
  const senha = process.env[`TESTES_${key}_SENHA`];
  const nome = process.env[`TESTES_${key}_NOME`] ?? `Teste ${key}`;
  if (!email || !senha) {
    if (required) {
      console.error(`✗ Faltou TESTES_${key}_EMAIL/_SENHA (papel obrigatório).`);
      process.exit(1);
    }
    return null; // papel opcional ausente → pula
  }
  return { key, role, email, senha, nome };
}

/** Acha o usuário auth por e-mail (paginando listUsers), ou null. */
async function acharUsuarioPorEmail(admin, email) {
  const alvo = email.toLowerCase();
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const achado = data.users.find((u) => (u.email ?? "").toLowerCase() === alvo);
    if (achado) return achado;
    if (data.users.length < 200) break; // última página
  }
  return null;
}

/** Cria (ou reaproveita) o usuário auth e devolve o id. */
async function garantirUsuario(admin, conta) {
  const existente = await acharUsuarioPorEmail(admin, conta.email);
  if (existente) {
    // Garante a senha conhecida (caso tenha sido trocada) e e-mail confirmado.
    await admin.auth.admin.updateUserById(existente.id, {
      password: conta.senha,
      email_confirm: true,
      user_metadata: { full_name: conta.nome },
    });
    return existente.id;
  }
  const { data, error } = await admin.auth.admin.createUser({
    email: conta.email,
    password: conta.senha,
    email_confirm: true,
    user_metadata: { full_name: conta.nome },
  });
  if (error) throw error;
  return data.user.id;
}

/** Upsert do profile com o papel correto. */
async function garantirPerfil(admin, id, conta) {
  const { error } = await admin.from("profiles").upsert(
    {
      id,
      full_name: conta.nome,
      email: conta.email,
      role: conta.role,
    },
    { onConflict: "id" },
  );
  if (error) throw error;
}

/**
 * O imóvel publicado do proprietário-teste (R$ 3.200/mês). ORDEM-DUET-2002: os dados sem o estado, as 8 fotos, o documento
 * e o conforto ANTES de publicar (scripts/seed-imovel-publicado.mjs); o estado só muda se ainda não estiver publicado.
 */
async function garantirImovel(admin, ownerId, urlBase) {
  await garantirImovelPublicado(admin, {
    id: SEED_PROPERTY_ID,
    ownerId,
    urlBase,
    dados: {
      owner_id: ownerId,
      title: "Studio mobiliado — conta de teste (E2E)",
      description:
        "Imóvel de teste semeado para a suíte E2E. Mobiliado, média duração (30–180 dias).",
      property_type: "Studio",
      address: "Centro",
      city: "Uberlândia",
      state: "MG",
      bedrooms: 1,
      bathrooms: 1,
      area_m2: 40,
      min_period_days: 30,
      monthly_price: 3200, // T-TRAV-D: 4 meses × 3200 = R$ 12.800
      ready_to_live_badge: true,
    },
  });
}

async function main() {
  const url = need("NEXT_PUBLIC_SUPABASE_URL");
  need("SUPABASE_SERVICE_ROLE_KEY");

  // ORDEM-DUET-2018: a guarda de anfitrião da casa contra PRODUCAO_SUPABASE_HOST, antes de qualquer cliente ou rede.
  const recusa = recusaDaBaseDeProducao(url, process.env);
  if (recusa) {
    console.error(`✗ Recusando: ${recusa}. Seed só em teste.`);
    process.exit(1);
  }

  const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const contas = CONTAS.map(lerConta).filter(Boolean);
  const idPorPapel = {};

  for (const conta of contas) {
    const id = await garantirUsuario(admin, conta);
    await garantirPerfil(admin, id, conta);
    idPorPapel[conta.key] = id;
    console.log(`✓ ${conta.key} (${conta.role}) → ${conta.email}`);
  }

  // ORDEM-DUET-2018: a cota diária de fotos da conta de proprietário de teste (partilhada por todas as E2E da prévia)
  // recomeça a cada corrida; só contas da lista fechada (scripts/seed-guardas.mjs).
  if (idPorPapel.PROPRIETARIO && process.env.GITHUB_ENV) {
    await zerarCotaDeFotosDaContaDeTeste(admin, "PROPRIETARIO", idPorPapel);
    console.log("✓ PROPRIETARIO: cota diária de fotos recomeçada");
  }

  await garantirImovel(admin, idPorPapel.PROPRIETARIO, url.replace(/\/+$/, ""));
  console.log(`✓ Imóvel publicado ${SEED_PROPERTY_ID} (R$ 3.200/mês) do proprietário-teste`);

  // ORDEM-DUET-2010: 2º fator da admin de teste (só esta conta, só no CI da prévia, onde há GITHUB_ENV). O segredo é o
  // do fator acabado de verificar e vai para a suíte no mesmo job — nenhum segredo novo gravado.
  if (idPorPapel.ADMIN && process.env.GITHUB_ENV) {
    const contaAdmin = contas.find((c) => c.key === "ADMIN");
    const segredo = await garantirTotpDaAdminDeTeste({
      admin,
      criarCliente: () => createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } }),
      userId: idPorPapel.ADMIN,
      email: contaAdmin.email,
      senha: contaAdmin.senha,
      url,
      env: process.env,
    });
    entregarSegredoASuite(segredo, process.env.GITHUB_ENV);
    console.log("✓ ADMIN: 2º fator (TOTP) verificado; segredo entregue à suíte (mascarado)");
  }

  console.log("\n✅ Seed concluído (idempotente).");
}

main().catch((e) => {
  console.error("✗ Falha no seed:", e?.message ?? e);
  process.exit(1);
});
