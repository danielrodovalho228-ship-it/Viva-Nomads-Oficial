"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUpDown, Award, CalendarDays, Home, Map as IconeMapa, MapPin, PawPrint, SlidersHorizontal, Wallet } from "lucide-react";
import { Chip } from "@/components/ui/chip";
import { CampoData } from "@/components/ui/campo-data";
import { OPCOES_ESTADIA, OPCOES_PRECO, OPCOES_TIPO, type FiltrosPainel } from "@/lib/busca/painel-filtros";
import { ROTULO_PILULA, valorDaPilula, type IdPilula } from "@/lib/busca/pilulas";
import { algumaEmCinza, facetaUnica } from "@/lib/busca/facetas";
import { ExplicacaoCinza } from "./explicacao-cinza";
import { NIVEIS, ROTULO_NIVEL, type Nivel } from "@/config/niveis";
import { grupoNivel } from "@/lib/busca/filtro-nivel";
import { ROTULO_DATAS_FLEXIVEIS } from "@/lib/busca/datas-flexiveis";
import { cn } from "@/lib/utils";

const ROTULO = ROTULO_PILULA;
const ICONE: Record<IdPilula, React.ComponentType<{ className?: string }>> = { datas: CalendarDays, local: MapPin, tipo: Home, preco: Wallet, nivel: Award, ordenar: ArrowUpDown };

/**
 * E82-A + E91 + E95 (mockup BUSCA-CARD): UMA linha de controles — Datas · Local · Tipo · Preço · Nível · Mais filtros ·
 * Ordenar · Mapa. Pílulas de contorno; a ativa fica preenchida e mostra o valor. Cada pílula abre um painel pequeno logo
 * abaixo da linha (no celular a linha rola de lado). As opções e as contagens são as da folha (FILTROS-B); a escolha vale
 * na hora, pela mesma função da folha. "Mais filtros" abre a folha; "Mapa" alterna lista e mapa.
 */
export function BarraPilulas(p: {
  filtros: FiltrosPainel;
  contar: (f: FiltrosPainel) => number;
  aplicar: (f: FiltrosPainel) => void;
  /** Conteúdo do painel Local (cidade/bairro, "Perto de", meio e tempo) — vem da busca. */
  painelLocal: React.ReactNode;
  local: string;
  perto: string | null;
  /** E921: tempo máximo até o destino (0 = só ordena). */
  ateMin?: number;
  /** Moradores (adultos + crianças): o seletor vive no painel Datas. */
  painelMoradores: React.ReactNode;
  nMaisFiltros: number;
  onMaisFiltros: () => void;
  ordem: string;
  opcoesOrdem: [string, string][];
  onOrdem: (v: string) => void;
  mapa: boolean;
  onMapa: () => void;
}) {
  const [abertoRaw, setAberto] = useState<IdPilula | null>(null);
  const caixa = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!abertoRaw) return;
    const fora = (e: MouseEvent) => {
      const alvo = e.target as Node;
      if (!alvo.isConnected || caixa.current?.contains(alvo)) return;
      if (alvo instanceof Element && alvo.closest("[data-folha], [role='listbox'], [role='option']")) return;
      setAberto(null);
    };
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setAberto(null);
    document.addEventListener("click", fora);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("click", fora);
      document.removeEventListener("keydown", esc);
    };
  }, [abertoRaw]);

  const f = p.filtros;
  const rotuloOrdem = p.opcoesOrdem.find(([v]) => v === p.ordem)?.[1] ?? null;
  const valor = (id: IdPilula) => valorDaPilula(id, f, { local: p.local, perto: p.perto, ateMin: p.ateMin, ordem: p.ordem === "relevance" ? null : rotuloOrdem });
  const alterna = <K extends "maxPrice" | "tipo" | "periodo">(k: K, v: FiltrosPainel[K], vazio: FiltrosPainel[K]) => p.aplicar({ ...f, [k]: f[k] === v ? vazio : v });
  const porNivel = Object.fromEntries(NIVEIS.map((v) => [v, p.contar({ ...f, nivelMin: v })])) as Record<Nivel, number>;
  const nivel = grupoNivel(porNivel, f.nivelMin ?? "");
  // E452: painel do Nível aberto numa busca que ficou sem nível (filtros mudaram) fecha — nunca um painel sem opções.
  const aberto = abertoRaw === "nivel" && !nivel.visivel ? null : abertoRaw;

  const pilula = (id: IdPilula) => {
    const v = valor(id);
    const Icone = ICONE[id];
    return (
      <Chip
        key={id}
        ativo={!!v}
        aria-expanded={aberto === id}
        aria-haspopup="true"
        onClick={() => setAberto((a) => (a === id ? null : id))}
        data-testid={`pilula-${id}`}
        data-valor={v ?? ""}
        className={cn("alvo-toque shrink-0 gap-2 whitespace-nowrap", aberto === id && !v && "border-ink")}
      >
        <Icone className="h-4 w-4" aria-hidden />
        <span className="max-w-[12rem] truncate">{v ?? ROTULO[id]}</span>
      </Chip>
    );
  };
  const opcao = (key: string, ativo: boolean, n: number | null, desabilitado: boolean, onClick: () => void, rotulo: string, testId: string, descritoPor?: string) => (
    <Chip
      key={key}
      ativo={ativo}
      disabled={desabilitado}
      aria-describedby={desabilitado ? descritoPor : undefined}
      onClick={onClick}
      data-testid={testId}
      data-n={n ?? undefined}
      className="alvo-toque disabled:cursor-not-allowed disabled:opacity-50"
    >
      {rotulo}
      {n !== null && (
        <span aria-hidden="true" className="tabular-nums opacity-70" data-testid={`${testId}-n`}>
          {" "}
          · {n}
        </span>
      )}
    </Chip>
  );

  // E1384: o grupo com opção em cinza mostra, logo abaixo, a linha que explica o cinza; cada opção desativada a cita.
  const grupoOpcoes = (nome: string, itens: ItemOpcao[]) => {
    const id = `opcoes-cinza-${nome}`;
    const cinza = algumaEmCinza(itens);
    return (
      <div data-testid={`grupo-opcoes-${nome}`}>
        <div className="flex flex-wrap gap-2">{itens.map((i) => opcao(i.key, i.ativo, i.n, i.desabilitado, i.onClick, i.rotulo, i.testId, cinza ? id : undefined))}</div>
        {cinza && <ExplicacaoCinza id={id} />}
      </div>
    );
  };

  return (
    <div ref={caixa} className="relative" data-testid="busca-controles">
      {/* E710: no celular as três AÇÕES (Mais filtros · Ordenar · Mapa) ficam numa linha própria, sempre à vista; só os
          filtros (Datas · Local · Tipo · Preço · Nível) vêm na linha de cima, quebrando linha se preciso (E780). Do tablet para
          cima é uma linha só. */}
      <div role="toolbar" aria-label="Filtros da busca" className="flex flex-col gap-2 pb-1 sm:flex-row sm:items-center" data-testid="linha-pilulas">
        {/* E780 reaberto (print do Daniel, 14/11): no celular a fileira NÃO rola de lado — rolava sob a margem (-mx-4), cortava o
            primeiro chip na borda e mostrava a barra de rolagem. Os chips quebram linha, inteiros desde o primeiro, sem barra.
            Do tablet para cima segue uma linha só, como antes. */}
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:flex-1 sm:flex-nowrap sm:overflow-x-auto sm:py-1" data-testid="pilulas-filtros">
        {pilula("datas")}
        {pilula("local")}
        {pilula("tipo")}
        {pilula("preco")}
        {/* E452: filtro que não filtra não se mostra — a pílula só existe quando há nível para escolher (ou um já escolhido). */}
        {nivel.visivel && pilula("nivel")}
        {/* E1358: Pets com interruptor rápido (o mesmo ?pet=1 da folha; NF, internet e ruído seguem em "Mais filtros").
            Decisão do Gerente (09/12), como na especificação: o interruptor diz "Pets"; o chip do cartão segue "Aceita pets". */}
        <Chip
          ativo={!!f.petsOnly}
          onClick={() => p.aplicar({ ...f, petsOnly: !f.petsOnly })}
          data-testid="pilula-pets"
          className="alvo-toque shrink-0 gap-2 whitespace-nowrap"
        >
          <PawPrint className="h-4 w-4" aria-hidden /> Pets
        </Chip>
        </div>
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:shrink-0" data-testid="pilulas-acoes">
        <Chip ativo={p.nMaisFiltros > 0} onClick={p.onMaisFiltros} aria-haspopup="dialog" data-testid="pilula-mais" className="alvo-toque shrink-0 gap-2 whitespace-nowrap">
          <SlidersHorizontal className="h-4 w-4" aria-hidden /> Mais filtros
          {p.nMaisFiltros > 0 && <span className="tabular-nums">({p.nMaisFiltros})</span>}
        </Chip>
        {pilula("ordenar")}
        {/* F4/F5 (mockups busca-mapa-*, decisão do Gerente 06/12): a pílula Mapa ativa fica preenchida de VERDE nesta tela.
            E1373 (Gerente, 09/12): só no computador; abaixo do lg o mapa abre pela pílula flutuante "Mapa | N imóveis". */}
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
        // E526 (D12): o painel abre NO FLUXO, logo abaixo da linha de pílulas — empurra o título e os cartões em vez de
        // ficar por cima deles (antes: absolute z-40, cobria "N imóveis em …" e os primeiros cartões).
        <div className="mt-2 max-h-[calc(100dvh-13rem)] overflow-y-auto rounded-xl border border-line bg-white p-4 shadow-flutuante sm:w-[28rem] lg:max-h-none lg:overflow-visible" data-testid={`painel-pilula-${aberto}`} role="dialog" aria-label={ROTULO[aberto]}>
          {aberto === "datas" && (
            <div className="space-y-4">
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
              {/* I1 (opção (a) do coordenador): a busca pede o período inteiro — a entrada e por quanto tempo. A duração mora SÓ
                  aqui (saiu da folha "Mais filtros", regra E105 de um sítio só). O mesmo estado (f.periodo), o mesmo ?periodo=
                  no endereço e a mesma conta de ocupação do E1298 (estadiaConferida → passaBloqueios). */}
              <div>
                <p className="text-sm font-semibold text-ink">Por quanto tempo?</p>
                <div className="mt-2">
                  {grupoOpcoes(
                    "estadia",
                    OPCOES_ESTADIA.map((o) => {
                      const fc = facetaUnica(p.contar, f, "periodo", o.valor);
                      return { key: String(o.valor), ativo: f.periodo === o.valor, n: fc.n, desabilitado: fc.desabilitado, onClick: () => alterna("periodo", o.valor, 0), rotulo: o.rotulo, testId: `pilula-datas-estadia-${o.valor}` };
                    }),
                  )}
                </div>
              </div>
              {p.painelMoradores}
            </div>
          )}
          {aberto === "local" && <div className="space-y-4">{p.painelLocal}</div>}
          {aberto === "tipo" &&
            grupoOpcoes(
              "tipo",
              OPCOES_TIPO.map((o) => {
                const fc = facetaUnica(p.contar, f, "tipo", o.valor);
                return { key: o.valor, ativo: f.tipo === o.valor, n: fc.n, desabilitado: fc.desabilitado, onClick: () => alterna("tipo", o.valor, ""), rotulo: o.rotulo, testId: `pilula-tipo-${o.valor}` };
              }),
            )}
          {aberto === "preco" &&
            grupoOpcoes(
              "preco",
              OPCOES_PRECO.map((o) => {
                const fc = facetaUnica(p.contar, f, "maxPrice", o.valor);
                return { key: String(o.valor), ativo: f.maxPrice === o.valor, n: fc.n, desabilitado: fc.desabilitado, onClick: () => alterna("maxPrice", o.valor, 0), rotulo: o.rotulo, testId: `pilula-preco-${o.valor}` };
              }),
            )}
          {/* E105: o nível mora só aqui (saiu da folha "Mais filtros"). E452: só abre com o que escolher — as 3 opções com o
              contador do resultado atual (zero = desabilitada, como Tipo e Preço); sem nível no resultado a pílula nem aparece. */}
          {aberto === "nivel" &&
            grupoOpcoes(
              "nivel",
              NIVEIS.map((v) => ({
                key: v,
                ativo: f.nivelMin === v,
                n: porNivel[v],
                desabilitado: nivel.desabilitado[v],
                onClick: () => p.aplicar({ ...f, nivelMin: f.nivelMin === v ? "" : v }),
                rotulo: v === "premium" ? ROTULO_NIVEL[v] : `${ROTULO_NIVEL[v]} ou acima`,
                testId: `pilula-nivel-${v}`,
              })),
            )}
          {aberto === "ordenar" && (
            <div className="flex flex-col gap-1" role="radiogroup" aria-label="Ordenar resultados">
              {p.opcoesOrdem.map(([v, r]) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={p.ordem === v}
                  onClick={() => {
                    p.onOrdem(v);
                    setAberto(null);
                  }}
                  className={cn("flex min-h-11 items-center rounded-lg px-3 text-left text-sm", p.ordem === v ? "bg-surface-2 font-semibold text-ink" : "text-ink hover:bg-surface-2")}
                  data-testid={`pilula-ordem-${v}`}
                >
                  {r}
                </button>
              ))}
            </div>
          )}
          <div className="mt-4 flex justify-end">
            <button type="button" onClick={() => setAberto(null)} className="inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-4" data-testid="painel-pilula-fechar">
              Fechar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** E1384: uma opção de um grupo das pílulas (Datas, Tipo, Preço, Nível). */
type ItemOpcao = { key: string; ativo: boolean; n: number | null; desabilitado: boolean; onClick: () => void; rotulo: string; testId: string };
