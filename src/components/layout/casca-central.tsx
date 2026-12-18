import Link from "@/components/ui/link";
import { Logo } from "@/components/ui/logo";
import { DemoBanner } from "@/lib/demo/demo-mode";
import { PularParaConteudo } from "@/components/layout/pular-para-conteudo";
import { AVATAR_CENTRAL, HREF_INICIO_CENTRAL, ROTULO_VOLTAR_CENTRAL, TEXTO_PILULA_CENTRAL } from "@/lib/central/casca-central";

/**
 * Central da equipe — a casca das telas da Central (mockup central-equipe-sequencia-completa, aprovado pelo Daniel em
 * 12/12/2026; Pista 4 no #4610, decisão do Gerente: a Central segue o cabeçalho do mockup, não a casca do admin).
 *  - Cabeçalho branco: o logo (leva ao início da Central), a pílula "Central da equipe" e o avatar EQ. No celular a pílula
 *    encosta ao avatar, à direita; no computador fica junto do logo e o avatar vai para a ponta (como nos dois mockups).
 *  - Na tela, o "← Voltar", antes do conteúdo.
 *  - Sem a barra lateral verde, sem o hambúrguer, sem o "Equipe ▾" e sem o "‹ Voltar ao site".
 * A guarda de admin (e das duas etapas) continua a do layout de /admin: a troca acontece dentro dele.
 */
export function CascaCentral({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen w-full flex-col bg-surface-2" data-testid="casca-central">
      <PularParaConteudo />
      <header className="sticky top-0 z-30 border-b border-[#e7e9e2] bg-white print:hidden" data-testid="central-cabecalho">
        <div className="mx-auto flex h-14 max-w-6xl items-center gap-2 px-4 sm:h-16 sm:gap-3 sm:px-6">
          <Logo href={HREF_INICIO_CENTRAL} rotulo="Viva Nomads — início da Central" prefetch={false} className="min-h-11 min-w-0 shrink" />
          <span data-testid="central-pilula" className="ml-auto shrink-0 rounded-full bg-[#fdf3d8] px-2 py-1 text-[11px] font-semibold text-[#7a5b12] sm:ml-0">
            {TEXTO_PILULA_CENTRAL}
          </span>
          <span
            data-testid="central-avatar"
            role="img"
            aria-label="Equipe da Viva"
            className="grid h-[34px] w-[34px] shrink-0 place-items-center rounded-full bg-[#0b5136] text-[13px] font-semibold text-white sm:ml-auto sm:h-9 sm:w-9"
          >
            {AVATAR_CENTRAL}
          </span>
        </div>
      </header>
      <DemoBanner />
      <main id="conteudo" tabIndex={-1} data-painel-main className="mx-auto w-full max-w-6xl min-w-0 flex-1 px-4 pb-[calc(var(--folga-flutuante-celular)+env(safe-area-inset-bottom))] pt-4 outline-none sm:px-6 sm:pb-(--folga-flutuante) sm:pt-6">
        <Link href={HREF_INICIO_CENTRAL} prefetch={false} data-testid="central-voltar" className="mb-2 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-[#0e7c86] hover:underline">
          <span aria-hidden="true">←</span> {ROTULO_VOLTAR_CENTRAL}
        </Link>
        {children}
      </main>
    </div>
  );
}
