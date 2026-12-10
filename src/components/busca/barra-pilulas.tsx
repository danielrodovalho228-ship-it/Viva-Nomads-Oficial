"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, Map as IconeMapa, SlidersHorizontal } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import { CampoData } from "@/components/ui/campo-data";
import { OPCOES_ESTADIA, type FiltrosPainel } from "@/lib/busca/painel-filtros";
import { valorDaPilula } from "@/lib/busca/pilulas";
import { algumaEmCinza, facetaUnica } from "@/lib/busca/facetas";
import { ExplicacaoCinza } from "./explicacao-cinza";
import { SalvarBusca } from "./salvar-busca";
import { ROTULO_DATAS_FLEXIVEIS } from "@/lib/busca/datas-flexiveis";
import { cn } from "@/lib/utils";

/** E1390: o que a pílula "Quartos e banheiros" mostra quando há escolha ("2+ quartos · 1+ banh."); null = o rótulo. */
export function valorQuartos(f: FiltrosPainel): string | null {
  const mais = f.numeroExato ? "" : "+";
  const q = f.studioOnly ? "Studio" : f.minBedrooms ? `${f.minBedrooms}${mais} ${f.minBedrooms === 1 ? "quarto" : "quartos"}` : null;
  const b = f.minBathrooms ? `${f.minBathrooms}${mais} banh.` : null;
  return [q, b].filter(Boolean).join(" · ") || null;
}

/**
 * E1390 (busca à FF; decisão do Daniel, 10/12): a barra de busca da /buscar e a linha de controles.
 *   - Barra: cartão branco (a sombra da casa), de fora a fora no celular — seta de voltar; a cidade em negrito; a linha
 *     de resumo "Adicionar datas • Até R$ X" (as datas moram aqui: tocar abre o painel com o local, a entrada, a duração
 *     e os moradores); o ícone de filtros à direita, que abre a folha "Filtros" (Preço, Tipo, Nível e Ordenar moram lá).
 *   - Linha de controles, também de fora a fora: "Quartos e banheiros ▾" (abre a folha dedicada), "Pets" com interruptor
 *     (o mesmo ?pet=1 da folha) e o botão redondo da busca guardada. No computador, a pílula Mapa (E1373) fica ao lado.
 * O painel da barra abre NO FLUXO, logo abaixo (E526): empurra a contagem e os cartões em vez de cobri-los.
 */
export function BarraPilulas(p: {
  filtros: FiltrosPainel;
  contar: (f: FiltrosPainel) => number;
  aplicar: (f: FiltrosPainel) => void;
  /** Conteúdo do Local (cidade/bairro, "Perto de", meio e tempo) — vem da busca. */
  painelLocal: React.ReactNode;
  local: string;
  perto: string | null;
  /** E921: tempo máximo até o destino (0 = só ordena). */
  ateMin?: number;
  /** Moradores (adultos + crianças): o seletor vive no painel das datas. */
  painelMoradores: React.ReactNode;
  nMaisFiltros: number;
  onMaisFiltros: () => void;
  /** E1390: abre a folha "Quartos e banheiros". */
  onQuartos: () => void;
  /** E1390: a busca guardada (botão redondo) — muda quando os filtros mudam. */
  versaoBusca: string;
  mostrarSalvar: boolean;
  mapa: boolean;
  onMapa: () => void;
}) {
  const [aberto, setAberto] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const botaoAbrir = useRef<HTMLButtonElement>(null);
  // O "Fechar" mora no fim do painel alto: ao fechar, o foco volta à barra e ela volta à vista — sem isto, a página
  // ficava no meio da lista (achado do E1390, 10/12).
  const fecharPainel = () => {
    setAberto(false);
    requestAnimationFrame(() => {
      const b = botaoAbrir.current;
      if (!b) return;
      b.focus({ preventScroll: true });
      // A barra volta para logo abaixo do cabeçalho preso (o <header> do site, ou o scroll-padding-top do app). Sem
      // animação: o painel some de uma vez, e a rolagem suave a meio deixava a barra tapada pelo cabeçalho.
      const caixaTopo = caixa.current?.getBoundingClientRect().top ?? 0;
      const presos = [...document.querySelectorAll("header")].filter((h) => /sticky|fixed/.test(getComputedStyle(h).position));
      const cabecalho = Math.max(0, ...presos.map((h) => h.getBoundingClientRect().bottom));
      const folga = Math.max(cabecalho, parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0) + 8;
      if (caixaTopo < folga) window.scrollTo({ top: Math.max(0, window.scrollY + caixaTopo - folga), behavior: "instant" });
    });
  };
  useEffect(() => {
    if (!aberto) return;
    const fora = (e: MouseEvent) => {
      const alvo = e.target as Node;
      if (!alvo.isConnected || caixa.current?.contains(alvo)) return;
      if (alvo instanceof Element && alvo.closest("[data-folha], [role='listbox'], [role='option']")) return;
      setAberto(false);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && fecharPainel();
    document.addEventListener("click", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [aberto]);

  const f = p.filtros;
  const extra = { local: p.local, perto: p.perto, ateMin: p.ateMin };
  const local = valorDaPilula("local", f, extra);
  const datas = valorDaPilula("datas", f, extra);
  const preco = valorDaPilula("preco", f, extra);
  const quartos = valorQuartos(f);
  const cinzaEstadia = OPCOES_ESTADIA.map((o) => ({ o, fc: facetaUnica(p.contar, f, "periodo", o.valor) }));
  const idCinza = "opcoes-cinza-estadia";
  const temCinza = algumaEmCinza(cinzaEstadia.map((x) => x.fc));

  return (
    <div ref={caixa} className="relative w-full" data-testid="busca-controles">
      <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center" data-testid="linha-pilulas">
        <div className="flex w-full items-center gap-1 rounded-xl bg-white p-1 shadow-flutuante lg:w-[32rem] lg:shrink-0" data-testid="barra-busca">
          <Link
            href="/"
            aria-label="Voltar"
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink hover:bg-surface-2"
            data-testid="barra-voltar"
          >
            <ArrowLeft className="h-5 w-5" aria-hidden />
          </Link>
          <button
            type="button"
            aria-expanded={aberto}
            aria-haspopup="dialog"
            ref={botaoAbrir}
            onClick={() => setAberto((a) => !a)}
            className="flex min-h-11 min-w-0 flex-1 flex-col items-start justify-center rounded-lg px-1 text-left"
            data-testid="barra-abrir"
          >
            <span className="w-full truncate text-base font-semibold text-ink" data-testid="barra-local" data-valor={local ?? ""}>
              {local ?? "Onde você quer morar?"}
            </span>
            <span className="w-full truncate text-sm text-muted" data-testid="barra-resumo">
              {datas ?? "Adicionar datas"}
              {" • "}
              {preco ?? "Adicionar preço"}
            </span>
          </button>
          <button
            type="button"
            onClick={p.onMaisFiltros}
            aria-haspopup="dialog"
            aria-label={p.nMaisFiltros > 0 ? `Filtros (${p.nMaisFiltros} ${p.nMaisFiltros === 1 ? "ligado" : "ligados"})` : "Filtros"}
            className={cn("relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border text-ink", p.nMaisFiltros > 0 ? "border-ink" : "border-line hover:border-ink")}
            data-testid="pilula-mais"
            data-n={p.nMaisFiltros}
          >
            <SlidersHorizontal className="h-5 w-5" aria-hidden />
            {p.nMaisFiltros > 0 && (
              <span aria-hidden className="absolute -right-1 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-forest px-1 text-xs font-semibold tabular-nums text-white">
                {p.nMaisFiltros}
              </span>
            )}
          </button>
        </div>

        <div className="flex w-full items-center gap-2 lg:w-auto lg:flex-1" data-testid="linha-controles">
          <Chip
            ativo={!!quartos}
            onClick={p.onQuartos}
            aria-haspopup="dialog"
            className="alvo-toque min-w-0 flex-1 justify-between gap-2 whitespace-nowrap px-3 lg:flex-none lg:px-4"
            data-testid="pilula-quartos"
            data-valor={quartos ?? ""}
          >
            <span className="min-w-0 truncate">{quartos ?? "Quartos e banheiros"}</span>
            <ChevronDown className="h-4 w-4 shrink-0" aria-hidden />
          </Chip>
          {/* E1358: Pets com interruptor (o mesmo ?pet=1 da folha). Decisão do Gerente (09/12): o interruptor diz "Pets";
              o chip do cartão segue "Aceita pets". */}
          <button
            type="button"
            role="switch"
            aria-checked={!!f.petsOnly}
            onClick={() => p.aplicar({ ...f, petsOnly: !f.petsOnly, petPorte: f.petsOnly ? "" : f.petPorte })}
            className={cn("alvo-toque inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-3 text-sm font-semibold text-ink lg:gap-3 lg:px-4", f.petsOnly ? "border-ink" : "border-line hover:border-ink")}
            data-testid="pilula-pets"
          >
            Pets
            <span aria-hidden className={cn("relative inline-flex h-6 w-10 shrink-0 rounded-full transition-colors", f.petsOnly ? "bg-forest" : "bg-line")}>
              <span className={cn("absolute left-1 top-1 h-4 w-4 rounded-full bg-white motion-safe:transition-transform", f.petsOnly && "translate-x-4")} />
            </span>
          </button>
          {p.mostrarSalvar && <SalvarBusca redondo versao={p.versaoBusca} />}
          {/* F4/F5 + E1373: a pílula Mapa só no computador; abaixo do lg o mapa abre pela pílula flutuante. */}
          <Chip
            ativo={p.mapa}
            onClick={p.onMapa}
            data-testid="pilula-mapa"
            className="alvo-toque hidden shrink-0 gap-2 whitespace-nowrap aria-pressed:border-forest aria-pressed:bg-forest lg:inline-flex"
          >
            <IconeMapa className="h-4 w-4" aria-hidden /> Mapa
          </Chip>
        </div>
      </div>

      {aberto && (
        <div
          className="mt-2 max-h-[calc(100dvh-13rem)] overflow-y-auto rounded-xl border border-line bg-white p-4 shadow-flutuante sm:w-[28rem] lg:max-h-none lg:overflow-visible"
          data-testid="painel-pilula-busca"
          role="dialog"
          aria-label="Local e datas"
        >
          <div className="space-y-6">
            <div className="space-y-4" data-testid="painel-pilula-local">
              {p.painelLocal}
            </div>
            <div className="space-y-4 border-t border-line pt-6" data-testid="painel-pilula-datas">
              <label className="block text-sm font-semibold text-ink">
                Entrada a partir de
                {/* E136: o campo de data do site (no computador, o calendário em pt-BR; no celular, o do aparelho). */}
                <span className="mt-2 block">
                  <CampoData
                    calendarioEmLinha
                    value={f.entrada}
                    onChange={(e) => p.aplicar({ ...f, entrada: e.target.value, datasFlexiveis: e.target.value ? f.datasFlexiveis : false })}
                    className="block h-11 w-full rounded-lg border border-line bg-white px-4 text-sm font-normal text-ink outline-none focus:border-ink"
                    data-testid="pilula-datas-entrada"
                  />
                </span>
              </label>
              {f.entrada && (
                <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
                  <input type="checkbox" className="h-5 w-5 accent-forest" checked={f.datasFlexiveis} onChange={(e) => p.aplicar({ ...f, datasFlexiveis: e.target.checked })} data-testid="pilula-datas-flexiveis" />
                  {ROTULO_DATAS_FLEXIVEIS}
                </label>
              )}
              {/* I1: a busca pede o período inteiro — a entrada e por quanto tempo (o mesmo ?periodo= e a mesma conta de
                  ocupação do E1298). */}
              <div data-testid="grupo-opcoes-estadia">
                <p className="text-sm font-semibold text-ink">Por quanto tempo?</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {cinzaEstadia.map(({ o, fc }) => (
                    <Chip
                      key={o.valor}
                      ativo={f.periodo === o.valor}
                      disabled={fc.desabilitado}
                      aria-describedby={fc.desabilitado && temCinza ? idCinza : undefined}
                      onClick={() => p.aplicar({ ...f, periodo: f.periodo === o.valor ? 0 : o.valor })}
                      data-testid={`pilula-datas-estadia-${o.valor}`}
                      data-n={fc.n}
                      className="alvo-toque disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {o.rotulo}
                      <span aria-hidden="true" className="tabular-nums opacity-70" data-testid={`pilula-datas-estadia-${o.valor}-n`}>
                        {" "}
                        · {fc.n}
                      </span>
                    </Chip>
                  ))}
                </div>
                {temCinza && <ExplicacaoCinza id={idCinza} />}
              </div>
              {p.painelMoradores}
            </div>
          </div>
          <div className="mt-4 flex justify-end">
            <button type="button" onClick={fecharPainel} className="inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-4" data-testid="painel-pilula-fechar">
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
