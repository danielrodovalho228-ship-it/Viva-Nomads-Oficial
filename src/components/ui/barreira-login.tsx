import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/button";
import { TEXTOS_ISCA } from "@/lib/anuncio/isca";

/**
 * E1454 fatia 4 ("Deslogado: a isca", mockup aprovado): o que está atrás do login fica desfocado, fora da leitura do
 * leitor de ecrã (aria-hidden) e do toque (inert). Por baixo, o botão "Entrar…" (secundário: o primário da página é o
 * "Pedir para morar"), o resumo curto do que está atrás e "você volta exatamente aqui". A volta é sempre interna.
 */
export function BarreiraLogin({ href, titulo, resumo, children, testid }: { href: string; titulo: string; resumo: string; children: ReactNode; testid?: string }) {
  return (
    <div data-testid={testid ?? "barreira"}>
      <div data-testid="barreira-fechado" aria-hidden="true" inert className="pointer-events-none select-none opacity-50 blur-sm">
        {children}
      </div>
      <div className="mt-3 flex flex-col items-center text-center">
        <ButtonLink href={href} variant="secondary" size="sm" data-testid="barreira-entrar">
          {titulo}
        </ButtonLink>
        <p className="mt-2 text-sm text-ink" data-testid="barreira-resumo">
          {resumo}
        </p>
        <p className="mt-1 text-xs text-muted">{TEXTOS_ISCA.volta}</p>
      </div>
    </div>
  );
}
