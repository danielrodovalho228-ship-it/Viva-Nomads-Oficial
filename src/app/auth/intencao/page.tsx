import { redirect } from "next/navigation";
import { EscolhaIntencaoEntrada } from "@/components/auth/escolha-intencao";
import { getMinhaIntencao } from "@/lib/data/intencao-actions";
import { createClient } from "@/lib/supabase/server";
import { safeInternalPath } from "@/lib/safe-redirect";
import { listarCidades } from "@/lib/cidades-liberadas/servidor";
import { hrefBuscaAtendida, saltaPrimeiroAcesso, saudacaoPrimeiroAcesso } from "@/lib/auth/primeiro-acesso";

export const metadata = { title: "O que você quer fazer", robots: { index: false, follow: false } };

/**
 * Prompt 49 — intenção como camada, logo depois do 1º código de uma conta nova. Quem já respondeu (ou "Agora não")
 * segue direto para o destino; sem sessão, volta para a entrada.
 * E1486, peça 1: quem entrou a meio de uma ação (o destino não é o padrão) não vê a tela e volta direto à ação.
 */
export default async function IntencaoPage({ searchParams }: { searchParams: Promise<{ redirect?: string }> }) {
  const { redirect: alvo } = await searchParams;
  const destino = safeInternalPath(alvo, "/dashboard");
  const supabase = await createClient();
  const usuario = supabase ? (await supabase.auth.getUser()).data.user : null;
  if (supabase && !usuario) redirect(`/auth?redirect=${encodeURIComponent(destino)}`);
  if (saltaPrimeiroAcesso(destino)) redirect(destino);
  // Achado 58: sem conseguir ler a intenção, segue para o destino (não pergunta de novo nem grava por cima).
  const intencao = await getMinhaIntencao().catch(() => "indisponivel" as const);
  if (intencao !== null) redirect(destino);
  const hrefBusca = supabase ? hrefBuscaAtendida(await listarCidades(supabase).catch(() => null)) : "/buscar";
  const saudacao = saudacaoPrimeiroAcesso(usuario?.user_metadata?.full_name as string | undefined);
  return <EscolhaIntencaoEntrada saudacao={saudacao} hrefBusca={hrefBusca} />;
}
