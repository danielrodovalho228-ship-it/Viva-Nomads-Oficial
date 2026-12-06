"use client";

import { useEffect, useState } from "react";
import { BrandImage } from "@/components/brand-image";

/*
  H17, mordida da Pista 3 (05/12): a foto do "Publicamos para você" estava escondida no celular com tamanho zero (hidden
  md:block) — o <img> existia, nunca carregava, e a t112 dava "não carregou". Agora a foto NÃO se renderiza no celular: o
  espaço da foto fica (escondido abaixo de md, para não deslocar a faixa no computador) e o <img> só entra depois de o
  navegador confirmar a largura de computador (matchMedia, o mesmo caminho do hero-video-bg). No servidor e no 1.º desenho,
  nenhum <img>.
*/
export const LARGURA_DA_FOTO = "(min-width: 768px)";

export function FotoSoNoComputador({ src, alt, sizes, className, testid }: { src: string; alt: string; sizes: string; className?: string; testid?: string }) {
  const [computador, setComputador] = useState(false);
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia(LARGURA_DA_FOTO);
    const atualizar = () => setComputador(mq.matches);
    const id = requestAnimationFrame(atualizar);
    mq.addEventListener("change", atualizar);
    return () => {
      cancelAnimationFrame(id);
      mq.removeEventListener("change", atualizar);
    };
  }, []);
  return (
    <div className={className} data-testid={testid} data-foto-desenhada={computador ? "sim" : "nao"}>
      {computador && <BrandImage src={src} alt={alt} rounded="rounded-none" sizes={sizes} className="h-full min-h-56 w-full" />}
    </div>
  );
}
