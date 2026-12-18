"use client";

import { Check } from "lucide-react";
import Link from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { ButtonLink, buttonClasses, marcaCta } from "@/components/ui/button";
import { FRASE_CTA_IMOVEL, ROTULO_CTA_IMOVEL } from "@/lib/imovel-cta";
import type { BarraFixaImovel } from "@/lib/barra-fixa-imovel";
import { FAIXA_ANUNCIO_EXEMPLO } from "@/config/exemplo-proprietarios";

/**
 * Rodapé fixo do celular (< lg) da página do imóvel (Prompt 41, item 1): "R$ X/mês · R$ Y em N meses" (N = 1 → só
 * "/mês"), o detalhe "Caução e taxas" (leva ao cartão de preço), "A Viva não segura dinheiro", e UM primário:
 * "Solicitar" (a candidatura de sempre; só o rótulo mudou). A visita é opção: "Agendar visita" em texto terciário,
 * nunca trava a solicitação. Mensagem e WhatsApp da Viva seguem no cartão de preço.
 * Fica acima da barra de abas (.vn-barra-fixa); `data-cta` na barra faz o botão flutuante "Fale com a Viva" subir
 * acima dela. Flutua: sombra única --shadow-flutuante. O link "Caução e taxas" tem alvo de toque de 44 px (ordem
 * c9d21980, D1); ao voltar pelo cache de página (bfcache do Safari) a página é recarregada (D2).
 */
export function BarraFixaCelular({
  barra,
  pending,
  bloqueio,
  bloqueioMotivoId,
  aguardando = false,
  haReal,
  onSolicitar,
  onAgendarVisita,
  zona,
  zonaRegra,
}: {
  barra: BarraFixaImovel;
  pending: boolean;
  /** E93: o "Solicitar" desativado com este texto (anúncio de teste visto por quem não é o dono nem admin). */
  bloqueio?: string;
  /** E796: id do elemento que explica o bloqueio (a faixa do anúncio de teste) — o botão desativado diz por quê. */
  bloqueioMotivoId?: string;
  /** Anúncio de teste com a sessão/perfil ainda carregando: "Solicitar" desativado, sem a faixa de visitante. */
  aguardando?: boolean;
  /** E1294: há imóvel real publicado? Sem nenhum, o exemplo fica só com o preço e a nota (sem "Ver imóveis reais"). */
  haReal: boolean;
  onSolicitar: () => void;
  /** Página nova do anúncio (fatia 3): sem a função, a barra fica só com o preço e o "Pedir para morar", como no mockup. */
  onAgendarVisita?: () => void;
  /** Grupo 6 da página nova: o preço tapa-se como dados na medida por bloco (a página de hoje não passa zona). */
  zona?: { tipo: string; razao: string };
  /** Grupo 6 da página nova: a faixa e a saída do exemplo tapam-se como regra (no exemplo não se pede). */
  zonaRegra?: { tipo: string; razao: string };
}) {
  const tapar = zona ? { "data-fidelidade": "tapar", "data-fidelidade-tipo": zona.tipo, "data-fidelidade-razao": zona.razao } : {};
  const taparRegra = zonaRegra ? { "data-fidelidade": "tapar", "data-fidelidade-tipo": zonaRegra.tipo, "data-fidelidade-razao": zonaRegra.razao } : {};
  const router = useRouter();
  useEffect(() => {
    const aoVoltar = (e: PageTransitionEvent) => {
      if (e.persisted) router.refresh();
    };
    window.addEventListener("pageshow", aoVoltar);
    return () => window.removeEventListener("pageshow", aoVoltar);
  }, [router]);
  // A altura real da barra (muda com o aviso de exemplo, a quebra de linha e a fonte) vira --altura-barra-fixa: o
  // "Fale com a Viva" e a folga do rodapé (globals.css, D-V) se posicionam por ela, sem número fixo.
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const raiz = document.documentElement;
    const medir = () => raiz.style.setProperty("--altura-barra-fixa", `${Math.ceil(el.getBoundingClientRect().height)}px`);
    medir();
    const obs = new ResizeObserver(medir);
    obs.observe(el);
    return () => {
      obs.disconnect();
      raiz.style.removeProperty("--altura-barra-fixa");
    };
  }, [barra.visivel]);
  if (!barra.visivel) return null;
  return (
    <div
      ref={ref}
      data-testid="barra-fixa-imovel"
      data-cta
      className="vn-barra-fixa fixed inset-x-0 z-30 border-t border-line bg-white px-4 py-2 shadow-flutuante lg:hidden print:hidden"
    >
      <div className="mx-auto max-w-xl">
        {barra.demonstracao && (
          <p data-testid="barra-demo" className="text-xs leading-snug text-muted" {...taparRegra}>
            {FAIXA_ANUNCIO_EXEMPLO}
          </p>
        )}
        <div className="flex items-center justify-between gap-2">
          {/* 4420 delta 5 (SEP-L, ORDEM-DUET-2059): o leitor de ecrã lê o rótulo inteiro — vírgula, não o "·" escondido. */}
          <Link
            href="#cartao-preco"
            data-testid="barra-total"
            aria-label={`${barra.mes}${barra.estadia ? `, ${barra.estadia}` : ""}: ver caução e taxas no detalhe`}
            className="flex min-h-11 min-w-0 flex-1 flex-col justify-center"
            {...tapar}
          >
            <span className="tabular-nums">
              <span data-testid="barra-preco-mes" className="text-lg font-semibold text-forest">
                {barra.valor}
              </span>
              <span className="text-sm text-ink">/mês</span>
              {/* 4420 delta 3 (t1603): o separador fica FORA do texto do total, que é exatamente o da página e do cartão. */}
              {barra.estadia && (
                <span className="text-sm text-muted">
                  {" "}
                  <span aria-hidden>· </span>
                  <span data-testid="barra-total-estadia">{barra.estadia}</span>
                </span>
              )}
            </span>
            <span data-testid="barra-detalhe" className="text-xs leading-snug text-muted underline">
              {barra.linha}
            </span>
          </Link>
          {barra.status && (
            <span data-testid="barra-status" className="max-w-[45%] text-right text-xs font-semibold leading-snug text-forest">
              {barra.status}
            </span>
          )}
        </div>
        {/* Decisão do Muse (31/10): sem a linha "A Viva não segura dinheiro…" — a frase oficial sob o botão (IMÓVEL-CTA)
            já diz que o pagamento vai direto ao proprietário; a barra não repete. */}
        {barra.demonstracao ? (
          // E694 (resíduo): no exemplo os botões de ação não existem — só a saída para os imóveis reais.
          // E1294 (D2): sem imóvel real publicado, nem essa saída (levaria aos mesmos exemplos); ficam o preço e a nota.
          haReal && <div className="mt-1 flex items-center gap-4" {...taparRegra}>
            <ButtonLink href="/buscar" variant="secondary" size="sm" className="h-11 flex-1 px-3" data-testid="barra-ver-reais">
              Ver imóveis reais
            </ButtonLink>
          </div>
        ) : (
        <div className="mt-1 flex items-center gap-4">
          {barra.estado === "candidatou" ? (
            <Link href="/dashboard/mensagens" className={buttonClasses({ variant: "secondary", size: "sm", className: "h-11 flex-1 px-3" })}>
              <Check className="h-4 w-4" /> Candidatura enviada
            </Link>
          ) : (
            <button
              type="button"
              onClick={onSolicitar}
              disabled={pending || !!bloqueio || aguardando}
              aria-describedby={bloqueio ? bloqueioMotivoId : undefined}
              data-cta={marcaCta("primary")}
              data-testid="barra-solicitar"
              className={buttonClasses({ variant: "primary", size: "sm", className: bloqueio ? "h-auto min-h-11 flex-1 whitespace-normal px-3 py-1 text-center text-xs leading-snug" : "h-11 flex-1 px-3" })}
            >
              {bloqueio ? bloqueio : <>{pending ? "Enviando..." : ROTULO_CTA_IMOVEL}</>}
            </button>
          )}
          {onAgendarVisita && (
            <button type="button" onClick={onAgendarVisita} data-testid="barra-agendar-visita" className={buttonClasses({ variant: "tertiary", size: "sm" })}>
              Agendar visita
            </button>
          )}
        </div>
        )}
        {/* IMÓVEL-CTA (adendo de 24/10): a frase de tranquilidade, em texto pequeno, sob o botão. */}
        {barra.estado !== "candidatou" && !bloqueio && !barra.demonstracao && (
          <p data-testid="barra-cta-frase" className="mt-1 text-xs leading-snug text-muted">
            {FRASE_CTA_IMOVEL}
          </p>
        )}
      </div>
    </div>
  );
}
