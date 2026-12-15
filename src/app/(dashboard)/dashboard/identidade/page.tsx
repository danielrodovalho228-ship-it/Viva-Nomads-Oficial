import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { ConfirmarIdentidade } from "@/components/identidade-caf/confirmar-identidade";
import { identidadeCafAtiva } from "@/lib/flags";
import { quandoConfirmada, voltarSeguro } from "@/lib/identidade/confirmar";
import { estadoIdentidade } from "@/lib/identidade/estado-servidor";
import { integracoesSimuladas } from "@/lib/integracoes";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Confirmar a identidade",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

/** O que a tela recebe ao abrir: o nome, o estado da fonte única e, se já confirmada, quando. */
async function abrirIdentidade(admin: NonNullable<ReturnType<typeof createAdminClient>>, userId: string) {
  const agora = new Date();
  const [estado, { data: perfil }] = await Promise.all([estadoIdentidade(admin, userId, agora), admin.from("profiles").select("full_name").eq("id", userId).maybeSingle()]);
  return { nome: String(perfil?.full_name ?? "").trim() || "A sua conta", estado: estado.estado, quando: quandoConfirmada(estado.validoAte, agora) };
}

/**
 * E1458 · B — confirmar a identidade (mockup 56539943): porquê, a foto do documento, a selfie e o selo. Com a chave
 * desligada (o padrão: a captura hospedada da CAF ainda não está ligada), a página não existe e a verificação de hoje
 * (/dashboard/verificacao) continua a ser a única. A Viva guarda só o resultado; nunca os documentos.
 */
export default async function ConfirmarIdentidadePage({ searchParams }: { searchParams: Promise<{ voltar?: string }> }) {
  if (!identidadeCafAtiva()) notFound();
  const voltarHref = voltarSeguro((await searchParams).voltar);
  const supabase = await createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) notFound();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/auth?redirect=${encodeURIComponent("/dashboard/identidade")}`);
  const aberto = await abrirIdentidade(admin, user.id);
  return (
    <ConfirmarIdentidade
      nome={aberto.nome}
      voltarHref={voltarHref}
      estadoInicial={aberto.estado}
      quandoInicial={aberto.quando}
      capturaSimulada={integracoesSimuladas()}
    />
  );
}
