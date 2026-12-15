"use server";

/*
  E1487, emenda variante A — o trio, ponto 1: os fatos da reputação da conta, para o espelho "Como os outros veem você"
  mostrar os do papel ATIVO. Só lê as fontes únicas que já existem; nenhuma conta paralela:
  - estadias concluídas do proprietário: a função perfil_publico_proprietario (getPerfilProprietario), a mesma da página
    pública e do cartão do anúncio; imóveis ativos: a contagem da lista pública dele (o mesmo leitor);
  - estadias concluídas do morador: os contratos dele nos estados STATUS_DA_ESTADIA_CONCLUIDA (os mesmos da função acima);
  - os dias de cada estadia: datasDaEstadia (a fonte única das datas, contrato-blocos.ts) e diasInclusivos;
  - avaliações recebidas: getReputacao com o papel (só as publicadas, a mesma média);
  - telefone: a função telefones_verificados, e o fornecedor de SMS (smsDisponivel);
  - LinkedIn: linkedinConectados e a chave (configLinkedin);
  - documento do imóvel: qualification_checklists, o estado vigente por imóvel (statusPorImovel, documento/vigente.ts).
  Cada leitura que falha vira "sem prova": o número ou o selo não aparece (nunca um zero ou um selo sem fonte).
*/
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPerfilProprietario } from "@/lib/data/perfil-proprietario";
import { getReputacao } from "@/lib/data/avaliacoes-actions";
import { configLinkedin, linkedinConectados } from "@/lib/linkedin/servidor";
import { smsDisponivel } from "@/lib/telefone/disponibilidade";
import { statusPorImovel } from "@/lib/documento/vigente";
import { datasDaEstadia, diasInclusivos } from "@/lib/contrato-blocos";
import { STATUS_DA_ESTADIA_CONCLUIDA, type FatosDaReputacao, type FatosDoPapel } from "@/lib/perfil/reputacao-do-modo";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
type LinhaContrato = { id: string; contrato_blocos: { inicio: string | null; fim: string | null; status: string | null }[] | null };

/** As estadias concluídas de um papel e a soma dos dias delas. null = a leitura falhou. */
async function estadiasDoPapel(admin: Admin, uid: string, papel: "morador" | "proprietario"): Promise<{ estadias: number; dias: number } | null> {
  const colunas = papel === "morador" ? "id, contrato_blocos(inicio, fim, status)" : "id, contrato_blocos(inicio, fim, status), properties!inner(owner_id)";
  let q = admin.from("contratos").select(colunas).in("status", [...STATUS_DA_ESTADIA_CONCLUIDA]);
  q = papel === "morador" ? q.eq("tenant_id", uid) : q.eq("properties.owner_id", uid);
  const { data, error } = await q;
  if (error) return null;
  const linhas = (data ?? []) as unknown as LinhaContrato[];
  let dias = 0;
  for (const c of linhas) {
    const d = datasDaEstadia(c.contrato_blocos);
    if (d) dias += diasInclusivos(d.entrada, d.fim);
  }
  return { estadias: linhas.length, dias };
}

async function documentoDoImovelConferido(admin: Admin, uid: string): Promise<boolean> {
  const { data, error } = await admin
    .from("qualification_checklists")
    .select("property_id, document_status, created_at")
    .eq("owner_id", uid)
    .order("created_at", { ascending: false });
  if (error) return false;
  const porImovel = statusPorImovel((data ?? []) as { property_id: string | null; document_status: string | null }[]);
  return [...porImovel.values()].some((s) => s === "approved");
}

/** Os fatos da reputação da pessoa com sessão. null = sem sessão ou sem a chave de serviço. */
export async function minhaReputacaoPorModo(): Promise<FatosDaReputacao | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const admin = createAdminClient();
  if (!user || !admin) return null;
  const uid = user.id;
  const [perfil, dono, fones, linkedin, sms, docImovel, estadiasMorador, avalMorador] = await Promise.all([
    supabase.from("profiles").select("created_at").eq("id", uid).maybeSingle(),
    getPerfilProprietario(uid),
    admin.rpc("telefones_verificados", { p_ids: [uid] }),
    linkedinConectados([uid], admin).catch(() => new Set<string>()),
    smsDisponivel().catch(() => ({ disponivel: false, simulado: false })),
    documentoDoImovelConferido(admin, uid).catch(() => false),
    estadiasDoPapel(admin, uid, "morador").catch(() => null),
    getReputacao(uid, "morador").catch(() => null),
  ]);
  const morador: FatosDoPapel = { estadias: estadiasMorador?.estadias ?? null, dias: estadiasMorador?.dias ?? null, avaliacoes: avalMorador };
  let proprietario: FatosDoPapel | null = null;
  if (dono) {
    // As estadias do dono: o número da função pública (a fonte da página dele); os dias, do período dos mesmos contratos.
    const [diasDono, avalDono] = await Promise.all([estadiasDoPapel(admin, uid, "proprietario").catch(() => null), getReputacao(uid, "proprietario").catch(() => null)]);
    proprietario = {
      estadias: dono.estadiasConcluidas,
      // Os dias só valem se contarem as MESMAS estadias (senão "{d} dias em {e} estadias" mentiria): sem acordo, sem meses.
      dias: diasDono && diasDono.estadias === dono.estadiasConcluidas ? diasDono.dias : null,
      avaliacoes: avalDono,
      imoveisAtivos: dono.imoveisAtivos,
    };
  }
  return {
    desde: (perfil.data as { created_at?: string | null } | null)?.created_at ?? null,
    telefoneVerificado: !fones.error && ((fones.data ?? []) as { verificado: boolean }[]).some((f) => f.verificado),
    smsDisponivel: sms.disponivel,
    linkedinConectado: linkedin.has(uid),
    linkedinLigado: configLinkedin() !== null,
    documentoDoImovelConferido: docImovel,
    // Não há revisão da Viva dos documentos do morador (vão para o proprietário): sem fonte, sem selo.
    documentosAprovados: false,
    morador,
    proprietario,
  };
}
