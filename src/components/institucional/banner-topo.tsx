import Image from "next/image";
import { BRAND_BLUR } from "@/lib/media";
import { cn } from "@/lib/utils";

/**
 * Banner de topo das páginas institucionais (ordem 5a4b9146): LARGURA TOTAL,
 * foto de fundo, degradê escuro para o texto branco ficar sempre legível,
 * título (h1), subtítulo e ações. Um só padrão para todas as páginas.
 */
export function BannerTopo({
  foto,
  alt,
  eyebrow,
  titulo,
  subtitulo,
  children,
  alinhamento = "esquerda",
  className,
  posicaoFoto,
  coluna,
  mosaico,
  testid = "banner-topo",
}: {
  foto: string;
  alt: string;
  eyebrow?: string;
  titulo: React.ReactNode;
  subtitulo?: React.ReactNode;
  /** Botões/links de ação. */
  children?: React.ReactNode;
  alinhamento?: "esquerda" | "centro";
  className?: string;
  /** Enquadramento da foto (object-position), ex.: "50% 25%" para não cortar cabeças. */
  posicaoFoto?: string;
  /** Largura da coluna do conteúdo da página abaixo (ex.: "max-w-5xl"): o título se alinha a ela, não à borda. */
  coluna?: string;
  /** E285: mosaico de fotos (lado a lado, mesma altura) no lugar da foto única. As fotos são decorativas (alt vazio). */
  mosaico?: readonly string[];
  /** Marca de teste da seção (padrão: banner-topo). */
  testid?: string;
}) {
  const centro = alinhamento === "centro";
  return (
    <section data-testid={testid} className={cn("relative isolate overflow-hidden bg-night text-white", className)}>
      {mosaico?.length ? (
        <div className="absolute inset-0 -z-10 grid" style={{ gridTemplateColumns: `repeat(${mosaico.length}, minmax(0, 1fr))` }} aria-hidden>
          {mosaico.map((src) => (
            <div key={src} className="relative">
              <Image src={src} alt="" fill priority sizes={`${Math.ceil(100 / mosaico.length)}vw`} placeholder="blur" blurDataURL={BRAND_BLUR} className="object-cover" />
            </div>
          ))}
        </div>
      ) : (
        <Image src={foto} alt={alt} fill priority sizes="100vw" placeholder="blur" blurDataURL={BRAND_BLUR} className="-z-10 object-cover" style={posicaoFoto ? { objectPosition: posicaoFoto } : undefined} />
      )}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0 -z-10",
          centro ? "bg-night/60" : "bg-night/65"
        )}
      />
      <div className={cn("container-page flex min-h-[22rem] flex-col justify-center py-16 md:min-h-[26rem] md:py-16", centro && "items-center text-center")}>
        <div className={cn(coluna && cn("mx-auto w-full", coluna))} data-testid="banner-topo-coluna">
          {/* E732: o rótulo verde sobre a foto tinha 3,60:1 (o fundo é a foto). Sobre uma pastilha escura (night/80) o contraste passa de 7:1
              em qualquer foto, e o verde da marca fica. */}
          {eyebrow && (
            <p className="inline-block rounded-full bg-night/80 px-3 py-1 text-sm font-semibold text-white/90" data-testid="banner-topo-eyebrow">
              {eyebrow}
            </p>
          )}
          <h1 className={cn("mt-3 max-w-3xl font-title text-[28px] font-semibold leading-tight md:text-[40px] bg-gradient-to-r from-white to-lime-300 bg-clip-text text-transparent", centro && "mx-auto")}>{titulo}</h1>
          {subtitulo && <div className={cn("mt-4 max-w-2xl text-lg text-white/85", centro && "mx-auto")}>{subtitulo}</div>}
          {children && <div className={cn("mt-8 flex flex-wrap gap-3", centro && "justify-center")}>{children}</div>}
        </div>
      </div>
    </section>
  );
}
