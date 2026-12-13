import Link from "next/link";
import { cn } from "@/lib/utils";

/**
 * E1427 produção — a peça comum das telas do fim do menu (Fale com a Viva, Avalie o aplicativo, Configurações, Sair),
 * como no mockup aprovado (menu-destinos-celular.html): o título e os cartões numa coluna, e o botão principal no fim.
 * O "← Voltar" do mockup é o da casca do painel (E720, VoltarPainel), que já vem por cima de toda tela interna: a peça
 * não desenha outro. O recuo dos lados também é o da casca.
 */
export function TelaDoFim({
  titulo,
  centro = false,
  testId,
  topo,
  children,
}: {
  titulo: string;
  /** Título e texto centrados (Avalie e Sair, no mockup). */
  centro?: boolean;
  testId: string;
  /** O que vem antes do título, centrado (as estrelas do Avalie). */
  topo?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto flex w-full max-w-lg flex-col gap-3 pb-8" data-testid={testId}>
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
export function LinhaDoFim({
  href,
  rotulo,
  apoio,
  valor,
  perigo = false,
  testId,
  imovel,
}: {
  href: string;
  rotulo: string;
  apoio?: string;
  valor?: string;
  perigo?: boolean;
  testId?: string;
  /** A casa da linha (data-imovel), quando a linha é de uma casa: as specs acham-na pelo id. */
  imovel?: string;
}) {
  return (
    <Link href={href} className="flex min-h-12 items-center gap-3 border-b border-divisor py-3 last:border-b-0" data-testid={testId} data-imovel={imovel}>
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
