"use client";

import { useEffect, useState } from "react";
import { useBarraDoPapel } from "@/components/layout/use-barra-do-papel";
import { minhaReputacaoPorModo } from "@/lib/data/reputacao-do-modo-actions";
import { ETIQUETA_DO_MODO, reputacaoDoModo, type FatosDaReputacao, type ModoDaReputacao } from "@/lib/perfil/reputacao-do-modo";
import { ComExplicacao } from "@/components/confianca/com-explicacao";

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

/**
 * A lista única de números do cartão "Seu perfil público" (DP-1, opção A — decisão do coordenador, 16/12): a do papel
 * do MODO ATIVO (o mesmo do seletor do menu). A troca de modo muda estes números na hora, sem recarregar: o modo vem de
 * useModoDoPerfil (o papel da barra) e os fatos dos dois papéis já estão lidos. Textos, soma e regras: só os da fonte
 * única (numeros-de-confianca.ts; FU-1/FU-2). Sem nada para contar, só a frase fechada do arranque a frio DO PAPEL
 * (a do avaliador no modo Avaliador; decisão do coordenador, 16/12).
 * Enquanto lê, ou se a leitura falhar, nada aparece (nunca um zero).
 */
export function NumerosDoModo() {
  const modo = useModoDoPerfil();
  const fatos = useFatosDaReputacao();
  if (!fatos) return null;
  const r = reputacaoDoModo(modo, fatos);
  // Item 54: a contagem de imóveis do dono está no cabeçalho do cartão (FatosDoEspelho, com o texto da página pública);
  // aqui sairia uma segunda vez, com outra frase ("imóveis ativos").
  const numeros = r.numeros.filter((n) => n.id !== "imoveis");
  if (numeros.length > 0)
    return (
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-ink" data-testid="perfil-numeros" data-modo={modo}>
        {numeros.map((n) => (
          <li key={n.id} data-numero={n.id}>
            <ComExplicacao frase={n.detalhe} testid="numero-explicado">
              {n.texto}
            </ComExplicacao>
          </li>
        ))}
      </ul>
    );
  if (r.arranque)
    return (
      <p className="mt-4 text-sm text-muted" data-testid="perfil-numeros-arranque" data-modo={modo}>
        {r.arranque}
      </p>
    );
  return null;
}
