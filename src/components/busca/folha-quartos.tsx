"use client";

import { useId, useState } from "react";
import { OPCOES_BANHEIROS, OPCOES_QUARTOS, rotuloMostrar, type FiltrosPainel } from "@/lib/busca/painel-filtros";
import { algumaEmCinza, faceta, type Faceta } from "@/lib/busca/facetas";
import { buttonClasses } from "@/components/ui/button";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { ExplicacaoCinza } from "./explicacao-cinza";
import { cn } from "@/lib/utils";

type Contar = (f: FiltrosPainel) => number;
type Muda = (parcial: Partial<FiltrosPainel>) => void;

/**
 * E1390 (busca à FF): as barras segmentadas de Quartos (Studio, 1+ a 5+) e Banheiros (1+ a 5+) e a caixa "Número exato".
 * UM componente para as duas folhas — a dedicada (pílula "Quartos e banheiros") e a seção da folha "Filtros". Tocar na
 * escolhida desliga (sem "Qualquer"). A opção que daria 0 imóveis com os outros filtros fica em cinza (E42) e o grupo
 * mostra a linha que explica o cinza (E1384); o total ao vivo fica no botão do rodapé.
 */
export function BarrasQuartosBanheiros({ r, contar, muda, limpar = false }: { r: FiltrosPainel; contar: Contar; muda: Muda; limpar?: boolean }) {
  // Mockup aprovado (Pista 3, ORDEM-DUET-2302): cada grupo tem o seu "Número exato", logo abaixo da sua barra.
  const exato = !!r.numeroExato;
  const exatoB = !!r.exatoBanheiros;
  const rot = (v: number, rotulo: string) => (exato ? String(v) : rotulo);
  const rotB = (v: number, rotulo: string) => (exatoB ? String(v) : rotulo);
  const quartos: Segmento[] = [
    { chave: "studio", rotulo: "Studio", ativo: !!r.studioOnly, f: faceta(contar({ ...r, studioOnly: true, minBedrooms: 0 }), !!r.studioOnly), testId: "faceta-studio", onClick: () => muda({ studioOnly: !r.studioOnly, minBedrooms: 0, numeroExato: false }) },
    ...OPCOES_QUARTOS.map((o) => {
      const ativo = !r.studioOnly && r.minBedrooms === o.valor;
      return { chave: String(o.valor), rotulo: rot(o.valor, o.rotulo), ativo, f: faceta(contar({ ...r, studioOnly: false, minBedrooms: o.valor }), ativo), testId: `faceta-quartos-${o.valor}`, onClick: () => muda({ studioOnly: false, minBedrooms: ativo ? 0 : o.valor, ...(ativo ? { numeroExato: false } : {}) }) };
    }),
  ];
  const banheiros: Segmento[] = OPCOES_BANHEIROS.map((o) => {
    const ativo = r.minBathrooms === o.valor;
    return { chave: String(o.valor), rotulo: rotB(o.valor, o.rotulo), ativo, f: faceta(contar({ ...r, minBathrooms: o.valor }), ativo), testId: `faceta-banheiros-${o.valor}`, onClick: () => muda({ minBathrooms: ativo ? 0 : o.valor, ...(ativo ? { exatoBanheiros: false } : {}) }) };
  });
  // E1396 (prova ao vivo do Gerente, 10/12): o "Limpar" de cada secção limpa também a SUA caixa "Número exato" — antes
  // ficava marcada sozinha (estado órfão); e só a caixa marcada já é algo a limpar.
  const limparQuartos = () => muda({ studioOnly: false, minBedrooms: 0, numeroExato: false });
  const limparBanheiros = () => muda({ minBathrooms: 0, exatoBanheiros: false });
  const nQuartos = r.studioOnly ? 0 : r.minBedrooms;
  const nBanheiros = r.minBathrooms ?? 0;
  const fExato = faceta(contar({ ...r, numeroExato: true }), exato);
  const fExatoB = faceta(contar({ ...r, exatoBanheiros: true }), exatoB);
  return (
    <div className="space-y-6">
      <div>
        <BarraSegmentada
          titulo="Quartos"
          nome="quartos"
          itens={quartos}
          onLimpar={limpar ? limparQuartos : undefined}
          algoEscolhido={!!r.studioOnly || !!r.minBedrooms || exato}
        />
        {/* M9 (ordem 2404): o "exato" só aparece com um número escolhido, e diz qual: "Exatamente {n}". */}
        {nQuartos > 0 && <CaixaExato n={nQuartos} f={fExato} ativo={exato} onClick={() => muda({ numeroExato: !exato })} testId="faceta-exato" rotuloTestId="rotulo-exato" />}
      </div>
      <div>
        <BarraSegmentada titulo="Banheiros" nome="banheiros" itens={banheiros} onLimpar={limpar ? limparBanheiros : undefined} algoEscolhido={!!r.minBathrooms || exatoB} />
        {/* E1412 (ordem 2404): o mesmo controlo nas duas folhas (antes só na dedicada). */}
        {nBanheiros > 0 && (
          <CaixaExato n={nBanheiros} f={fExatoB} ativo={exatoB} onClick={() => muda({ exatoBanheiros: !exatoB })} testId="faceta-exato-banheiros" rotuloTestId="rotulo-exato-banheiros" />
        )}
      </div>
    </div>
  );
}

/** "Número exato" de um grupo; em cinza (o número escolhido, exato, daria 0) mostra e cita a linha do E1384. */
function CaixaExato({ n, f, ativo, onClick, testId, rotuloTestId }: { n: number; f: Faceta; ativo: boolean; onClick: () => void; testId: string; rotuloTestId: string }) {
  const id = useId();
  return (
    <div className="mt-3">
      <label className={cn("flex min-h-11 items-center gap-3 text-sm text-ink", f.desabilitado && "cursor-not-allowed opacity-50")}>
        <input
          type="checkbox"
          className="h-5 w-5 accent-forest"
          checked={ativo}
          disabled={f.desabilitado}
          aria-describedby={f.desabilitado ? id : undefined}
          onChange={onClick}
          data-testid={testId}
          data-n={f.n}
        />
        <span data-testid={rotuloTestId}>Exatamente {n}</span>
      </label>
      {f.desabilitado && <ExplicacaoCinza id={id} />}
    </div>
  );
}

export type Segmento = { chave: string; rotulo: string; ativo: boolean; f: Faceta; testId: string; onClick: () => void };

/** A barra segmentada da busca (Quartos, Banheiros e, no E1395, o Preço); `tituloEscondido` quando a seção já o diz. */
export function BarraSegmentada({ titulo, nome, itens, onLimpar, algoEscolhido, tituloEscondido = false }: { titulo: string; nome: string; itens: Segmento[]; onLimpar?: () => void; algoEscolhido: boolean; tituloEscondido?: boolean }) {
  const id = useId();
  const cinza = algumaEmCinza(itens.map((i) => i.f));
  return (
    <div data-testid={`barra-${nome}`}>
      <div className={tituloEscondido ? "sr-only" : "mb-3 flex items-center justify-between gap-4"}>
        <p className="text-base font-semibold text-ink" id={`${id}-titulo`}>
          {titulo}
        </p>
        {onLimpar && (
          <button
            type="button"
            onClick={onLimpar}
            disabled={!algoEscolhido}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-4 disabled:text-muted disabled:no-underline"
            data-testid={`limpar-${nome}`}
          >
            Limpar
          </button>
        )}
      </div>
      <div role="radiogroup" aria-labelledby={`${id}-titulo`} className="flex w-full overflow-hidden rounded-full border border-line">
        {itens.map((s) => (
          <button
            key={s.chave}
            type="button"
            role="radio"
            aria-checked={s.ativo}
            disabled={s.f.desabilitado}
            aria-describedby={s.f.desabilitado && cinza ? id : undefined}
            onClick={s.onClick}
            data-testid={s.testId}
            data-n={s.f.n}
            className={cn(
              "min-h-11 min-w-0 flex-1 border-l border-line px-1 text-sm text-ink first:border-l-0 disabled:cursor-not-allowed disabled:opacity-50",
              s.ativo ? "bg-ink font-semibold text-white" : "bg-white hover:bg-surface-2",
            )}
          >
            {s.rotulo}
          </button>
        ))}
      </div>
      {cinza && <ExplicacaoCinza id={id} />}
    </div>
  );
}

/**
 * E1390: a folha dedicada da pílula "Quartos e banheiros" — edita um rascunho e aplica no "Aplicar" (a contagem ao vivo
 * fica no botão, a MESMA função da lista).
 */
export function FolhaQuartos({ inicial, contar, onAplicar, onFechar }: { inicial: FiltrosPainel; contar: Contar; onAplicar: (f: FiltrosPainel) => void; onFechar: () => void }) {
  const [r, setR] = useState<FiltrosPainel>(inicial);
  const n = contar(r);
  return (
    <BottomSheet
      open
      onClose={onFechar}
      title="Quartos e banheiros"
      lateral
      testId="folha-quartos"
      footer={
        <div className="flex items-center gap-3">
          <button type="button" onClick={() => onAplicar(r)} disabled={n === 0} data-testid="aplicar-quartos" data-total={n} className={buttonClasses({ className: "min-w-0 flex-1 px-4" })}>
            Aplicar
          </button>
          <span className="sr-only" role="status" aria-live="polite">
            {rotuloMostrar(n)}
          </span>
        </div>
      }
    >
      <BarrasQuartosBanheiros r={r} contar={contar} muda={(p) => setR((x) => ({ ...x, ...p }))} limpar />
    </BottomSheet>
  );
}
