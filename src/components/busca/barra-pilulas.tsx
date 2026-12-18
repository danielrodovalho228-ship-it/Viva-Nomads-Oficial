"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import Link from "@/components/ui/link";
import { ArrowLeft, ChevronDown, Map as IconeMapa, SlidersHorizontal } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import { valorQuartos, type FiltrosPainel } from "@/lib/busca/painel-filtros";
import { valorDaPilula } from "@/lib/busca/pilulas";
import { rotuloDaCidade } from "@/lib/busca/cidades-da-busca";
import { SalvarBusca } from "./salvar-busca";
import { FolhaBusca, type BuscaDaFolha } from "./folha-busca";
import { cn } from "@/lib/utils";
import { BuscaPropria } from "@/lib/busca-propria";

// E1390: o valor da pílula "Quartos e banheiros" mora em painel-filtros.ts (testável sem o React); reexportado aqui.
export { valorQuartos };

/**
 * E1390 (busca à FF; decisão do Daniel, 10/12): a barra de busca da /buscar e a linha de controles.
 *   - Barra: cartão branco (a sombra da casa), de fora a fora no celular — seta de voltar; a cidade em negrito; a linha
 *     de resumo; o ícone de filtros à direita, que abre a folha "Filtros" (Preço, Tipo, Nível e Ordenar moram lá).
 *     E1397 (à FF, referencia-ff-busca-resultado/-folha): a barra encosta no cabeçalho; em cima a cidade com a UF
 *     ("Uberlândia, MG"), embaixo "Adicionar datas · Adicionar orçamento" (ou o escolhido); tocar abre a folha "Buscar"
 *     (FolhaBusca) — a cidade, "Quando?", "Orçamento mensal" e os moradores, com "Buscar", "Salvar busca" e "Limpar".
 *   - Linha de controles, também de fora a fora: "Quartos e banheiros ▾" (abre a folha dedicada), "Pets" com interruptor
 *     (o mesmo ?pet=1 da folha) e o botão redondo da busca guardada. No computador, a pílula Mapa (E1373) fica ao lado.
 * E1397: o painel no fluxo (E526) e a pergunta "Onde você vai trabalhar ou estudar?" saíram — a folha "Buscar" ficou no lugar.
 */
export function BarraPilulas(p: {
  filtros: FiltrosPainel;
  contar: (f: FiltrosPainel) => number;
  aplicar: (f: FiltrosPainel) => void;
  local: string;
  /** E1397: os moradores (o seletor vive na folha "Buscar"). */
  moradores: { adultos: number; criancas: number };
  /** E1397: o "Buscar" da folha — a cidade, os filtros e os moradores de uma vez. */
  onBuscar: (b: BuscaDaFolha) => void;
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
  const f = p.filtros;
  const datas = valorDaPilula("datas", f, {});
  const preco = valorDaPilula("preco", f, {});
  const quartos = valorQuartos(f);

  return (
    <div className="relative w-full" data-testid="busca-controles">
      {/* E1489: a página tem busca própria — a faixa do topo fica sem a sua. */}
      <BuscaPropria />
      <div className="flex w-full flex-col gap-3 lg:flex-row lg:items-center" data-testid="linha-pilulas">
        <div className="flex w-full items-center gap-1 rounded-xl bg-white p-1 shadow-flutuante lg:w-auto lg:min-w-80 lg:flex-1" data-testid="barra-busca">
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
            onClick={() => setAberto(true)}
            className="flex min-h-11 min-w-0 flex-1 flex-col items-start justify-center rounded-lg px-1 text-left"
            data-testid="barra-abrir"
          >
            <span className="w-full truncate text-base font-semibold text-ink" data-testid="barra-local" data-valor={p.local.trim()}>
              {rotuloDaCidade(p.local) ?? "Para onde você vai?"}
            </span>
            <span className="w-full truncate text-sm text-muted" data-testid="barra-resumo">
              {`${datas ?? "Adicionar datas"} · ${preco ?? "Adicionar orçamento"}`}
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

        <div className="flex w-full items-center gap-2 lg:w-auto lg:flex-none lg:justify-end" data-testid="linha-controles">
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

      {/* Portal: a faixa fixa da /buscar (sticky, z-30) empilha à parte; dentro dela a folha ficava sob a barra de abas. */}
      {aberto &&
        createPortal(
          <FolhaBusca
            inicial={{ local: p.local, filtros: f, adultos: p.moradores.adultos, criancas: p.moradores.criancas }}
            contar={p.contar}
            versaoBusca={p.versaoBusca}
            onFechar={() => setAberto(false)}
            onBuscar={(b) => {
              setAberto(false);
              p.onBuscar(b);
            }}
          />,
          document.body,
        )}
    </div>
  );
}
