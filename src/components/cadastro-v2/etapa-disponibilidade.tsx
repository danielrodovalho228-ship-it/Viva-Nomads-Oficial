"use client";

import type { ReactNode } from "react";
import { CalendarioBR } from "@/components/ui/calendario-br";
import { cn } from "@/lib/utils";
import { DISPONIBILIDADE } from "@/lib/prototipos/cadastro/textos";
import { ErroCampo, LinhaEscolha } from "./campos";

/** Em linha, o calendário não fecha com um clique fora (aoFechar não faz nada): não há campo a vigiar. */
const SEM_CLIQUE_FORA = { current: null };

/**
 * E1328 (etapa D, Passo 9) — a Disponibilidade do protótipo aprovado como vista controlada: o protótipo e o assistente
 * real desenham com ela (a t2297 compara o real com as capturas). W-3: nada escolhido de início — "Já está livre" ou
 * "Escolher a data", que abre o calendário em linha. W-1: o que trava o "Continuar" e não é a pergunta (a janela curta)
 * entra por `junto`, colado ao calendário; os opcionais ficam fora daqui, nos grupos fechados.
 */
export function DisponibilidadeVista(p: {
  modo: "livre" | "data" | null;
  /** A data escolhida, em ISO, ou "". */
  data: string;
  /** O primeiro dia que se pode escolher (ISO); no real, hoje. */
  min?: string;
  erro: string | null;
  /** A linha da estadia (DISPONIBILIDADE.estadia com o prazo do anúncio). */
  estadia: string;
  aoLivre: () => void;
  aoEscolherData: () => void;
  aoData: (iso: string) => void;
  junto?: ReactNode;
}) {
  return (
    <div>
      <fieldset className="grid gap-2" aria-describedby={p.erro ? "data-erro" : undefined}>
        <legend className="sr-only">Disponibilidade</legend>
        <LinhaEscolha nome="disponivel" valor="livre" escolhido={p.modo === "livre"} aoEscolher={p.aoLivre} testid="v2-ja-livre">
          {DISPONIBILIDADE.livre}
        </LinhaEscolha>
        <LinhaEscolha nome="disponivel" valor="data" escolhido={p.modo === "data"} aoEscolher={p.aoEscolherData} testid="v2-escolher-data">
          {DISPONIBILIDADE.data}
        </LinhaEscolha>
      </fieldset>
      {p.modo === "data" && (
        <div className={cn("mt-4 rounded-lg border bg-white p-4", p.erro ? "border-red-700" : "border-line")}>
          <CalendarioBR valor={p.data} min={p.min} rotulo="Disponível a partir de" aoEscolher={p.aoData} aoFechar={() => {}} dentroDe={SEM_CLIQUE_FORA} emLinha testid="v2-calendario" />
          {p.erro && <ErroCampo id="data-erro">{p.erro}</ErroCampo>}
        </div>
      )}
      {p.junto}
      <p className="mt-6 text-sm text-muted" data-testid="v2-estadia">
        {p.estadia}
      </p>
    </div>
  );
}
