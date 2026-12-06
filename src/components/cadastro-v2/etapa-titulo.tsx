"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { TITULO } from "@/lib/prototipos/cadastro/textos";
import { ErroCampo } from "./campos";

/**
 * E1328 (Cadastro v2, etapa D) — Passo 7, Título e descrição: a vista partilhada pelo protótipo aprovado e pelo
 * assistente real (como RegrasVista e DetalhesVista). O título e a descrição com o contador "N de MÁX", o erro da
 * descrição junto do campo e, quando há, a "Sugestão" de título com "Editar e usar" — nada mais no bloco. O que só o real
 * tem (a marca de sugerido, os avisos do título, o erro do título) entra junto do campo, só quando há o que dizer (W-1).
 */
export type TituloVistaProps = {
  titulo: string;
  aoTitulo: (v: string) => void;
  descricao: string;
  aoDescricao: (v: string) => void;
  /** O erro da descrição (a frase aprovada). */
  erro?: string | null;
  /** Só o real: o erro do título (o desenho não o tem). */
  erroTitulo?: string | null;
  /** A sugestão de título (null = nenhuma); "Editar e usar" chama aoUsar. */
  sugestao?: string | null;
  aoUsar?: () => void;
  juntoTitulo?: ReactNode;
  juntoDescricao?: ReactNode;
  testidTitulo?: string;
  testidDescricao?: string;
};

export function TituloVista(v: TituloVistaProps) {
  return (
    <div className="grid gap-6" data-testid="v2-titulo-descricao">
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="titulo" className="text-sm font-semibold text-ink">
            {TITULO.titulo}
          </label>
          <span className="text-xs text-muted">{TITULO.contador(v.titulo.length, TITULO.maxTitulo)}</span>
        </div>
        <input
          id="titulo"
          value={v.titulo}
          maxLength={TITULO.maxTitulo}
          onChange={(e) => v.aoTitulo(e.target.value)}
          aria-invalid={v.erroTitulo ? true : undefined}
          aria-describedby={v.erroTitulo ? "titulo-erro" : undefined}
          className={cn("mt-2 h-12 w-full rounded-lg border bg-white px-3 text-base text-ink", v.erroTitulo ? "border-red-700" : "border-line")}
          data-testid={v.testidTitulo ?? "v2-titulo"}
        />
        {v.erroTitulo && <ErroCampo id="titulo-erro">{v.erroTitulo}</ErroCampo>}
        {v.juntoTitulo}
      </div>
      <div>
        <div className="flex items-baseline justify-between gap-3">
          <label htmlFor="descricao" className="text-sm font-semibold text-ink">
            {TITULO.descricao}
          </label>
          <span className={cn("text-xs", v.erro ? "font-semibold text-red-700" : "text-muted")}>{TITULO.contador(v.descricao.length, TITULO.maxDescricao)}</span>
        </div>
        <textarea
          id="descricao"
          rows={5}
          value={v.descricao}
          maxLength={TITULO.maxDescricao}
          onChange={(e) => v.aoDescricao(e.target.value)}
          aria-invalid={v.erro ? true : undefined}
          aria-describedby={v.erro ? "descricao-erro" : undefined}
          className={cn("mt-2 w-full rounded-lg border bg-white px-3 py-3 text-base text-ink", v.erro ? "border-red-700" : "border-line")}
          data-testid={v.testidDescricao}
        />
        {v.erro && <ErroCampo id="descricao-erro">{v.erro}</ErroCampo>}
        {v.juntoDescricao}
      </div>
      {v.sugestao && (
        <section className="rounded-lg border border-dashed border-ink bg-white p-4" aria-labelledby="sugestao-titulo" data-testid="v2-sugestao-ia">
          <h2 id="sugestao-titulo" className="text-sm font-semibold text-ink">
            {TITULO.sugestao}
          </h2>
          <p className="mt-3 text-base text-ink" data-testid="v2-sugestao-texto">
            {v.sugestao}
          </p>
          <p className="mt-1 text-sm text-muted">{TITULO.sugestaoAjuda}</p>
          <button type="button" onClick={v.aoUsar} className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-4 active:text-forest-700" data-testid="v2-sugestao-usar">
            {TITULO.usar}
          </button>
        </section>
      )}
    </div>
  );
}
