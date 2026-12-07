import { useEffect, useState } from "react";

/**
 * Mapa da /buscar (F6, 06/12): a página conta como vista quando já foi vista ou quando a aba não está escondida.
 * Depois de vista, continua contando: esconder a aba não desmonta o mapa já montado.
 */
export function jaVista(anterior: boolean, escondida: boolean): boolean {
  return anterior || !escondida;
}

/**
 * `true` a partir da 1ª vez que a aba está à vista. Nasce `false` (igual no servidor e no navegador); aberta numa aba
 * escondida, espera o `visibilitychange` — o mapa (e o módulo dele) só é pedido quando a pessoa vê a página.
 */
export function usePaginaJaVista(): boolean {
  const [vista, setVista] = useState(false);
  useEffect(() => {
    if (vista) return;
    const atualizar = () => setVista((v) => jaVista(v, document.hidden));
    atualizar();
    document.addEventListener("visibilitychange", atualizar);
    return () => document.removeEventListener("visibilitychange", atualizar);
  }, [vista]);
  return vista;
}
