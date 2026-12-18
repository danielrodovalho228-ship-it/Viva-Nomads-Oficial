import Link from "@/components/ui/link";
import { Check, CircleAlert, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { passoDoTopo, tituloPassoTopo, type PassoTopo } from "@/lib/cadastro-v2/moldura";

/**
 * Cadastro v2 (E1328) — a barra do topo da moldura, igual no protótipo e no assistente real: "3 de 10 · Endereço" e os 10
 * passos, clicáveis (leva a qualquer passo a qualquer hora, E602), com as etapas que têm pendências para publicar
 * marcadas a âmbar (W-2) e o ✓ nas já feitas. No protótipo cada passo é um link (`href`); no assistente real, um botão
 * (`onIr`) — o desenho é o mesmo.
 */
export function TopoPassos(p: {
  n: number;
  passos: readonly PassoTopo[];
  href?: (n: number) => string;
  onIr?: (n: number) => void;
  /** E1436 (fatia 1): o texto da barra ("Etapa 3 de 10 · Fotos"); sem ele, o do Cadastro v2 ("3 de 10 · Fotos"). */
  texto?: string;
  /** E1436 (fatia 1): no computador, a pílula diz o nome curto ("3 · Fotos"; feita: "✓ Tipo"); no telemóvel, o número. */
  pilula?: (n: number, feita: boolean) => string;
  /**
   * E1436 (divergência 5 do #4699): no celular, o chip por baixo do texto ("Tipo · faltam 9 etapas"), com o visto só na
   * etapa completa e o relógio enquanto as fotos estão em análise (chip-etapa.ts). No computador, as pílulas já o dizem.
   */
  chip?: { icone: "visto" | "relogio" | null; texto: string } | null;
}) {
  const atual = p.passos[p.n - 1];
  return (
    <nav aria-label="Passos do cadastro" className="border-b border-line bg-white print:hidden" data-testid="v2-topo">
      {/* E1436 (fatia 1): no assistente real, o texto "Etapa N de 10 · Nome" na sua linha e as pílulas na de baixo — a
          barra tem a mesma altura em todas as etapas (antes, a quebra dependia dos rótulos das pílulas e o título saltava). */}
      <div className={cn("mx-auto flex max-w-6xl gap-3 px-4 py-3 sm:px-8", p.texto ? "flex-col items-start gap-2" : "flex-wrap items-center")}>
        <p className="text-sm font-semibold text-ink" data-testid="v2-topo-texto">
          {p.texto ?? passoDoTopo(p.n, p.passos.length, atual.nome)}
        </p>
        {p.chip ? (
          <p className="-mt-1 flex items-center gap-1 text-xs text-muted sm:hidden" data-testid="v2-topo-chip" data-icone={p.chip.icone ?? "nenhum"}>
            {p.chip.icone === "visto" ? <Check className="h-3.5 w-3.5 text-forest" aria-hidden /> : null}
            {p.chip.icone === "relogio" ? <Clock className="h-3.5 w-3.5" aria-hidden /> : null}
            {p.chip.icone === "visto" ? <span className="sr-only">Etapa completa. </span> : null}
            {p.chip.icone === "relogio" ? <span className="sr-only">Em análise. </span> : null}
            <span>{p.chip.texto}</span>
          </p>
        ) : null}
        <ol className="flex flex-wrap gap-1">
          {p.passos.map((e) => {
            const falta = e.estado === "falta";
            const ehAtual = e.n === p.n;
            const classe = cn(
              "inline-flex min-h-8 min-w-8 items-center justify-center gap-1 rounded-full border px-2 text-xs font-semibold",
              ehAtual && "border-forest bg-forest text-white",
              !ehAtual && falta && "border-amber-300 bg-amber-50 text-amber-900",
              !ehAtual && !falta && "border-line bg-white text-muted",
            );
            const feita = !ehAtual && e.estado === "feito";
            const miolo = (
              <>
                {!ehAtual && falta ? <CircleAlert className="h-3 w-3" aria-hidden /> : null}
                {feita ? <Check className="h-3 w-3" aria-hidden /> : null}
                {p.pilula ? (
                  <>
                    <span className="sm:sr-only">{e.n}</span>
                    <span className="hidden sm:inline" aria-hidden data-testid={`v2-topo-pilula-${e.n}`}>
                      {p.pilula(e.n, feita)}
                    </span>
                  </>
                ) : (
                  e.n
                )}
                <span className="sr-only">
                  . {e.nome}
                  {falta ? " — falta algo para publicar" : ""}
                </span>
              </>
            );
            const comum = {
              "aria-current": ehAtual ? ("step" as const) : undefined,
              title: tituloPassoTopo(e),
              "data-testid": `v2-topo-passo-${e.n}`,
              "data-estado": e.estado,
              className: classe,
            };
            return (
              <li key={e.n}>
                {p.href ? (
                  <Link href={p.href(e.n)} {...comum} data-falta={falta ? "1" : undefined}>
                    {miolo}
                  </Link>
                ) : (
                  <button type="button" onClick={() => p.onIr?.(e.n)} {...comum} data-falta={falta ? "1" : undefined}>
                    {miolo}
                  </button>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </nav>
  );
}
