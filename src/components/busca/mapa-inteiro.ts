import { useLayoutEffect, useState } from "react";

/**
 * F4 (mockup busca-mapa-desktop): o mapa em tela inteira vai do seu topo até o fim da janela, com a margem da página
 * embaixo — o "Voltar à lista" e o zoom (cantos de baixo) ficam sempre à vista, sem rolar.
 */
export function alturaDoMapaInteiro(topo: number, janela: number, margem = 24, minimo = 320): number {
  return Math.max(minimo, Math.round(janela - topo - margem));
}

/**
 * Mede a altura do mapa em tela inteira (só com ela ativa): ao aparecer (ResizeObserver) e ao mudar a janela.
 * Devolve o ref (callback) do painel do mapa e a altura em px (null sem a tela inteira).
 */
export function useAlturaMapaInteiro(ativo: boolean): [(el: HTMLDivElement | null) => void, number | null] {
  const [painel, setPainel] = useState<HTMLDivElement | null>(null);
  const [altura, setAltura] = useState<number | null>(null);
  useLayoutEffect(() => {
    if (!ativo || !painel) return;
    const medir = () => setAltura(alturaDoMapaInteiro(painel.getBoundingClientRect().top + window.scrollY, window.innerHeight));
    const ro = new ResizeObserver(medir);
    ro.observe(painel);
    window.addEventListener("resize", medir);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", medir);
    };
  }, [ativo, painel]);
  return [setPainel, ativo ? altura : null];
}
