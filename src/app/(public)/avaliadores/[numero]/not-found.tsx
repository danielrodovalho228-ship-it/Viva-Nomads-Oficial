import type { Metadata } from "next";
import Link from "next/link";
import { BuscaNaoEncontrada } from "@/components/layout/busca-nao-encontrada";
import { SCRIPT_GUARDA_BUSCA_404 } from "@/lib/navegacao/busca-404";
import { NotFoundIllustration } from "@/components/illustrations";
import { DestaquesDa404 } from "@/components/nao-encontrada/destaques-da-404";

// robots: null — fica só o noindex do Next, sem o "index, follow" da raiz (como na 404 do site).
export const metadata: Metadata = {
  title: "Página não encontrada",
  robots: null,
};

/**
 * E1227: 404 do perfil de avaliador (número inexistente, como UDI-005). Renderiza DENTRO do layout de (public), que já
 * põe a faixa, o cabeçalho, o rodapé e a barra de abas. Sem este arquivo, o Next usava o not-found da raiz — que traz a
 * casca própria — e a casca aparecia duas vezes. O conteúdo é o mesmo da 404 do site.
 */
import RaizNaoEncontrada from "../../../not-found";
/* conteúdo: export default function AvaliadorNaoEncontrado() {
  return (
    <div className="container-page flex flex-col items-center py-12 text-center" data-testid="avaliador-nao-encontrado">
      <NotFoundIllustration />
      <p className="mt-8 font-title text-2xl font-semibold text-ink">404</p>
      <h1 className="mt-2 font-title text-2xl font-semibold text-ink">Página não encontrada</h1>
      <p className="mt-2 max-w-md text-muted">
        Não encontramos esta página. Já que você está aqui, veja estes imóveis disponíveis.
      </p>
      <BuscaNaoEncontrada />
      <script dangerouslySetInnerHTML={{ __html: SCRIPT_GUARDA_BUSCA_404 }} />

      <DestaquesDa404 />

      <Link href="/para-proprietarios" className="alvo-toque mt-12 text-sm text-muted hover:text-blue-500" data-testid="nao-encontrada-anunciar">
        É proprietário? Anuncie seu imóvel →
      </Link>
      <Link href="/ajuda" className="alvo-toque mt-8 text-sm text-muted hover:text-blue-500" data-testid="nao-encontrada-ajuda">
        Precisa de ajuda? Central de Ajuda →
      </Link>
    </div>
  );
}
 */
export default function AvaliadorNaoEncontrado() {
  return <RaizNaoEncontrada />;
}
