import type { Metadata } from "next";
import { ConteudoDa404 } from "@/components/nao-encontrada/conteudo-da-404";
import { METADATA_DA_404 } from "@/components/nao-encontrada/metadata-da-404";
import { Footer } from "@/components/layout/footer";
import { Navbar } from "@/components/layout/navbar";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { AvisoTestes } from "@/components/layout/aviso-testes";
import { PRE_LANCAMENTO } from "@/lib/flags";
import { PularParaConteudo } from "@/components/layout/pular-para-conteudo";

// 404: só o noindex do Next (sem canonical nem o robots da raiz). Item 55: o metadata e o miolo vêm de uma fonte só,
// partilhada com a 404 do (public).
export const metadata: Metadata = METADATA_DA_404;

// E961: sem `async` nem leitura de dados. O Next monta este arquivo em TODO pedido (é o conteúdo reserva do limite de
// "não encontrado" do layout) e o manda no HTML de cada página; o que ele ler ou desenhar aqui, toda página paga.
export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col bg-surface-2">
      {/* E976, parte 2: a 404 tinha o destino (#conteudo) mas não o link de salto. */}
      <PularParaConteudo />
      {/* E916 (re-prova): o cabeçalho padrão do site (Imóveis · Anunciar · Empresas · Parceiros · Entrar), igual às
          outras páginas públicas — antes só o logo. Com o rodapé e a busca abaixo, a 404 tem a casca completa. */}
      {PRE_LANCAMENTO && <AvisoTestes />}
      <Navbar />

      <main id="conteudo" tabIndex={-1} className="container-page flex flex-1 flex-col items-center justify-center py-12 text-center outline-none">
        <ConteudoDa404 />
      </main>
      {/* E916: o rodapé padrão do site, como nas outras páginas públicas. */}
      <Footer />
      {/* Celular: a mesma barra de abas das páginas públicas (o menu de cima fica no botão do Navbar). */}
      <MobileTabBar world="tenant" />
    </div>
  );
}
