"use client";

import { useState } from "react";
import Image from "next/image";
import { Check, ImageIcon, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { DICAS_FOTO, PARES_EXEMPLO, ROTA_FOTOGRAFOS } from "@/lib/fotos/guia";
import { hrefDaPorta } from "@/lib/parceiros/portas-servicos";
import { NO_CELULAR } from "@/lib/fotos/sizes-no-celular";

/**
 * Desempenho, resto da parte 3 (dívida da t9609, 17/12): o exemplo passa pelo otimizador com o `sizes` da coluna. Antes
 * era o arquivo de 1200 px inteiro para uma foto de 354 px no celular. No computador, duas colunas de até 360 px.
 */
const SIZES_EXEMPLO = `(min-width: 640px) 360px, ${NO_CELULAR.guiaFotos}`;

function Exemplo({ src, ambiente, bom }: { src: string; ambiente: string; bom: boolean }) {
  const [falhou, setFalhou] = useState(false);
  const Icone = bom ? Check : X;
  return (
    <figure className={cn("overflow-hidden rounded-xl border-2", bom ? "border-green-600" : "border-red-600")}>
      <div className="relative aspect-[4/3] bg-sage-100">
        {falhou ? (
          <div className="flex h-full flex-col items-center justify-center gap-1 text-sage">
            <ImageIcon className="h-6 w-6" aria-hidden />
            <span className="px-3 text-center text-xs">Exemplo em breve</span>
          </div>
        ) : (
          // Arquivo estático opcional: se não abre, onError mostra o "Exemplo em breve".
          <Image
            src={src}
            alt={`${ambiente}: exemplo ${bom ? "bom, organizado e iluminado" : "ruim, bagunçado e escuro"}`}
            fill
            sizes={SIZES_EXEMPLO}
            onError={() => setFalhou(true)}
            className="object-cover"
          />
        )}
      </div>
      <figcaption className={cn("flex items-center gap-2 px-3 py-2 text-sm font-semibold", bom ? "bg-green-50 text-green-800" : "bg-red-50 text-red-800")}>
        <Icone className="h-4 w-4" aria-hidden />
        {bom ? "Assim" : "Evite"}
      </figcaption>
    </figure>
  );
}

/**
 * Guia "Como tirar boas fotos": pares Evite × Assim (empilhados no celular) e dicas curtas.
 * nivelTitulo (02/11): na página /guia-fotos os ambientes ficam sob um h2 (h3); no cadastro, direto sob o h1 da etapa — lá
 * entram como h2, para a hierarquia de títulos não pular um nível.
 */
export function GuiaFotos({ comCta = true, nivelTitulo = 3 }: { comCta?: boolean; nivelTitulo?: 2 | 3 }) {
  const fotografos = hrefDaPorta(ROTA_FOTOGRAFOS);
  const Titulo = nivelTitulo === 2 ? "h2" : "h3";
  return (
    <div className="space-y-6">
      {PARES_EXEMPLO.map((p) => (
        <section key={p.ambiente} aria-labelledby={`guia-${p.ambiente}`}>
          <Titulo id={`guia-${p.ambiente}`} className="mb-2 font-display text-lg font-semibold text-ink">{p.ambiente}</Titulo>
          <div className="grid gap-3 sm:grid-cols-2">
            <Exemplo src={p.ruim} ambiente={p.ambiente} bom={false} />
            <Exemplo src={p.bom} ambiente={p.ambiente} bom />
          </div>
        </section>
      ))}
      <section aria-labelledby="guia-dicas">
        <Titulo id="guia-dicas" className="mb-2 font-display text-lg font-semibold text-ink">Dicas rápidas</Titulo>
        <ol className="list-decimal space-y-2 pl-4 text-sm text-ink/80">
          {DICAS_FOTO.map((d) => <li key={d}>{d}</li>)}
        </ol>
      </section>
      {/* E1368 (portas internas): a página dos fotógrafos escondida pela flag → sem a linha. */}
      {comCta && fotografos && (
        <p className="text-sm">
          Prefere um profissional?{" "}
          <a href={fotografos} className="font-medium text-forest underline">Ver fotógrafos parceiros</a>
        </p>
      )}
    </div>
  );
}
