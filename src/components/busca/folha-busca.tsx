"use client";

import { useId, useState } from "react";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { CampoData } from "@/components/ui/campo-data";
import { Chip } from "@/components/ui/chip";
import { OPCOES_ESTADIA, OPCOES_ORCAMENTO, orcamentoDoValor, rotuloPrecoEscolhido, valorDoOrcamento, type FiltrosPainel } from "@/lib/busca/painel-filtros";
import { algumaEmCinza, facetaUnica } from "@/lib/busca/facetas";
import { ROTULO_DATAS_FLEXIVEIS } from "@/lib/busca/datas-flexiveis";
import { localDaBusca, rotuloDaCidade } from "@/lib/busca/cidades-da-busca";
import { cidadeQuandoUrlMuda } from "@/lib/busca/cidade-da-folha";
import { CampoCidade } from "./campo-cidade";
import { ExplicacaoCinza } from "./explicacao-cinza";
import { SalvarBusca } from "./salvar-busca";

/** O que a folha devolve ao "Buscar": a cidade, os filtros (datas, duração, orçamento) e os moradores. */
export interface BuscaDaFolha {
  local: string;
  filtros: FiltrosPainel;
  adultos: number;
  criancas: number;
}

/**
 * E1397 (ordem directa do Daniel, 11/12; referencia-ff-busca-folha): a folha "Buscar", aberta ao tocar na barra da
 * /buscar. Estrutura do FF — título "Buscar" com X; "Para onde você vai?" com a cidade; "Quando?"; "Orçamento mensal";
 * embaixo "Buscar", "Salvar busca" e "Limpar". Os campos que a Viva já tinha mantêm-se dentro desta estrutura: a entrada
 * e as datas flexíveis e a duração em "Quando?", e os moradores. Nada muda na lista até "Buscar" (é um rascunho); a
 * pergunta "Onde você vai trabalhar ou estudar?" saiu (ELIMINAÇÃO EXPRESSA).
 */
export function FolhaBusca({
  inicial,
  contar,
  onBuscar,
  onFechar,
  versaoBusca,
}: {
  inicial: BuscaDaFolha;
  contar: (f: FiltrosPainel) => number;
  onBuscar: (b: BuscaDaFolha) => void;
  onFechar: () => void;
  versaoBusca: string;
}) {
  const [cidade, setCidade] = useState(rotuloDaCidade(inicial.local) ?? "");
  // E1397 (cura do Gerente, 11/12): a /buscar lê a URL depois da hidratação; se a folha abriu antes, a cidade que chega
  // depois entra no campo — enquanto a pessoa não tiver escrito nada nele (o que ela escreveu não é apagado).
  const [mexeu, setMexeu] = useState(false);
  const [localVisto, setLocalVisto] = useState(inicial.local);
  if (inicial.local !== localVisto) {
    setLocalVisto(inicial.local);
    setCidade(cidadeQuandoUrlMuda({ atual: cidade, mexeu, urlNova: inicial.local }));
  }
  const escrever = (v: string) => {
    setMexeu(true);
    setCidade(v);
  };
  const [f, setF] = useState<FiltrosPainel>(inicial.filtros);
  const [adultos, setAdultos] = useState(inicial.adultos);
  const [criancas, setCriancas] = useState(inicial.criancas);
  const id = useId();
  const muda = (parcial: Partial<FiltrosPainel>) => setF((r) => ({ ...r, ...parcial }));
  const cinzaEstadia = OPCOES_ESTADIA.map((o) => ({ o, fc: facetaUnica(contar, f, "periodo", o.valor) }));
  const idCinza = `${id}-cinza`;
  const temCinza = algumaEmCinza(cinzaEstadia.map((x) => x.fc));
  const titulo = "mb-2 block text-base font-semibold text-ink";
  const caixa = "block h-12 w-full rounded-lg border border-line bg-white px-4 text-base text-ink outline-none focus:border-ink";

  const limpar = () => {
    setF((r) => ({ ...r, entrada: "", datasFlexiveis: false, periodo: 0, maxPrice: 0, minPrice: 0 }));
    setAdultos(1);
    setCriancas(0);
  };

  return (
    <BottomSheet
      open
      onClose={onFechar}
      title="Buscar"
      lateral
      testId="folha-busca"
      footer={
        <div className="flex flex-col gap-2">
          <Button className="w-full" onClick={() => onBuscar({ local: localDaBusca(cidade), filtros: f, adultos, criancas })} data-testid="folha-busca-buscar">
            Buscar
          </Button>
          <SalvarBusca versao={versaoBusca} className="w-full justify-center" />
          <button type="button" onClick={limpar} className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-ink underline underline-offset-4" data-testid="folha-busca-limpar">
            Limpar
          </button>
        </div>
      }
    >
      <div className="space-y-6">
        <div>
          <label htmlFor={`${id}-cidade`} className={titulo}>
            Para onde você vai?
          </label>
          <CampoCidade id={`${id}-cidade`} value={cidade} onChange={escrever} onEscolher={escrever} className="h-12 rounded-lg border border-line bg-white px-4 focus-within:border-ink" />
        </div>

        <fieldset className="space-y-4" data-testid="painel-pilula-datas">
          <legend className={titulo}>Quando?</legend>
          <label className="block text-sm font-semibold text-ink">
            Entrada a partir de
            {/* E136: o campo de data do site (no computador, o calendário em pt-BR; no celular, o do aparelho). */}
            <span className="mt-2 block">
              <CampoData
                calendarioEmLinha
                value={f.entrada}
                onChange={(e) => muda({ entrada: e.target.value, datasFlexiveis: e.target.value ? f.datasFlexiveis : false })}
                className="block h-11 w-full rounded-lg border border-line bg-white px-4 text-sm font-normal text-ink outline-none focus:border-ink"
                data-testid="pilula-datas-entrada"
              />
            </span>
          </label>
          {f.entrada && (
            <label className="flex min-h-11 items-center gap-2 text-sm text-ink">
              <input type="checkbox" className="h-5 w-5 accent-forest" checked={f.datasFlexiveis} onChange={(e) => muda({ datasFlexiveis: e.target.checked })} data-testid="pilula-datas-flexiveis" />
              {ROTULO_DATAS_FLEXIVEIS}
            </label>
          )}
          {/* I1: a entrada e por quanto tempo (o mesmo ?periodo= e a mesma conta de ocupação do E1298). */}
          <div data-testid="grupo-opcoes-estadia">
            <p className="text-sm font-semibold text-ink">Quanto tempo você quer ficar?</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {cinzaEstadia.map(({ o, fc }) => (
                <Chip
                  key={o.valor}
                  ativo={f.periodo === o.valor}
                  disabled={fc.desabilitado}
                  aria-describedby={fc.desabilitado && temCinza ? idCinza : undefined}
                  onClick={() => muda({ periodo: f.periodo === o.valor ? 0 : o.valor })}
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
        </fieldset>

        <div>
          <label htmlFor={`${id}-orcamento`} className={titulo}>
            Orçamento mensal
          </label>
          {/* E1407 (ordem 2404): o MESMO estado e as MESMAS opções da barra do Preço da folha Filtros (com o 5.000+); um
              intervalo vindo do URL (E1406) aparece como ele é. Escolher aqui apaga o mínimo/teto que não se vê. */}
          <select id={`${id}-orcamento`} value={valorDoOrcamento(f)} onChange={(e) => muda(orcamentoDoValor(e.target.value))} className={caixa} data-testid="folha-busca-orcamento">
            <option value="">Qualquer orçamento</option>
            {valorDoOrcamento(f).startsWith("faixa-") && <option value={valorDoOrcamento(f)}>{rotuloPrecoEscolhido(f)}</option>}
            {OPCOES_ORCAMENTO.map((o) => (
              <option key={o.valor} value={o.valor}>
                {o.rotulo}
              </option>
            ))}
          </select>
        </div>

        <fieldset data-testid="pilula-datas-moradores">
          <legend className={titulo}>Moradores</legend>
          <Stepper label="Adultos" hint="13 anos ou mais" value={adultos} min={1} max={16} onChange={setAdultos} />
          <div className="my-3 h-px bg-divisor" />
          <Stepper label="Crianças" hint="até 12 anos" value={criancas} min={0} max={10} onChange={setCriancas} />
        </fieldset>
      </div>
    </BottomSheet>
  );
}

/** Contador de moradores (− n +). Os botões desenham 32 px e tocam 44 (S3-6, alvo-toque). */
export function Stepper({
  label,
  hint,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  hint: string;
  value: number;
  min: number;
  max: number;
  onChange: (n: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm font-medium text-ink">{label}</p>
        <p className="text-xs text-muted">{hint}</p>
      </div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          aria-label={`Menos ${label.toLowerCase()}`}
          disabled={value <= min}
          onClick={() => onChange(Math.max(min, value - 1))}
          className="alvo-toque grid h-8 w-8 place-items-center rounded-lg border border-line text-lg leading-none text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          −
        </button>
        <span className="w-5 text-center text-sm font-semibold tabular-nums">{value}</span>
        <button
          type="button"
          aria-label={`Mais ${label.toLowerCase()}`}
          disabled={value >= max}
          onClick={() => onChange(Math.min(max, value + 1))}
          className="alvo-toque grid h-8 w-8 place-items-center rounded-lg border border-line text-lg leading-none text-ink transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-40"
        >
          +
        </button>
      </div>
    </div>
  );
}
