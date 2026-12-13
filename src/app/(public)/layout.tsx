import { Footer } from "@/components/layout/footer";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { CabecalhoPublico } from "@/components/menu-unico/cabecalho-publico";
import { AvisoTestes } from "@/components/layout/aviso-testes";
import { PRE_LANCAMENTO } from "@/lib/flags";
import { RastroPublico } from "@/components/layout/rastro-publico";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <RastroPublico />
      {/* Pular para o conteúdo: oculto até receber foco pelo teclado (a11y). */}
      <a href="#conteudo" className="skip-link">
        Pular para o conteúdo principal
      </a>
      {/* E1427: com sessão (a busca incluída), a faixa do menu único, no site e no app. Sem sessão: o menu de cima do site
          e, no app, o cabeçalho curto. O aviso de pré-lançamento vale nos dois casos. */}
      <CabecalhoPublico antesDoSite={PRE_LANCAMENTO ? <AvisoTestes /> : null} />
      {/* Espaço inferior no mobile para a barra de abas não cobrir o conteúdo. */}
      <main id="conteudo" className="vn-main flex-1 pb-16 md:pb-0">
        {children}
      </main>
      <div className="web-only contents">
        <Footer />
      </div>
      {/* Barra inferior (mundo inquilino) no app/mobile; esconde-se no desktop. */}
      <MobileTabBar world="tenant" />
    </>
  );
}
