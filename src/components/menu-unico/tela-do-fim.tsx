"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { veioDeDentroDoSite } from "@/lib/navegacao/voltar";

/**
 * E1427 produção — a peça comum das telas do fim do menu (Fale com a Viva, Avalie o aplicativo, Configurações, Sair),
 * como no mockup aprovado (menu-destinos-celular.html): "← Voltar" em cima, o título e os cartões numa coluna, e o botão
 * principal no fim. O Voltar volta para onde a pessoa estava (o menu abre de qualquer tela); aberta direto, vai ao Início.
 */
export function TelaDoFim({
  titulo,
  centro = false,
  testId,
  padrao = "/dashboard",
  topo,
  children,
}: {
  titulo: string;
  /** Título e texto centrados (Avalie e Sair, no mockup). */
  centro?: boolean;
  testId: string;
  padrao?: string;
  /** O que vem antes do título, centrado (as estrelas do Avalie). */
  topo?: React.ReactNode;
  children: React.ReactNode;
}) {
  const router = useRouter();
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3 px-4 pb-8 pt-2" data-testid={testId}>
      <Link
        href={padrao}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
          if (veioDeDentroDoSite(document.referrer, window.location.origin, window.history.length)) {
            e.preventDefault();
            router.back();
          }
        }}
        className="inline-flex min-h-11 items-center self-start text-sm font-semibold text-forest"
        data-testid="tela-fim-voltar"
      >
        ← Voltar
      </Link>
      <div className={cn(centro && "px-2 pt-6 text-center")}>
        {topo}
        <h1 className="font-title text-xl font-semibold text-ink">{titulo}</h1>
      </div>
      {children}
    </div>
  );
}

/** Um cartão do mockup (fundo branco, borda, cantos de 12 px). */
export function CartaoDoFim({ titulo, children, className, testId }: { titulo?: string; children: React.ReactNode; className?: string; testId?: string }) {
  return (
    <section className={cn("rounded-xl border border-line bg-white px-4 py-3", className)} data-testid={testId}>
      {titulo && <h2 className="mb-1 text-base font-semibold text-ink">{titulo}</h2>}
      {children}
    </section>
  );
}

/** Uma linha de cartão que leva a uma página (nome, apoio e o valor ou a seta à direita). */
export function LinhaDoFim({ href, rotulo, apoio, valor, perigo = false, testId }: { href: string; rotulo: string; apoio?: string; valor?: string; perigo?: boolean; testId?: string }) {
  return (
    <Link href={href} className="flex min-h-12 items-center gap-3 border-b border-divisor py-3 last:border-b-0" data-testid={testId}>
      <span className="min-w-0 flex-1">
        <span className="block text-base font-semibold text-ink">{rotulo}</span>
        {apoio && <span className="block text-sm text-muted">{apoio}</span>}
      </span>
      <span className={cn("shrink-0 text-sm font-semibold", perigo ? "text-red-700" : "text-ink")}>
        {valor ? `${valor} ›` : "›"}
      </span>
    </Link>
  );
}
