"use client";

import { useState } from "react";
import Image from "next/image";
import { ImageOff } from "lucide-react";
import { BRAND_BLUR } from "@/lib/media";
import { cn } from "@/lib/utils";
import { proximaTentativa, ROTULO_FOTO_INDISPONIVEL, type TentativaImagem } from "@/lib/fotos/tentativa-imagem";

/**
 * Imagem com tratamento de marca: enquadramento padronizado, blur placeholder
 * (sem CLS) e leve duotone azul para unificar a fotografia. Usa next/image.
 * E323: se a imagem falhar, tenta de novo direto da origem (sem o otimizador) e, se falhar outra vez, mostra
 * "Foto indisponível" — nunca o quadro em branco.
 */
export function BrandImage({
  src,
  alt,
  className,
  priority = false,
  carregarJa = false,
  sizes = "100vw",
  treat = true,
  rounded: raio = "rounded-xl",
  fit = "object-cover",
  substituto,
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
  /** E1339: pedir já (`loading="eager"`), sem a prioridade alta da capa — a foto que o deslize vai trazer a seguir. */
  carregarJa?: boolean;
  sizes?: string;
  treat?: boolean;
  rounded?: string;
  /** Classe de ajuste da foto: "object-contain" mostra inteira, sem cortar. */
  fit?: string;
  /**
   * E1467 (cura da ronda de produção, 12/12): o que desenhar quando a foto não abre, por cima do aviso — o cartão de Meus
   * imóveis passa o desenho da Viva, para nunca ficar o bloco cinzento cru.
   */
  substituto?: React.ReactNode;
}) {
  // A tentativa vale para ESTA foto: trocar o src recomeça do otimizado.
  const [estado, setEstado] = useState<{ src: string; tentativa: TentativaImagem }>({ src, tentativa: "otimizada" });
  const tentativa = estado.src === src ? estado.tentativa : "otimizada";
  // E698: enquanto a foto baixa, o quadro "respira" (brilho leve, só com movimento permitido) — não parece buraco quebrado.
  const [carregadaSrc, setCarregadaSrc] = useState<string | null>(null);
  const carregada = carregadaSrc === src;
  return (
    // E640 (a): proteção LEVE das fotos públicas — sem clique-direito e sem arrastar. Não promete (nem tenta) bloquear print.
    <div className={cn("relative select-none overflow-hidden bg-surface-2", !carregada && tentativa !== "falhou" && "motion-safe:animate-pulse", raio, className)} data-foto-estado={tentativa === "falhou" ? "falhou" : carregada ? "pronta" : "carregando"} onContextMenu={(e) => e.preventDefault()} onDragStart={(e) => e.preventDefault()}>
      {tentativa === "falhou" ? (
        <div className={cn("absolute inset-0 flex flex-col items-center justify-center gap-1 text-muted", substituto && "bg-white")} role="img" aria-label={alt || ROTULO_FOTO_INDISPONIVEL} data-testid="foto-indisponivel">
          {substituto ?? <ImageOff className="h-6 w-6" aria-hidden />}
          <span className="text-xs">{ROTULO_FOTO_INDISPONIVEL}</span>
        </div>
      ) : (
        <Image
          key={tentativa}
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          // E259 (10): no Next 16 o `priority` foi descontinuado; a forma indicada para a foto da primeira pintura é
          // carregar já e com prioridade alta de rede.
          {...(priority ? { loading: "eager" as const, fetchPriority: "high" as const } : carregarJa ? { loading: "eager" as const } : {})}
          placeholder="blur"
          blurDataURL={BRAND_BLUR}
          className={fit}
          unoptimized={tentativa === "direta"}
          draggable={false}
          data-tentativa={tentativa}
          onLoad={() => setCarregadaSrc(src)}
          onError={() => setEstado({ src, tentativa: proximaTentativa(tentativa) })}
        />
      )}
      {treat && tentativa !== "falhou" && (
        <div className="pointer-events-none absolute inset-0 bg-night/20" />
      )}
    </div>
  );
}
