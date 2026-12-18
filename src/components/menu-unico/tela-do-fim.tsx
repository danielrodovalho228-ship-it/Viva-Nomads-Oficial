import Link from "@/components/ui/link";
import { cn } from "@/lib/utils";

/**
 * A letra das telas do fim, a do CSS do mockup aprovado (menu-destinos-celular.html): h2.t 21px · .row b 13.8px ·
 * .row span 12.3px · .row .r 12.8px (700 no mockup; a casa só tem 400 e 600, regras-estilo) · .card h3 14.5px · .card p 12.8px · p.intro 13px. Curas de conformidade da
 * matriz da Pista 4 (#4636: d15 "16 px contra cerca de 13,5", d18 "o título tem 20 px", d6 "16 px contra 13"). Um sítio
 * só: as telas usam estas classes e não escrevem tamanho à mão (e1427-letra-telas-do-fim.test.ts).
 */
export const LETRA_DO_FIM = {
  titulo: "text-[21px]",
  rotulo: "text-[13.8px]",
  apoio: "text-[12.3px]",
  valor: "text-[12.8px] font-semibold",
  cartao: "text-[14.5px]",
  texto: "text-[12.8px]",
  intro: "text-[13px]",
} as const;

/**
 * MU-9 (decisão do Gerente, 14/12: "o mockup vence"): as tintas do mockup. A de base (#17323F) no título, no nome da linha,
 * no título do cartão e no valor; a de apoio (#5D7280) no apoio da linha, no texto do cartão e na introdução.
 */
export const COR_DO_FIM = {
  tinta: "text-ink-fim",
  apoio: "text-muted-fim",
} as const;

/**
 * E1427 produção — a peça comum das telas do fim do menu (Fale com a Viva, Avalie o aplicativo, Configurações, Sair),
 * como no mockup aprovado (menu-destinos-celular.html): o título e os cartões numa coluna, e o botão principal no fim.
 * O "← Voltar" do mockup é o da casca do painel (E720, VoltarPainel), que já vem por cima de toda tela interna: a peça
 * não desenha outro. O recuo dos lados também é o da casca.
 */
export function TelaDoFim({
  titulo,
  subtitulo,
  centro = false,
  testId,
  topo,
  children,
}: {
  titulo: string;
  /** §34: a frase de topo, logo abaixo do título (Selos do perfil). */
  subtitulo?: string;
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
        <h1 className={cn("font-title font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.titulo)}>{titulo}</h1>
        {subtitulo && <p className={cn("mt-1", COR_DO_FIM.apoio, LETRA_DO_FIM.texto)} data-testid="tela-do-fim-subtitulo">{subtitulo}</p>}
      </div>
      {children}
    </div>
  );
}

/** Um cartão do mockup (fundo branco, borda, cantos de 12 px). */
export function CartaoDoFim({ titulo, children, className, testId }: { titulo?: string; children: React.ReactNode; className?: string; testId?: string }) {
  return (
    <section className={cn("rounded-xl border border-line bg-white px-4 py-3", className)} data-testid={testId}>
      {titulo && <h2 className={cn("mb-1 font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.cartao)}>{titulo}</h2>}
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
        <span className={cn("block font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.rotulo)}>{rotulo}</span>
        {apoio && <span className={cn("block", COR_DO_FIM.apoio, LETRA_DO_FIM.apoio)}>{apoio}</span>}
      </span>
      <span className={cn("shrink-0", LETRA_DO_FIM.valor, perigo ? "text-red-700" : COR_DO_FIM.tinta)}>
        {valor ? `${valor} ›` : "›"}
      </span>
    </Link>
  );
}
