import type { Metadata } from "next";
import { ConteudoDa404 } from "@/components/nao-encontrada/conteudo-da-404";
import { METADATA_DA_404 } from "@/components/nao-encontrada/metadata-da-404";

// Item 55: o mesmo metadata da 404 do site (sem o "index, follow" da raiz), da mesma fonte que a 404 da raiz.
export const metadata: Metadata = METADATA_DA_404;

/**
 * Item 55: a 404 das páginas públicas (anúncio novo, perfil do proprietário, guias, cidades, ajuda, parceiros,
 * simulações…). Renderiza DENTRO do layout de (public), que já põe a faixa, o cabeçalho, o elemento main, o rodapé e a
 * barra de abas. Sem este arquivo, o notFound() dessas páginas caía no not-found da raiz — que traz a casca própria — e
 * o cabeçalho e o rodapé apareciam duas vezes. O miolo é o MESMO componente da 404 da raiz (Pista 3: uma fonte só).
 */
export default function PublicoNaoEncontrado() {
  return (
    <div className="container-page flex flex-col items-center py-12 text-center" data-testid="publico-nao-encontrado">
      <ConteudoDa404 />
    </div>
  );
}
