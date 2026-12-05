import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, CircleAlert } from "lucide-react";
import { Logo } from "@/components/ui/logo";
import { Button, ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ETAPAS, TOTAL_ETAPAS, rotaDoPrototipo, type Estado, type RascunhoEnsaio } from "@/lib/prototipos/cadastro/fixtures";
import { RODAPE, passoDoTopo } from "@/lib/prototipos/cadastro/textos";
import { PreviaAnuncio } from "./previa-anuncio";
import { VerPrevia } from "./ver-previa";
import { ParaPublicarFalta } from "./para-publicar-falta";
import { RascunhoVivo } from "./rascunho-vivo";

/** A barra de progresso do rodapé, em passos fixos (sem estilo inline): o passo N de 10 enche N décimos. */
const LARGURA_PROGRESSO: Record<number, string> = {
  1: "w-1/10",
  2: "w-2/10",
  3: "w-3/10",
  4: "w-4/10",
  5: "w-5/10",
  6: "w-6/10",
  7: "w-7/10",
  8: "w-8/10",
  9: "w-9/10",
  10: "w-full",
};

/**
 * Cadastro v2 (E1328) — A MOLDURA, igual para os 10 passos (coordenador, 04/12, secção 2):
 * • no topo, uma barra compacta "3 de 10 · Endereço", com as etapas que têm pendências marcadas (W-2);
 * • no computador, duas colunas: o formulário à esquerda; à direita, a prévia do anúncio ao vivo, fixa;
 * • no telemóvel, uma coluna, com "Ver prévia" a abrir a prévia numa folha;
 * • no fundo, um rodapé fixo com "Voltar", "Continuar" e "Guardado há 2 s".
 * Uma pergunta por bloco, com rótulo real e, no máximo, uma linha de ajuda.
 */
export function Moldura(p: {
  n: number;
  estado: Estado;
  r: RascunhoEnsaio;
  pendencias: Record<number, string[]>;
  pergunta: string;
  ajuda?: string | null;
  /** Passo 5: "Comodidades · 1 de 3" por cima da pergunta. */
  subtitulo?: string | null;
  /** O "Continuar" (no Passo 5, a próxima parte). null = não há (Passo 10: o "Publicar" vive na revisão). */
  continuar: string | null;
  voltar: string | null;
  /** W-2: só o Endereço bloqueia o "Continuar" (as etapas seguintes precisam dele). */
  bloqueado?: boolean;
  /** Passo 10: o primário do rodapé é "Publicar anúncio", desligado, com o motivo escrito ao lado. */
  primarioFinal?: { rotulo: string; motivo: string | null } | null;
  children: ReactNode;
}) {
  const nome = ETAPAS[p.n - 1].nome;
  const minhas = p.pendencias[p.n] ?? [];
  return (
    <RascunhoVivo inicial={p.r}>
    <div className="relative min-h-screen bg-surface-2" data-testid="v2-moldura" data-etapa={p.n} data-estado={p.estado}>
      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-8">
          <Logo href={null} />
          <Link href="/dashboard/imoveis" className="inline-flex min-h-11 items-center text-sm font-semibold text-ink">
            Sair
          </Link>
        </div>
      </header>

      <nav aria-label="Passos do cadastro" className="border-b border-line bg-white" data-testid="v2-topo">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3 sm:px-8">
          <p className="text-sm font-semibold text-ink" data-testid="v2-topo-texto">
            {passoDoTopo(p.n, TOTAL_ETAPAS, nome)}
          </p>
          <ol className="flex flex-wrap gap-1">
            {ETAPAS.map((e) => {
              const falta = (p.pendencias[e.n] ?? []).length > 0;
              const atual = e.n === p.n;
              return (
                <li key={e.n}>
                  <Link
                    href={rotaDoPrototipo(e.n, p.estado)}
                    aria-current={atual ? "step" : undefined}
                    title={falta ? `${e.nome}: ${(p.pendencias[e.n] ?? []).join("; ")}` : e.nome}
                    data-testid={`v2-topo-passo-${e.n}`}
                    data-falta={falta ? "1" : undefined}
                    className={cn(
                      "inline-flex min-h-8 min-w-8 items-center justify-center gap-1 rounded-full border px-2 text-xs font-semibold",
                      atual && "border-forest bg-forest text-white",
                      !atual && falta && "border-amber-300 bg-amber-50 text-amber-900",
                      !atual && !falta && "border-line bg-white text-muted",
                    )}
                  >
                    {!atual && falta ? <CircleAlert className="h-3 w-3" aria-hidden /> : null}
                    {!atual && !falta && p.estado !== "vazio" && e.n < p.n ? <Check className="h-3 w-3" aria-hidden /> : null}
                    {e.n}
                    <span className="sr-only">. {e.nome}{falta ? " — falta algo para publicar" : ""}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </nav>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-8 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-12">
        <main className="min-w-0" data-testid="v2-formulario">
          {p.subtitulo && <p className="text-sm font-semibold text-forest">{p.subtitulo}</p>}
          <h1 className="mt-1 text-2xl font-semibold text-ink">{p.pergunta}</h1>
          {p.ajuda && <p className="mt-2 text-sm text-muted">{p.ajuda}</p>}
          <div className="mt-6">{p.children}</div>
          {minhas.length > 0 && p.n !== 10 && <ParaPublicarFalta itens={minhas} />}
          <div className="mt-6 lg:hidden">
            <VerPrevia>
              <PreviaAnuncio />
            </VerPrevia>
          </div>
        </main>
        <aside className="hidden lg:block" aria-label="Prévia do anúncio ao vivo">
          <div className="sticky top-6">
            <PreviaAnuncio />
          </div>
        </aside>
      </div>

      <div aria-hidden className="h-32" />
      <footer className="vn-rodape-fluxo fixed inset-x-0 z-20 border-t border-line bg-white" data-testid="v2-rodape">
        <div className="h-1 w-full bg-surface-3" role="progressbar" aria-label="Progresso do cadastro" aria-valuemin={0} aria-valuemax={TOTAL_ETAPAS} aria-valuenow={p.n}>
          <div className={cn("h-full bg-forest", LARGURA_PROGRESSO[p.n])} />
        </div>
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <div className="flex min-w-0 items-center gap-3">
            {p.voltar ? (
              <Link href={p.voltar} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink" data-testid="v2-voltar">
                <ArrowLeft className="h-4 w-4" aria-hidden /> {RODAPE.voltar}
              </Link>
            ) : null}
            {p.estado !== "vazio" && (
              <p className="text-xs text-muted" data-testid="v2-guardado">
                {RODAPE.guardado}
              </p>
            )}
          </div>
          <div className="flex min-w-0 items-center gap-3">
            {p.primarioFinal ? (
              <>
                {p.primarioFinal.motivo && <p className="hidden text-sm text-muted sm:block" data-testid="v2-publicar-motivo-rodape">{p.primarioFinal.motivo}</p>}
                <Button type="button" size="lg" disabled data-testid="v2-publicar">
                  {p.primarioFinal.rotulo}
                </Button>
              </>
            ) : p.continuar && p.bloqueado ? (
              <Button type="button" size="lg" disabled className="sm:min-w-40" data-testid="v2-continuar">
                {RODAPE.continuar} <ArrowRight className="h-4 w-4" aria-hidden />
              </Button>
            ) : p.continuar ? (
              <ButtonLink href={p.continuar} size="lg" className="sm:min-w-40" data-testid="v2-continuar">
                {RODAPE.continuar} <ArrowRight className="h-4 w-4" aria-hidden />
              </ButtonLink>
            ) : null}
          </div>
        </div>
      </footer>
    </div>
    </RascunhoVivo>
  );
}
