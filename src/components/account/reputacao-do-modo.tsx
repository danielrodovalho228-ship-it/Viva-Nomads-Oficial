"use client";

import { useEffect, useState } from "react";
import { useBarraDoPapel, useMundoDaCasca } from "@/components/layout/use-barra-do-papel";
import { useContaDoMenuDaCasca } from "@/components/menu-unico/conta-do-menu-da-casca";
import { modoDoMenu } from "@/lib/menu-unico/menu-unico";
import { minhaReputacaoPorModo } from "@/lib/data/reputacao-do-modo-actions";
import { ETIQUETA_DO_MODO, reputacaoDoModo, type FatosDaReputacao, type ModoDaReputacao } from "@/lib/perfil/reputacao-do-modo";
import { ARRANQUE_A_FRIO } from "@/lib/perfil/numeros-de-confianca";
import { ComExplicacao } from "@/components/confianca/com-explicacao";

/*
  E1487, emenda variante A — o trio, pontos 1 e 2. O modo ativo é o MESMO do menu (o papel da barra, useBarraDoPapel):
  a etiqueta do Perfil e o espelho nunca dizem um modo e o menu outro.
*/

/**
 * O modo ativo do Perfil: o MESMO valor que o seletor do menu mostra (decisão do coordenador, 16/12). O seletor mostra
 * modoDoMenu da conta da casca com o papel da barra (o world da casca, useMundoDaCasca): sem imóvel, o modo
 * "proprietario" mostra-se como morador; sem aprovação de avaliador, o "parceiro" também (MU-1, Pista 4). A etiqueta, os
 * números e a frase do arranque a frio leem só isto: nada do papel guardado no perfil nem de outra fonte.
 */
export function useModoDoPerfil(): ModoDaReputacao {
  const papel = useBarraDoPapel(useMundoDaCasca(), false).papel ?? "morador";
  const conta = useContaDoMenuDaCasca();
  return conta ? modoDoMenu({ ...conta, modo: papel }) : papel;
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
 * única (numeros-de-confianca.ts; FU-1/FU-2). Sem estadias e sem avaliações, só a frase fechada do arranque a frio.
 * Enquanto lê, ou se a leitura falhar, nada aparece (nunca um zero).
 */
export function NumerosDoModo() {
  const modo = useModoDoPerfil();
  const fatos = useFatosDaReputacao();
  if (!fatos) return null;
  const r = reputacaoDoModo(modo, fatos);
  if (r.numeros.length > 0)
    return (
      <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold text-ink" data-testid="perfil-numeros" data-modo={modo}>
        {r.numeros.map((n) => (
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
        {ARRANQUE_A_FRIO}
      </p>
    );
  return null;
}
