"use client";

import type { ChangeEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DETALHES } from "@/lib/prototipos/cadastro/textos";
import { Contador, ErroCampo } from "./campos";

/**
 * E1328 (Cadastro v2, etapa D) — Passo 4, Detalhes: a vista partilhada pelo protótipo aprovado e pelo assistente real
 * (como TipoVista, FotosVista e EnderecoVista). Quartos, banheiros, a área em m², pessoas e vagas — nada mais no bloco.
 * O protótipo mexe só nos números; o real passa `campos` (o número do meio vira campo digitável, com o mesmo desenho) e
 * diz junto de cada contador o que só ele tem (a marca de sugerido, a de veio da matrícula), só quando há o que dizer (W-1).
 */
export type CampoDetalhes = "quartos" | "banheiros" | "area" | "pessoas" | "vagas";
export type ContadorDetalhes = Exclude<CampoDetalhes, "area">;

export type DetalhesVistaProps = {
  /** Os números dos quatro contadores (vazio é 0 no desenho). */
  valores: Record<ContadorDetalhes, number>;
  aoMudar: (campo: ContadorDetalhes, n: number) => void;
  /** A área: no protótipo o campo guarda o próprio valor; no real, `aoArea` a recebe. */
  area: string;
  aoArea?: (v: string) => void;
  erros?: Partial<Record<CampoDetalhes, string | null | undefined>>;
  /** Só o real: o número do meio de cada contador como campo digitável (valor como texto, vazio = não preenchido). */
  campos?: Record<ContadorDetalhes, { valor: string; aoDigitar: (v: string) => void; testid?: string }>;
  junto?: Partial<Record<CampoDetalhes, ReactNode>>;
  testidArea?: string;
};

export function DetalhesVista(v: DetalhesVistaProps) {
  const contador = (id: ContadorDetalhes, min?: number) => (
    <Contador id={id} rotulo={DETALHES[id]} valor={v.valores[id]} aoMudar={(n) => v.aoMudar(id, n)} min={min} erro={v.erros?.[id]} campo={v.campos?.[id]} junto={v.junto?.[id]} />
  );
  const erroArea = v.erros?.area ?? null;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3" data-testid="v2-detalhes">
      {contador("quartos")}
      {contador("banheiros")}
      <div className={cn("col-span-2 rounded-lg border bg-white p-3 sm:col-span-1", erroArea ? "border-red-700" : "border-line")} data-testid="v2-contador-area">
        <label htmlFor="area" className="text-sm font-semibold text-ink">
          {DETALHES.area}
        </label>
        <input
          id="area"
          {...(v.aoArea ? { value: v.area, onChange: (e: ChangeEvent<HTMLInputElement>) => v.aoArea!(e.target.value) } : { defaultValue: v.area })}
          inputMode="numeric"
          aria-invalid={erroArea ? true : undefined}
          aria-describedby={erroArea ? "area-erro" : undefined}
          className={cn("mt-2 h-12 w-full rounded-lg border bg-white px-3 text-base text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-forest", erroArea ? "border-red-700" : "border-line")}
          data-testid={v.testidArea}
        />
        {erroArea && <ErroCampo id="area-erro">{erroArea}</ErroCampo>}
        {v.junto?.area}
      </div>
      {contador("pessoas")}
      {contador("vagas")}
    </div>
  );
}
