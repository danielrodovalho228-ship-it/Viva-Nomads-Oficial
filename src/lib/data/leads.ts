import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { conversationId } from "@/lib/messages/conversation-id";
import { categoriaLabelParaDono } from "@/config/categorias-profissionais";
import { motivoParaDono } from "@/lib/pedidos/pedidos";
import { oQueImportaParaDono } from "@/lib/anuncio/perto-motivo";
import { dataBR } from "@/lib/utils";
import { dadosDoImovelDaCandidatura } from "@/lib/data/candidatura-email";
import { decisaoDaCandidatura, periodoDaCandidatura } from "@/lib/notifications/dados-candidatura";
import { envioDaCandidatura } from "@/lib/candidaturas-envio";
import { SAMPLE_LEADS, type Lead, type Light } from "./lead-types";
import { cartaoCandidato } from "@/lib/perfil/perfil-publico";
import { fatosDosSelos, numerosDeConfianca } from "@/lib/data/confianca-do-perfil";
import { linhaResumoCandidatura, type NumerosDeConfianca } from "@/lib/perfil/numeros-de-confianca";
import { selosExplicados, type FatosDosSelos } from "@/lib/perfil/selos-explicados";
import { sinaisPorQueParaDono, type PorQueNaCidade } from "@/lib/perfil/por-que-na-cidade";
import { linkedinConectados } from "@/lib/linkedin/servidor";
import { vinculosConfirmados } from "@/lib/vinculo/servidor";
import { signAvatarPath } from "@/lib/data/avatar-url";
import { getReputacao } from "@/lib/data/avaliacoes-actions";
import { estadosIdentidade } from "@/lib/identidade/estado-servidor";
import { triagemVinculoAtiva } from "@/lib/triagem/chave";
import { textoParaDono, type LinhaVinculo } from "@/lib/triagem/vinculo";
import { donoVeFichaPet, petsVaoNaCandidatura, resumoPetsCandidatura, type PetResumo } from "@/lib/anuncio/ficha-pet-dono";
import { umPorPessoaEImovel } from "@/lib/painel/interessados-unicos";
import { IDENTIDADE_INDISPONIVEL, identidadeParaOutraParte, type EstadoIdentidade } from "@/lib/identidade/estado";
import { temDocumento } from "@/lib/data/documento-servidor";
import { LINK_DOCUMENTO, MSG_DOCUMENTO } from "@/lib/documento-pessoa";

// Re-exporta os utilitários puros para compatibilidade com importações server-side.
export { SAMPLE_LEADS, LIGHT_SHORT, leadScore, leadSummary } from "./lead-types";
export type { Lead, Light } from "./lead-types";

interface LeadRow {
  id: string;
  status: string;
  tenant_id: string;
  property_id: string;
  created_at: string | null;
  property: { title: string | null; pets_allowed?: boolean | null } | null;
}

interface VerificacaoRow {
  tenant_id: string;
  traffic_light: Light | null;
  risk_categories: string[] | null;
}

/**
 * Prompt 6 (17/10): antes do aceite o proprietário vê "Candidato(a)" — sem nome, foto ou contato, só os
 * sinais; depois do aceite, nome curto (primeiro nome + inicial) e foto. Contato nunca. Regra pura em
 * src/lib/perfil/perfil-publico.ts (cartaoCandidato).
 */
/**
 * Lista os leads do proprietário logado. No modo demonstração (sem Supabase)
 * mostra exemplos; no modo REAL nunca inventa leads — sem sessão, erro ou banco
 * vazio devolve lista vazia (a página mostra o estado "ainda sem leads").
 */
const MSG_INTERESSADOS_NAO_CARREGARAM = "Não foi possível carregar os interessados agora.";

/**
 * Auditoria de erros e estados vazios, achado nº 5: com `exigir` (a tela Interessados), uma falha do banco LANÇA em vez
 * de mostrar "nenhum interessado" — o dono acharia que ninguém se candidatou.
 */
export async function listLeads(opcoes: { exigir?: boolean } = {}): Promise<Lead[]> {
  const supabase = await createClient();
  if (!supabase) return SAMPLE_LEADS;

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data, error } = await supabase
    .from("leads")
    .select(
      `id, status, tenant_id, property_id, created_at,
       property:properties!leads_property_id_fkey ( title, pets_allowed )`
    )
    .eq("owner_id", user.id)
    .order("created_at", { ascending: false });

  if (error && opcoes.exigir) throw new Error(MSG_INTERESSADOS_NAO_CARREGARAM);
  if (error || !data) return [];
  // PROP-3 (E118): uma pessoa por imóvel (a candidatura mais recente).
  const rows = umPorPessoaEImovel(data as unknown as LeadRow[]);

  // leads e tenant_verifications não têm FK entre si (o embed dava 400 e a
  // lista vinha vazia), e a RLS de tenant_verifications só deixa o admin ler.
  // Busca pelo servidor SÓ os inquilinos dos leads deste proprietário (a
  // verificação mais recente de cada um).
  const verificacoes = new Map<string, VerificacaoRow>();
  const admin = createAdminClient();
  const tenantIds = [...new Set(rows.map((r) => r.tenant_id))];
  // Nome e categoria do inquilino: a RLS de profiles só deixa a própria pessoa
  // (e o admin) ler — o embed voltava vazio e o dono via "Interessado" até
  // depois do aceite. Lidos pelo servidor SÓ para os inquilinos dos leads deste
  // dono, e só nome + categoria (nunca e-mail ou telefone). O nome passa por
  // nomeExibido: primeiro nome antes do aceite, completo depois.
  type PerfilLinha = { full_name: string | null; professional_category: string | null; avatar_url: string | null; created_at: string | null };
  const perfis = new Map<string, PerfilLinha>();
  if (admin && tenantIds.length > 0) {
    const { data: ps } = await admin.from("profiles").select("id, full_name, professional_category, avatar_url, created_at").in("id", tenantIds);
    for (const p of (ps ?? []) as (PerfilLinha & { id: string })[]) perfis.set(p.id, p);
  }
  // Sinais do candidato (prompt 6): pets da ficha, e-mail confirmado (selo real) e reputação — lidos pelo
  // servidor só para os inquilinos dos leads deste dono. Nunca e-mail ou telefone em si.
  const pets = new Map<string, number>();
  // Ficha do pet para o dono (complemento do #876): nome, espécie e porte no cartão; o resto só em "Ver ficha do pet".
  const petsResumo = new Map<string, PetResumo[]>();
  const contratoDaCandidatura = new Map<string, string>();
  const emailOk = new Map<string, boolean>();
  const reputacoes = new Map<string, { media: number; n: number }>();
  const foneOk = new Map<string, boolean>();
  // 63-B: selo "LinkedIn conectado" (só o sim/não; nunca link, nome ou foto do LinkedIn).
  let linkedin = new Set<string>();
  // E174-B: "Vínculo profissional · <domínio>" (só o domínio confirmado).
  let vinculos = new Map<string, string>();
  // E1498/E1499: os números de confiança (contratos concluídos) e as datas que provam os selos, das fontes únicas.
  let numeros: Map<string, NumerosDeConfianca> | null = null;
  let fatosSelos = new Map<string, FatosDosSelos>();
  if (admin && tenantIds.length > 0) {
    [numeros, fatosSelos] = await Promise.all([numerosDeConfianca(admin, tenantIds, "morador").catch(() => null), fatosDosSelos(admin, tenantIds).catch(() => new Map<string, FatosDosSelos>())]);
    linkedin = await linkedinConectados(tenantIds, admin);
    vinculos = await vinculosConfirmados(tenantIds, admin);
    // Selo "Telefone verificado" (0150): só o sim/não, nunca o número.
    const { data: fs, error: eFs } = await admin.rpc("telefones_verificados", { p_ids: tenantIds });
    if (!eFs) for (const f of (fs ?? []) as { id: string; verificado: boolean }[]) foneOk.set(f.id, f.verificado);
    const { data: ps } = await admin.from("pets_inquilino").select("user_id, nome, especie, porte").in("user_id", tenantIds).order("criado_em");
    for (const p of (ps ?? []) as ({ user_id: string } & PetResumo)[]) {
      pets.set(p.user_id, (pets.get(p.user_id) ?? 0) + 1);
      petsResumo.set(p.user_id, [...(petsResumo.get(p.user_id) ?? []), { nome: p.nome, especie: p.especie, porte: p.porte }]);
    }
    // Contrato mais recente de cada candidatura (imóvel + inquilino): encerrado ou cancelado tira a ficha do dono.
    const { data: cs } = await admin
      .from("contratos")
      .select("property_id, tenant_id, status, created_at")
      .in("tenant_id", tenantIds)
      .order("created_at", { ascending: false });
    for (const c of (cs ?? []) as { property_id: string; tenant_id: string; status: string }[]) {
      const k = `${c.property_id}:${c.tenant_id}`;
      if (!contratoDaCandidatura.has(k)) contratoDaCandidatura.set(k, c.status);
    }
    await Promise.all(
      tenantIds.map(async (id) => {
        const [u, rep] = await Promise.all([admin.auth.admin.getUserById(id).catch(() => null), getReputacao(id).catch(() => null)]);
        emailOk.set(id, !!u?.data?.user?.email_confirmed_at);
        // Estados vazios: sem avaliação (ou com a leitura falha → null), nada de "0,0 · 0 avaliações" no cartão.
        if (rep && rep.n > 0) reputacoes.set(id, rep);
      }),
    );
  }
  if (admin && tenantIds.length > 0) {
    const { data: vs } = await admin
      .from("tenant_verifications")
      .select("tenant_id, traffic_light, risk_categories")
      .in("tenant_id", tenantIds)
      .order("created_at", { ascending: false });
    for (const v of (vs ?? []) as VerificacaoRow[]) {
      if (!verificacoes.has(v.tenant_id)) verificacoes.set(v.tenant_id, v);
    }
  }

  // Identidade do candidato pela fonte única (complemento do prompt 23): o mesmo texto que ele vê na Conta.
  // Leitura que falha: o cartão diz "não conferida agora" (nunca "pendente" para quem é verificado) e o selo da triagem
  // fica de fora até a próxima leitura.
  const lidas = admin && tenantIds.length > 0 ? await estadosIdentidade(admin, tenantIds).catch(() => null) : new Map<string, EstadoIdentidade>();
  const identidadeFalhou = lidas === null;
  const identidades = lidas ?? new Map<string, EstadoIdentidade>();
  const identidadeDe = (id: string): EstadoIdentidade | null => (identidadeFalhou ? IDENTIDADE_INDISPONIVEL : (identidades.get(id) ?? null));

  // Prompt 52 (chave TRIAGEM_VINCULO_ATIVA): o selo "Morador verificado" (identidade + vínculo, 12 meses). O dono recebe
  // SÓ o texto do selo com o tipo do vínculo — nunca o arquivo, o caminho ou valores.
  const seloTriagem = new Map<string, string>();
  if (admin && tenantIds.length > 0 && !identidadeFalhou && (await triagemVinculoAtiva())) {
    const { data: vs } = await admin.from("triagem_vinculos").select("user_id, tipo, status, motivo, decidido_em, valido_ate, enviado_em").in("user_id", tenantIds).order("enviado_em", { ascending: false });
    const recente = new Map<string, LinhaVinculo>();
    for (const v of (vs ?? []) as (LinhaVinculo & { user_id: string })[]) if (!recente.has(v.user_id)) recente.set(v.user_id, v);
    const agora = new Date();
    for (const id of tenantIds) {
      const t = textoParaDono(identidades.get(id) ?? null, recente.get(id) ?? null, agora);
      if (t) seloTriagem.set(id, t);
    }
  }

  // Motivo da estadia: a coluna não é liberada ao navegador (SELECT por coluna em leads);
  // lido pelo servidor só dos leads deste dono (ids já filtrados pela RLS acima).
  const motivos = new Map<string, string>();
  const importa = new Map<string, string[]>();
  const inicios = new Map<string, string>();
  const fins = new Map<string, string>();
  const ocupantes = new Map<string, number>();
  if (admin && rows.length > 0) {
    const { data: ms } = await admin.from("leads").select("id, motivo_estadia, inicio_desejado, qtd_ocupantes").in("id", rows.map((r) => r.id));
    for (const m of (ms ?? []) as { id: string; motivo_estadia: string | null; inicio_desejado: string | null; qtd_ocupantes: number | null }[]) {
      if (m.qtd_ocupantes) ocupantes.set(m.id, m.qtd_ocupantes);
      const rotulo = motivoParaDono(m.motivo_estadia);
      if (rotulo) motivos.set(m.id, rotulo);
      // E1454 fatia 3: as categorias do motivo que o morador ESCOLHEU enviar (só existe motivo no lead com a marca dele).
      const cats = oQueImportaParaDono(m.motivo_estadia);
      if (cats.length) importa.set(m.id, cats);
      if (m.inicio_desejado) inicios.set(m.id, m.inicio_desejado);
    }
    // E1053: a saída escolhida (0258), lida à parte — a leitura do motivo acima fica como está.
    const { data: fs } = await admin.from("leads").select("id, fim_desejado").in("id", rows.map((r) => r.id));
    for (const f of (fs ?? []) as { id: string; fim_desejado: string | null }[]) if (f.fim_desejado) fins.set(f.id, f.fim_desejado);
  }
  // E1053: o cartão de decisão mostra Entrada, Saída e Total da estadia — a MESMA leitura do imóvel e a MESMA conta da
  // confirmação da candidatura (dadosDoImovelDaCandidatura + decisaoDaCandidatura). Uma leitura por imóvel; falha → sem total.
  const imoveisDecisao = new Map<string, Awaited<ReturnType<typeof dadosDoImovelDaCandidatura>>>();
  if (admin && rows.length > 0) {
    await Promise.all(
      [...new Set(rows.map((r) => r.property_id))].map(async (pid) =>
        imoveisDecisao.set(pid, await dadosDoImovelDaCandidatura(admin, pid).catch(() => null)),
      ),
    );
  }
  const decisaoDe = (r: LeadRow): Lead["decisao"] => {
    const im = imoveisDecisao.get(r.property_id);
    const entrada = inicios.get(r.id) ?? null;
    const saida = fins.get(r.id) ?? null;
    const p = periodoDaCandidatura(entrada, saida);
    const d = decisaoDaCandidatura({ entrada, saida, totalMensal: im?.totalMensal ?? 0, estadiaDias: im && p ? im.estadia(p.dias) : null });
    // Sem a leitura do imóvel não há total (nunca "R$ 0,00").
    return im ? d : { ...d, total: null };
  };
  // E657: o reenvio da candidatura, lido À PARTE e tolerante (a coluna é da migração 0315: se atrasar, a lista não quebra).
  const reenviadas = new Map<string, string>();
  if (admin && rows.length > 0) {
    const { data: rs, error: erroRs } = await admin.from("leads").select("id, reenviada_em").in("id", rows.map((r) => r.id));
    if (!erroRs) for (const x of (rs ?? []) as { id: string; reenviada_em: string | null }[]) if (x.reenviada_em) reenviadas.set(x.id, x.reenviada_em);
  }
  // Foto só depois do aceite (podeVerAvatar: foto do inquilino só com relação aceita).
  const fotos = new Map<string, string | null>();
  await Promise.all(
    rows
      .filter((r) => r.status === "accepted")
      .map(async (r) => fotos.set(r.id, await signAvatarPath(perfis.get(r.tenant_id)?.avatar_url ?? null, r.tenant_id))),
  );

  // 9950ef15: "Por que estou na cidade" lido só dos inquilinos de candidaturas ACEITAS (antes, nada sai do servidor).
  const porQue = new Map<string, PorQueNaCidade>();
  const aceitos = [...new Set(rows.filter((r) => r.status === "accepted").map((r) => r.tenant_id))];
  if (admin && aceitos.length > 0) {
    const { data: cs } = await admin.from("profiles").select("id, cidade_periodo_inicio, cidade_periodo_fim, cidade_empresa, cidade_frase").in("id", aceitos);
    for (const c of (cs ?? []) as { id: string; cidade_periodo_inicio: string | null; cidade_periodo_fim: string | null; cidade_empresa: string | null; cidade_frase: string | null }[])
      porQue.set(c.id, { inicio: c.cidade_periodo_inicio, fim: c.cidade_periodo_fim, empresa: c.cidade_empresa, frase: c.cidade_frase });
  }

  return rows.map((r) => {
    const v = verificacoes.get(r.tenant_id);
    // E397: imóvel que não aceita animais → a candidatura não leva pet (nem ficha nem "Com 1 pet").
    const comPets = petsVaoNaCandidatura(r.property?.pets_allowed);
    const fichaPet = comPets && donoVeFichaPet({ leadStatus: r.status, contratoStatus: contratoDaCandidatura.get(`${r.property_id}:${r.tenant_id}`) ?? null })
      ? resumoPetsCandidatura(petsResumo.get(r.tenant_id) ?? [])
      : null;
    const t = perfis.get(r.tenant_id);
    const cartao = cartaoCandidato(
      {
        nome: t?.full_name ?? null,
        fotoUrl: fotos.get(r.id) ?? null,
        profissao: null, // a categoria já vai em `category`
        motivo: null, // idem `motivo`
        inicioDesejado: inicios.has(r.id) ? dataBR(inicios.get(r.id)!) : null,
        qtdOcupantes: ocupantes.get(r.id) ?? null,
        // Com a ficha visível, "Com 1 pet · Totó (cão, porte médio)" substitui o "Com 1 pet".
        pets: fichaPet || !comPets ? 0 : (pets.get(r.tenant_id) ?? 0),
        desde: t?.created_at ?? null,
        reputacao: reputacoes.get(r.tenant_id) ?? null,
        emailConfirmado: emailOk.get(r.tenant_id) ?? false,
        telefoneVerificado: foneOk.get(r.tenant_id) ?? false,
        linkedinConectado: linkedin.has(r.tenant_id),
        vinculoDominio: vinculos.get(r.tenant_id) ?? null,
      },
      r.status === "accepted",
    );
    // E1499: sem a data que o prova, o selo sai; os que ficam levam a frase.
    const explicados = selosExplicados(cartao.selos, fatosSelos.get(r.tenant_id) ?? {});
    return {
      id: r.id,
      // E541: a conversa DESTA candidatura (as duas pessoas + o imóvel) — "Responder pela plataforma" abre exatamente ela.
      conversaId: conversationId(r.tenant_id, user.id, r.property_id),
      status: r.status,
      name: cartao.titulo,
      fotoUrl: cartao.fotoUrl,
      // 9950ef15: "Por que estou na cidade" só depois do aceite (antes, o dono vê categoria, selos e avaliações).
      sinais: [
        ...cartao.sinais,
        ...sinaisPorQueParaDono(porQue.get(r.tenant_id), r.status === "accepted"),
      ],
      selos: explicados.map((x) => x.rotulo),
      frasesSelos: Object.fromEntries(explicados.filter((x) => x.frase).map((x) => [x.rotulo, x.frase as string])),
      resumo: linhaResumoCandidatura({ numeros: numeros?.get(r.tenant_id), reputacao: cartao.reputacao }),
      reputacao: cartao.reputacao,
      property: r.property?.title ?? "Imóvel",
      category: categoriaLabelParaDono(t?.professional_category) || "—",
      riskCategories: v?.risk_categories ?? [],
      light: v?.traffic_light ?? "yellow",
      // PROP-3 (E118): verificada/pendente pela MESMA função do Fechamento (identidadeParaOutraParte).
      verified: identidadeParaOutraParte(identidadeDe(r.tenant_id)).verificada,
      identidade: identidadeDe(r.tenant_id),
      moradorVerificado: seloTriagem.get(r.tenant_id) ?? null,
      motivo: motivos.get(r.id),
      oQueImporta: importa.get(r.id),
      decisao: decisaoDe(r),
      fichaPet,
      // E657: quando a candidatura chegou (último envio), com o selo de reenvio — o dono também vê "Enviada em".
      ...envioDaCandidatura(r.created_at, reenviadas.get(r.id) ?? null),
    };
  });
}

const UUID_LEAD = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * E553 (dados): o perfil completo de UM candidato, para a rota /dashboard/leads/<id>. Fonte única: a MESMA leitura e as
 * MESMAS regras de máscara do cartão de Interessados (listLeads → cartaoCandidato: "Candidato(a)" sem nome, foto ou
 * contato antes do aceite). Só o dono do lead o encontra (a RLS de leads filtra por owner_id); id estranho ou de outro
 * dono → null (a página dá 404). Falha de leitura LANÇA (nunca "candidato não existe").
 */
export async function perfilDoCandidato(leadId: string): Promise<Lead | null> {
  if (!UUID_LEAD.test(leadId)) return null;
  const leads = await listLeads({ exigir: true });
  return leads.find((l) => l.id === leadId) ?? null;
}

/**
 * E569: o que falta ao DONO para aceitar candidaturas, mostrado no cartão ANTES de qualquer clique (antes o portão
 * "informe seu CPF" só surgia depois de "Aprovar"). Hoje é o documento (CPF/CNPJ), a mesma trava de aceitarCandidatura.
 * Sem sessão: nada. Falha de leitura: nada (o servidor ainda confere no aceite e diz o motivo).
 */
export async function pendenciaDoDonoParaAceite(): Promise<{ texto: string; href: string; rotulo: string } | null> {
  try {
    const supabase = await createClient();
    const admin = createAdminClient();
    if (!supabase || !admin) return null;
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return null;
    if (await temDocumento(admin, user.id)) return null;
    return { texto: MSG_DOCUMENTO.aceitar, href: LINK_DOCUMENTO, rotulo: "Informar meu documento" };
  } catch {
    return null;
  }
}
