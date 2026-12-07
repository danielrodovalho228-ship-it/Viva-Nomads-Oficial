"use client";

import type { ReactNode } from "react";
import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

/** Cadastro v2 (E1328) — a mensagem de erro de um campo (vermelho de erro da casa), ligada ao campo por aria-describedby. */
export function ErroCampo({ id, children }: { id: string; children: ReactNode }) {
  return (
    <p id={id} role="alert" className="mt-2 text-sm font-semibold text-red-700" data-testid="v2-erro">
      {children}
    </p>
  );
}

/** Um campo de texto com rótulo real (uma pergunta por bloco). */
export function CampoTexto(p: { id: string; rotulo: string; valor: string; erro?: string | null; inputMode?: "numeric" | "text"; className?: string }) {
  return (
    <div className={p.className}>
      <label htmlFor={p.id} className="text-sm font-semibold text-ink">
        {p.rotulo}
      </label>
      <input
        id={p.id}
        defaultValue={p.valor}
        inputMode={p.inputMode}
        aria-invalid={p.erro ? true : undefined}
        aria-describedby={p.erro ? `${p.id}-erro` : undefined}
        className={cn("mt-2 h-12 w-full rounded-lg border bg-white px-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest", p.erro ? "border-red-700" : "border-line")}
      />
      {p.erro && <ErroCampo id={`${p.id}-erro`}>{p.erro}</ErroCampo>}
    </div>
  );
}

/** O contador da casa: − n + (alvos de 44 px). */
export function Contador(p: {
  id: string;
  rotulo: string;
  valor: number;
  aoMudar: (n: number) => void;
  min?: number;
  erro?: string | null;
  semCaixa?: boolean;
  /**
   * E1328 (etapa D, Passo 4): no real, o número do meio é um campo digitável, com o mesmo desenho do número do protótipo.
   * Vazio, mostra "0" (o que o desenho mostra) sem gravar nada: o campo continua não preenchido (W-3).
   */
  campo?: { valor: string; aoDigitar: (v: string) => void; testid?: string };
  /** O que o real diz junto do contador (a marca de sugerido, a de veio da matrícula), só quando há o que dizer. */
  junto?: ReactNode;
}) {
  const min = p.min ?? 0;
  return (
    // semCaixa: dentro de outra caixa (o quarto do Passo 5.1), sem a sua própria — nunca um cartão dentro de um cartão.
    <div className={cn(p.semCaixa ? "py-1" : "rounded-lg border bg-white p-3", !p.semCaixa && (p.erro ? "border-red-700" : "border-line"))} data-testid={`v2-contador-${p.id}`}>
      <p id={`${p.id}-rotulo`} className="text-sm font-semibold text-ink">
        {p.rotulo}
      </p>
      <div className="mt-2 flex items-center justify-between gap-2" role="group" aria-labelledby={`${p.id}-rotulo`}>
        <button type="button" aria-label={`Menos ${p.rotulo.toLowerCase()}`} disabled={p.valor <= min} onClick={() => p.aoMudar(p.valor - 1)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line text-ink active:bg-surface-3 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest">
          <Minus className="h-4 w-4" aria-hidden />
        </button>
        {p.campo ? (
          <input
            type="number"
            inputMode="numeric"
            min={min}
            value={p.campo.valor}
            placeholder={String(min)}
            onChange={(e) => p.campo!.aoDigitar(e.target.value)}
            aria-labelledby={`${p.id}-rotulo`}
            aria-invalid={p.erro ? true : undefined}
            aria-describedby={p.erro ? `${p.id}-erro` : undefined}
            // text-lg! (important): a regra global do iPhone (globals.css) põe 16px nos campos até 768px; o número do
            // desenho é 18px, maior que o mínimo de 16px que evita o zoom — a regra continua cumprida.
            className="field-sizing-content min-w-8 bg-transparent text-center text-lg! font-semibold text-ink outline-none placeholder:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
            data-testid={p.campo.testid}
          />
        ) : (
          <span className="min-w-8 text-center text-lg font-semibold text-ink" aria-live="polite">
            {p.valor}
          </span>
        )}
        <button type="button" aria-label={`Mais ${p.rotulo.toLowerCase()}`} onClick={() => p.aoMudar(p.valor + 1)} className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line text-ink active:bg-surface-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest">
          <Plus className="h-4 w-4" aria-hidden />
        </button>
      </div>
      {p.erro && <ErroCampo id={`${p.id}-erro`}>{p.erro}</ErroCampo>}
      {p.junto}
    </div>
  );
}

/** Uma linha de escolha (rádio) grande, com a marca de escolhida. */
export function LinhaEscolha(p: { nome: string; valor: string; escolhido: boolean; aoEscolher: () => void; children: ReactNode; testid?: string }) {
  return (
    <label
      className={cn(
        "flex min-h-14 cursor-pointer items-center gap-3 rounded-lg border bg-white px-4 py-3 text-base text-ink",
        p.escolhido ? "border-forest outline outline-forest" : "border-line hover:border-ink",
      )}
      data-testid={p.testid}
    >
      <input type="radio" name={p.nome} value={p.valor} checked={p.escolhido} onChange={p.aoEscolher} className="h-6 w-6 accent-forest focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest" />
      {p.children}
    </label>
  );
}
