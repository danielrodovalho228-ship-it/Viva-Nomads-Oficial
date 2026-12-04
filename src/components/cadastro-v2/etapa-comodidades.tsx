"use client";

import { useState } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import { AMENITY_GROUPS } from "@/lib/amenities";
import { ITENS_CONFORTO } from "@/config/conforto-minimo";
import { TIPOS_CAMA } from "@/lib/ficha-dentro/ficha-dentro";
import type { Estado, TipoCamaEnsaio } from "@/lib/prototipos/cadastro/fixtures";
import { COMODIDADES, ERRO_GUARDAR } from "@/lib/prototipos/cadastro/textos";
import { Contador, ErroCampo } from "./campos";
import { useRascunhoVivo } from "./rascunho-vivo";

const rotuloCama = (t: TipoCamaEnsaio) => {
  const r = TIPOS_CAMA.find((x) => x.valor === t)?.rotulo ?? t;
  return t === "beliche" || t === "sofa_cama" ? r.charAt(0).toUpperCase() + r.slice(1) : `Cama de ${r}`;
};

/**
 * Passo 5 — Comodidades, em três partes (E1325, a especificação passa a ser o conteúdo do passo 5 do protótipo):
 * 5.1 Quartos e camas: contadores só para os quartos declarados no Passo 4, e "Adicionar outra cama" (acabam os 12
 *     contadores fixos); 5.2 O padrão mínimo: os 12 itens numa lista de verificar, todos por marcar, com a frase do
 *     coordenador; 5.3 Extras: opcionais, por categoria e fechados, com "Pular". Nada nasce marcado.
 */
export function EtapaComodidades({ parte, estado, erro }: { parte: 1 | 2 | 3; estado: Estado; erro: string | null }) {
  if (parte === 1) return <QuartosECamas erro={erro} />;
  const erroGuardar = estado === "erro" ? ERRO_GUARDAR : null;
  if (parte === 2) return <PadraoMinimo erro={erroGuardar} />;
  return <Extras erro={erroGuardar} />;
}

function QuartosECamas({ erro }: { erro: string | null }) {
  const { r } = useRascunhoVivo();
  const [camas, setCamas] = useState(() => Array.from({ length: r.quartos }, (_, i) => r.camas[i] ?? []));
  if (r.quartos === 0) return <p className="rounded-lg border border-line bg-white p-4 text-sm text-ink">{COMODIDADES.semQuartos}</p>;
  return (
    <ol className="grid gap-4">
      {camas.map((lista, q) => {
        const vazio = lista.reduce((s, c) => s + c.qtd, 0) === 0;
        const erroAqui = erro && vazio ? erro : null;
        return (
          <li key={q} className={cn("rounded-lg border bg-white p-4", erroAqui ? "border-red-700" : "border-line")} data-testid={`v2-quarto-${q + 1}`}>
            <p className="text-base font-semibold text-ink">{COMODIDADES.quarto(q + 1)}</p>
            {lista.length > 0 && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                {lista.map((c, k) => (
                  <Contador
                    semCaixa
                    key={k}
                    id={`q${q + 1}-cama-${k}`}
                    rotulo={rotuloCama(c.tipo)}
                    valor={c.qtd}
                    aoMudar={(n) => setCamas((a) => a.map((l, i) => (i === q ? l.map((x, j) => (j === k ? { ...x, qtd: n } : x)) : l)))}
                  />
                ))}
              </div>
            )}
            <button
              type="button"
              onClick={() => setCamas((a) => a.map((l, i) => (i === q ? [...l, { tipo: "solteiro" as const, qtd: 1 }] : l)))}
              className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-forest active:text-forest-700"
              data-testid={`v2-adicionar-cama-${q + 1}`}
            >
              <Plus className="h-4 w-4" aria-hidden /> {COMODIDADES.adicionarCama}
            </button>
            {erroAqui && <ErroCampo id={`q${q + 1}-erro`}>{erroAqui}</ErroCampo>}
          </li>
        );
      })}
    </ol>
  );
}

function PadraoMinimo({ erro }: { erro: string | null }) {
  const { r } = useRascunhoVivo();
  const [marcados, setMarcados] = useState(() => new Set(r.padraoMinimo));
  return (
    <div>
      <p className="text-sm text-ink">{COMODIDADES.exigidos}</p>
      <ul className="mt-3 divide-y divide-line rounded-lg border border-line bg-white">
        {ITENS_CONFORTO.map((i) => {
          const marcado = marcados.has(i.chave);
          return (
            <li key={i.chave}>
              <label className="flex min-h-14 cursor-pointer items-start gap-3 px-4 py-3" data-testid={`v2-padrao-${i.chave}`}>
                <input
                  type="checkbox"
                  checked={marcado}
                  onChange={() => setMarcados((s) => {
                    const n = new Set(s);
                    if (n.has(i.chave)) n.delete(i.chave);
                    else n.add(i.chave);
                    return n;
                  })}
                  className="mt-1 h-6 w-6 shrink-0 accent-forest"
                />
                <span>
                  <span className="block text-base text-ink">{i.rotulo}</span>
                  <span className="block text-sm text-muted">{i.criterio}</span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
      {erro && <ErroCampo id="padrao-erro">{erro}</ErroCampo>}
    </div>
  );
}

function Extras({ erro }: { erro: string | null }) {
  const { r } = useRascunhoVivo();
  const escolhidos = new Set(r.extras);
  return (
    <div>
      <p className="text-sm text-muted">{COMODIDADES.extrasAjuda}</p>
      <div className="mt-3 divide-y divide-line rounded-lg border border-line bg-white">
        {AMENITY_GROUPS.map((g) => {
          const n = g.items.filter((i) => escolhidos.has(i.label)).length;
          return (
            <details key={g.category} className="group px-4" data-testid={`v2-extras-${g.category}`}>
              <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 text-base font-semibold text-ink">
                <span>
                  {g.label}
                  {n > 0 && <span className="ml-2 text-sm font-normal text-muted">{n} {n === 1 ? "escolhido" : "escolhidos"}</span>}
                </span>
                <ChevronDown className="h-4 w-4 shrink-0 text-ink group-open:rotate-180" aria-hidden />
              </summary>
              <ul className="grid gap-2 pb-4 sm:grid-cols-2">
                {g.items.map((i) => (
                  <li key={i.key}>
                    <label className="flex min-h-11 items-center gap-3 text-sm text-ink">
                      <input type="checkbox" defaultChecked={escolhidos.has(i.label)} className="h-6 w-6 accent-forest" />
                      {i.label}
                    </label>
                  </li>
                ))}
              </ul>
            </details>
          );
        })}
      </div>
      {erro && <ErroCampo id="extras-erro">{erro}</ErroCampo>}
    </div>
  );
}
