import { redirect } from "next/navigation";
import { ANUNCIAR_DO_SELETOR } from "@/lib/menu-unico/menu-unico";

export const dynamic = "force-dynamic";

/**
 * SM-4 (coordenador 15/12): uma entrada só para anunciar. /dashboard/anunciar leva ao cadastro, o mesmo destino do
 * convite "Anunciar meu imóvel" do seletor. Redirecionamento TEMPORÁRIO (redirect, 307), nunca permanentRedirect: a
 * entrada da tela 14 fica estacionada (components/anuncio/entrada-anunciar-estacionada.tsx) e pode voltar.
 */
export default function AnunciarPage() {
  redirect(ANUNCIAR_DO_SELETOR.href);
}
