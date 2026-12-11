"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MapPin } from "lucide-react";
import { sugestoesDeCidade } from "@/lib/busca/cidades-da-busca";
import { abertoAposTecla } from "@/lib/busca/sugestoes-teclado";
import { cn } from "@/lib/utils";

/**
 * E1397 (à FF, referencia-ff-busca-inicial/-folha): "Para onde você vai?" — digita, aparece a cidade ("Uberlândia, MG"),
 * toca, pronto. Combobox com a lista própria (o <datalist> some no Safari do iPhone). Setas e Enter escolhem; Esc fecha.
 * `onEscolher` recebe o rótulo tocado; quem usa decide (a home navega, a folha guarda no rascunho).
 */
export function CampoCidade({
  id,
  value,
  onChange,
  onEscolher,
  placeholder = "Digite a cidade",
  className,
  inputClassName,
  semIcone = false,
}: {
  id: string;
  value: string;
  onChange: (v: string) => void;
  onEscolher: (rotulo: string) => void;
  placeholder?: string;
  className?: string;
  inputClassName?: string;
  semIcone?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [destaque, setDestaque] = useState(0);
  const caixa = useRef<HTMLDivElement>(null);
  const idLista = useId();
  const opcoes = aberto ? sugestoesDeCidade(value) : [];

  useEffect(() => {
    const fora = (e: MouseEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, []);

  const escolher = (r: string) => {
    onChange(r);
    setAberto(false);
    onEscolher(r);
  };

  return (
    <div ref={caixa} className="relative">
      <div className={cn("flex items-center gap-2", className)}>
        {!semIcone && <MapPin className="h-5 w-5 shrink-0 text-ink" aria-hidden />}
        <input
          id={id}
          role="combobox"
          aria-expanded={opcoes.length > 0}
          aria-controls={idLista}
          aria-autocomplete="list"
          aria-activedescendant={opcoes.length > 0 ? `${idLista}-${Math.min(destaque, opcoes.length - 1)}` : undefined}
          autoComplete="off"
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            onChange(e.target.value);
            setDestaque(0);
            setAberto(true);
          }}
          onFocus={() => setAberto(true)}
          onKeyDown={(e) => {
            setAberto((a) => abertoAposTecla(e.key, a));
            if (!opcoes.length) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setDestaque((d) => (d + 1) % opcoes.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setDestaque((d) => (d - 1 + opcoes.length) % opcoes.length);
            } else if (e.key === "Enter") {
              e.preventDefault();
              escolher(opcoes[Math.min(destaque, opcoes.length - 1)]);
            }
          }}
          className={cn("min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-muted", inputClassName)}
        />
      </div>
      <ul
        id={idLista}
        role="listbox"
        aria-label="Cidades"
        hidden={opcoes.length === 0}
        className="absolute left-0 top-full z-40 mt-1 w-full overflow-hidden rounded-xl border border-line bg-white py-1 text-left shadow-flutuante"
      >
        {opcoes.map((r, i) => (
          <li
            key={r}
            id={`${idLista}-${i}`}
            role="option"
            aria-selected={i === destaque}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => escolher(r)}
            className={cn("flex min-h-11 cursor-pointer items-center gap-2 px-4 text-base text-ink", i === destaque && "bg-surface-2")}
          >
            <MapPin className="h-4 w-4 shrink-0 text-muted" aria-hidden />
            {r}
          </li>
        ))}
      </ul>
    </div>
  );
}
