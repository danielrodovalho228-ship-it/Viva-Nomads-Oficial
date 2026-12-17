"use client";

import { useId, useState, type ReactNode } from "react";

/**
 * E1499 (e o toque nos meses do E1498): o que já está desenhado (o selo, o número) vira um botão que abre, logo abaixo,
 * a frase curta. Sem frase, não há botão. O desenho do selo é o de cada sítio: aqui só o toque.
 * EX-1 (Pista 4): sem frase, o selo leva a mesma caixa de linha do botão (min-h-11 items-center), para o texto ficar
 * na mesma linha dos selos com toque (antes, o texto solto ficava 12 px acima).
 * EX-1b (Pista 4): com uma frase aberta a linha cresce; cada selo (simples ou com toque) alinha ao topo dela
 * (self-start), em vez de ser esticado ou centrado — o vizinho não salta quando se toca num selo.
 */
export function ComExplicacao({ frase, children, testid = "selo-explicado" }: { frase: string | null | undefined; children: ReactNode; testid?: string }) {
  const [aberto, setAberto] = useState(false);
  const id = useId();
  if (!frase) return <span className="inline-flex min-h-11 items-center self-start" data-testid={`${testid}-simples`}>{children}</span>;
  return (
    <span className="inline-flex max-w-full flex-col items-start self-start" data-testid={testid}>
      <button
        type="button"
        aria-expanded={aberto}
        aria-controls={id}
        onClick={() => setAberto((a) => !a)}
        className="inline-flex min-h-11 items-center text-left underline decoration-dotted underline-offset-4"
        data-testid={`${testid}-botao`}
      >
        {children}
      </button>
      <span id={id} hidden={!aberto} className="mb-1 max-w-xs text-xs font-normal text-muted" data-testid={`${testid}-frase`}>
        {frase}
      </span>
    </span>
  );
}
