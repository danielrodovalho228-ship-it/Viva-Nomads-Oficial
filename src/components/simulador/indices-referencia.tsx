"use client";

import { useEffect, useState } from "react";
import { rotuloIndice, type ChaveIndice, type Indice } from "@/lib/indices/bcb";

/**
 * E1362 — os índices de referência do simulador, lidos do Banco Central por /api/indices. Cada linha é o rótulo inteiro
 * (valor + data da série + fonte); nunca o valor solto. O CDI só entra na conta quando o dono clica em "Usar o CDI".
 * Se a leitura falhar, o painel diz que o índice não está disponível agora e o campo segue à mão: a tela não quebra.
 */
export function IndicesReferencia({ onUsarCdi }: { onUsarCdi: (cdi: Indice) => void }) {
  const [estado, setEstado] = useState<{ indices: Indice[]; faltando: ChaveIndice[] } | "lendo" | "falhou">("lendo");

  useEffect(() => {
    let vivo = true;
    fetch("/api/indices")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
      .then((c: { indices?: Indice[]; faltando?: ChaveIndice[] }) => {
        if (vivo) setEstado({ indices: Array.isArray(c.indices) ? c.indices : [], faltando: Array.isArray(c.faltando) ? c.faltando : [] });
      })
      .catch(() => vivo && setEstado("falhou"));
    return () => {
      vivo = false;
    };
  }, []);

  if (estado === "lendo") return <p className="mt-2 text-xs text-muted" data-testid="indices-lendo">Lendo os índices do Banco Central…</p>;
  const indices = estado === "falhou" ? [] : estado.indices;
  const cdi = indices.find((i) => i.chave === "cdi");

  return (
    <div className="mt-2 rounded-lg border border-sage-200 bg-white p-3 text-xs text-muted" data-testid="indices-referencia">
      {indices.length > 0 && (
        <ul className="space-y-1">
          {indices.map((i) => (
            <li key={i.chave} data-testid={`indice-${i.chave}`}>
              {rotuloIndice(i)}
            </li>
          ))}
        </ul>
      )}
      {!cdi && <p data-testid="indices-indisponivel">O CDI do Banco Central não está disponível agora. Digite o rendimento à mão, se quiser comparar.</p>}
      {cdi && (
        <button type="button" className="mt-2 font-medium text-ink underline" data-testid="usar-cdi" onClick={() => onUsarCdi(cdi)}>
          Usar o CDI no rendimento
        </button>
      )}
    </div>
  );
}
