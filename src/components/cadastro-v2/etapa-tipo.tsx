"use client";

import type { ReactNode } from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { TEXTO_IDENTIDADE } from "@/lib/prototipos/cadastro/textos";
import { ErroCampo } from "./campos";

/** `alt`: a descrição neutra da foto (E271, "Foto de uma casa"); na linha do Tipo a foto é decorativa (alt=""). */
export type TipoDaVista = { valor: string; rotulo: string; alt: string; foto: string };

/**
 * E1328 (Cadastro v2, etapa D, Passo 1) — o Tipo como vista CONTROLADA, a mesma no protótipo e no assistente real:
 * linhas grandes, cada uma com uma foto real do acervo e o nome do tipo (nada de ícone num quadrado); nada escolhido de
 * início (W-3); o escolhido com o contorno e o visto; o erro junto da lista; e, no fim do bloco, a linha da identidade
 * opcional com o estado dela. `aviso` (só no real): a sugestão pelas fotos, acima da lista, quando houver.
 */
export function TipoVista(p: {
  tipos: readonly TipoDaVista[];
  escolhido: string | null;
  aoEscolher: (valor: string) => void;
  erro: string | null;
  /** O estado da identidade, já em palavras ("Identidade não enviada"). */
  identidade: string;
  aviso?: ReactNode;
}) {
  return (
    <div>
      {p.aviso}
      <fieldset aria-describedby={p.erro ? "tipo-erro" : undefined}>
        <legend className="sr-only">Tipo do imóvel</legend>
        <ul className="grid gap-2">
          {p.tipos.map((t) => {
            const escolhido = p.escolhido === t.valor;
            return (
              <li key={t.valor}>
                <label
                  className={cn(
                    "flex min-h-20 cursor-pointer items-center gap-4 rounded-lg border bg-white p-2 pr-4",
                    escolhido ? "border-forest outline outline-forest" : p.erro ? "border-red-200" : "border-line hover:border-ink",
                  )}
                  data-testid={`v2-tipo-${t.valor}`}
                >
                  <input type="radio" name="tipo" value={t.valor} checked={escolhido} onChange={() => p.aoEscolher(t.valor)} className="sr-only" />
                  {/* A foto é decorativa (alt="", como no desenho aprovado): está dentro da label, e um alt entraria no nome do
                      rádio ("Foto de um loft Loft"); o nome do tipo, ao lado, já o diz. */}
                  {/* eslint-disable-next-line @next/next/no-img-element -- foto do acervo da casa (a mesma do desenho aprovado) */}
                  <img src={t.foto} alt="" className="h-16 w-24 shrink-0 rounded-lg object-cover" />
                  <span className="flex-1 text-base font-semibold text-ink">{t.rotulo}</span>
                  {escolhido && <Check className="h-5 w-5 shrink-0 text-forest" aria-hidden />}
                </label>
              </li>
            );
          })}
        </ul>
      </fieldset>
      {p.erro && <ErroCampo id="tipo-erro">{p.erro}</ErroCampo>}
      <p className="mt-6 text-sm text-muted" data-testid="v2-identidade-passo1">
        {TEXTO_IDENTIDADE} <span className="font-semibold text-ink">{p.identidade}.</span>
      </p>
    </div>
  );
}
