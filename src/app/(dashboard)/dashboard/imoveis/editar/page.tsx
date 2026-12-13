import { redirect } from "next/navigation";
import { anuncioUnicoDoDono } from "@/lib/data/menu-actions";

export const metadata = { title: "Editar anúncio", robots: { index: false } };

/**
 * E1427 produção (Gerente, 12/12): a rota do "Editar anúncio" do menu, a tela 6 do mapa (escolher a casa a editar).
 * A tela é da área do anúncio e ainda não existe em produção (LACUNAS_DO_MAPA, relatada ao Gerente): até lá, esta rota
 * só encaminha, sem desenhar nada — com um anúncio, ao editor dele; com vários (ou sem leitura), a Meus imóveis, que
 * lista as casas com o seu "Editar".
 */
export default async function EditarAnuncioPage() {
  const id = await anuncioUnicoDoDono().catch(() => null);
  redirect(id ? `/dashboard/imoveis/${id}/editar` : "/dashboard/imoveis");
}
