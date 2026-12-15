"use client";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";
import { useBarraDoPapel } from "@/components/layout/use-barra-do-papel";
import { minhaReputacaoPorModo } from "@/lib/data/reputacao-do-modo-actions";
import { ETIQUETA_DO_MODO, reputacaoDoModo, type FatosDaReputacao, type ModoDaReputacao, type NumeroDaReputacao } from "@/lib/perfil/reputacao-do-modo";

/*
  E1487, emenda variante A — o trio, pontos 1 e 2. O modo ativo é o MESMO do menu (o papel da barra, useBarraDoPapel):
  a etiqueta do Perfil e o espelho nunca dizem um modo e o menu outro.
*/

/** O modo ativo do Perfil: o papel da barra (o mesmo do seletor do menu); sem ele, morador. */
export function useModoDoPerfil(): ModoDaReputacao {
  return useBarraDoPapel("tenant", false).papel ?? "morador";
}

/** A etiqueta informativa do modo ativo, junto ao título do Perfil. Só informa: a troca é no menu. */
export function EtiquetaDoModo() {
  const modo = useModoDoPerfil();
  return (
    <p className="mb-1 text-sm font-semibold text-forest" data-testid="perfil-etiqueta-modo" data-modo={modo}>
      {ETIQUETA_DO_MODO[modo]}
    </p>
  );
}

/** Os fatos da reputação (uma leitura por montagem). undefined = a ler; null = falhou (nada aparece). */
function useFatosDaReputacao(): FatosDaReputacao | null | undefined {
  const [f, setF] = useState<FatosDaReputacao | null | undefined>(undefined);
  useEffect(() => {
    let vivo = true;
    minhaReputacaoPorModo()
      .then((r) => vivo && setF(r))
      .catch(() => vivo && setF(null));
    return () => {
      vivo = false;
    };
  }, []);
  return f;
}

function NumeroComDetalhe({ n }: { n: NumeroDaReputacao }) {
  const [aberto, setAberto] = useState(false);
  if (!n.detalhe) return <span data-testid={`reputacao-${n.id}`}>{n.texto}</span>;
  return (
    <span className="inline-flex flex-col items-end">
      <button
        type="button"
        aria-expanded={aberto}
        onClick={() => setAberto((a) => !a)}
        className="min-h-11 font-semibold text-ink underline decoration-dotted underline-offset-4 hover:text-forest"
        data-testid={`reputacao-${n.id}`}
      >
        {n.texto}
      </button>
      {aberto && (
        <span className="text-sm font-normal text-muted" data-testid={`reputacao-${n.id}-detalhe`}>
          {n.detalhe}
        </span>
      )}
    </span>
  );
}

/**
 * As linhas do espelho que seguem o modo ativo: os números (só com estadias concluídas), as avaliações recebidas nesse
 * papel e os selos verdadeiros. Enquanto lê, ou se a leitura falhar, nenhuma destas linhas aparece.
 */
export function LinhasDaReputacao() {
  const modo = useModoDoPerfil();
  const fatos = useFatosDaReputacao();
  if (!fatos) return null;
  const r = reputacaoDoModo(modo, fatos);
  return (
    <>
      {r.numeros.length > 0 && (
        <div className="flex justify-between gap-4 py-3" data-testid="reputacao-numeros" data-modo={modo}>
          <dt className="text-muted">Na Viva</dt>
          <dd className="flex flex-col items-end gap-1 text-right font-semibold text-ink">
            {r.numeros.map((n) => (
              <NumeroComDetalhe key={n.id} n={n} />
            ))}
          </dd>
        </div>
      )}
      {r.avaliacoes && (
        <div className="flex justify-between gap-4 py-3" data-testid="reputacao-avaliacoes">
          <dt className="text-muted">Avaliações recebidas</dt>
          <dd className="flex items-center gap-1 font-semibold text-ink">
            <Star className="h-4 w-4" aria-hidden /> {r.avaliacoes.media.toLocaleString("pt-BR")} · {r.avaliacoes.n}
          </dd>
        </div>
      )}
      {r.selos.length > 0 && (
        <div className="flex justify-between gap-4 py-3" data-testid="reputacao-selos">
          <dt className="text-muted">Selos</dt>
          <dd className="text-right font-semibold text-ink">{r.selos.join(" · ")}</dd>
        </div>
      )}
    </>
  );
}
