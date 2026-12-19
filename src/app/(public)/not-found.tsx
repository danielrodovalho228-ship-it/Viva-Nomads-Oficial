import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { BuscaNaoEncontrada } from "@/components/layout/busca-nao-encontrada";
import { SCRIPT_GUARDA_BUSCA_404 } from "@/lib/navegacao/busca-404";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { DestaquesDa404 } from "@/components/nao-encontrada/destaques-da-404";

// robots: null — fica só o noindex do Next, sem o "index, follow" da raiz (como na 404 do site).
export const metadata: Metadata = {
  title: "Página não encontrada",
  robots: null,
};

/**
 * Item 55: a 404 das páginas públicas (anúncio novo, perfil do proprietário, guias, cidades, ajuda, parceiros,
 * simulações…). Renderiza DENTRO do layout de (public), que já põe a faixa, o cabeçalho, o elemento main, o rodapé e a barra
 * de abas. Sem este arquivo, o notFound() dessas páginas caía no not-found da raiz — que traz a casca própria — e o
 * cabeçalho e o rodapé apareciam duas vezes. O conteúdo é o mesmo da 404 do site. E961: sem `async` nem leitura de
 * dados (o Next manda este arquivo no HTML de toda página do grupo).
 */
export default function PublicoNaoEncontrado() {
  return (
    <div className="container-page flex flex-col items-center py-12 text-center" data-testid="publico-nao-encontrado">
      <IlustracaoViva nome="caminho" className="h-36 w-48" />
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
