"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { Mic } from "lucide-react";
import Link from "@/components/ui/link";
import { Button, buttonClasses } from "@/components/ui/button";
import { useAuthStore } from "@/lib/store";
import { HREF_FALE_COM_A_VIVA } from "@/lib/ajuda/rotas";
import { TEXTOS_JULIA, JULIA_FOLHA_TEXTO } from "@/lib/julia/textos";
import { juliaVisivel } from "@/lib/julia/chave";
import { ESTADO_INICIAL_JULIA, proximoEstadoJulia, pedeMicrofone, desfechoDoMicrofone } from "@/lib/julia/estado";

/** O que o componente usa da conversa da ElevenLabs (o tipo vem só no import() ao tocar). */
type ConversaDeVoz = { endSession(): Promise<void>; setMicMuted(m: boolean): void };

/**
 * §77 — a Júlia na seção de contato da /para-proprietarios (mockup docs/mockups/julia-para-proprietarios.html).
 * Atrás da JULIA_ATIVA (lida pela página no build) ou da conta de teste. O cliente da ElevenLabs só é carregado depois
 * do botão de começar da folha, nunca com a página; o microfone é pedido só aí, depois da folha de consentimento.
 */
export function JuliaSecao({ ligadaNoAmbiente, agenteId }: { ligadaNoAmbiente: boolean; agenteId: string | null }) {
  const user = useAuthStore((s) => s.user);
  const visivel = juliaVisivel(ligadaNoAmbiente, user?.isTeste);
  const [estado, despachar] = useReducer(proximoEstadoJulia, ESTADO_INICIAL_JULIA);
  const [fala, setFala] = useState<string | null>(null);
  const [mudo, setMudo] = useState(false);
  const conversa = useRef<ConversaDeVoz | null>(null);

  useEffect(() => {
    if (!pedeMicrofone(estado)) return;
    let cancelado = false;
    (async () => {
      try {
        // O pedido do microfone, depois do consentimento: a recusa vira o estado «microfone negado».
        const fluxo = await navigator.mediaDevices.getUserMedia({ audio: true });
        fluxo.getTracks().forEach((t) => t.stop());
      } catch (e) {
        if (!cancelado) despachar({ tipo: desfechoDoMicrofone((e as { name?: string } | null)?.name) });
        return;
      }
      try {
        const { Conversation } = await import("@elevenlabs/client");
        if (!agenteId) throw new Error("Júlia sem agente configurado (NEXT_PUBLIC_JULIA_AGENTE_ID)");
        const c = (await Conversation.startSession({
          agentId: agenteId,
          connectionType: "webrtc",
          onDisconnect: (d) => {
            conversa.current = null;
            despachar({ tipo: "desligou", motivo: d.reason });
          },
          onMessage: (m) => {
            if (m.source === "ai") setFala(m.message);
          },
        })) as unknown as ConversaDeVoz;
        if (cancelado) {
          void c.endSession();
          return;
        }
        conversa.current = c;
        despachar({ tipo: "ligou" });
      } catch {
        if (!cancelado) despachar({ tipo: "falhou" });
      }
    })();
    return () => {
      cancelado = true;
    };
  }, [estado, agenteId]);

  // Sair da página com a conversa aberta fecha-a.
  useEffect(() => () => void conversa.current?.endSession(), []);

  /** Tocar no botão ou tentar de novo: a conversa nova começa sem a fala nem o mudo da anterior. */
  function iniciar(ev: { tipo: "tocar" } | { tipo: "tentar-de-novo" }) {
    setFala(null);
    setMudo(false);
    despachar(ev);
  }

  function encerrar() {
    despachar({ tipo: "encerrar" });
    const c = conversa.current;
    conversa.current = null;
    void c?.endSession();
  }

  function alternarMicrofone() {
    const proximo = !mudo;
    conversa.current?.setMicMuted(proximo);
    setMudo(proximo);
  }

  if (!visivel) return null;

  return (
    <section className="container-page pt-12" data-testid="julia-secao" aria-labelledby="julia-secao-titulo">
      <div className="mx-auto max-w-xl rounded-xl border border-sage-200 bg-white p-6">
        <h2 id="julia-secao-titulo" className="font-title text-xl font-semibold text-ink">
          {TEXTOS_JULIA.secaoTitulo}
        </h2>
        <p className="mt-2 text-base text-muted">{TEXTOS_JULIA.secaoTexto}</p>
        <button
          type="button"
          onClick={() => iniciar({ tipo: "tocar" })}
          className={buttonClasses({ variant: "primary", className: "mt-4 h-auto w-full justify-start gap-3 whitespace-normal py-4 text-left lg:h-auto" })}
          data-testid="julia-botao"
          data-cta="primary"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/20" aria-hidden="true">
            <Mic className="h-4 w-4" />
          </span>
          <span className="min-w-0">
            {TEXTOS_JULIA.botao}
            <small className="mt-1 block text-sm font-normal text-white/85">{TEXTOS_JULIA.botaoDetalhe}</small>
          </span>
        </button>
        <Link href={HREF_FALE_COM_A_VIVA} className={buttonClasses({ variant: "secondary", className: "mt-3 w-full" })} data-cta="" data-testid="julia-escrever">
          {TEXTOS_JULIA.escrever}
        </Link>
        <p className="mt-3 inline-block rounded-full border border-sage-200 bg-surface-2 px-3 py-1 text-sm text-muted" data-testid="julia-selo">
          {TEXTOS_JULIA.selo}
        </p>
      </div>

      {estado.fase === "consentimento" && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 md:items-center" data-testid="julia-consentimento">
          <div role="dialog" aria-modal="true" aria-labelledby="julia-folha-titulo" className="w-full rounded-t-xl bg-white p-6 md:max-w-md md:rounded-xl">
            <div className="mb-4 flex items-center gap-3">
              <Avatar />
              <div>
                <h3 id="julia-folha-titulo" className="font-title text-lg font-semibold text-ink">
                  {TEXTOS_JULIA.folhaTitulo}
                </h3>
                <p className="text-sm text-muted">{TEXTOS_JULIA.quem}</p>
              </div>
            </div>
            <p className="text-base text-ink">
              {JULIA_FOLHA_TEXTO.antes}
              <Link href={JULIA_FOLHA_TEXTO.href} className="font-semibold text-forest underline-offset-2 hover:underline">
                {JULIA_FOLHA_TEXTO.link}
              </Link>
              {JULIA_FOLHA_TEXTO.depois}
            </p>
            <Button className="mt-4 w-full" onClick={() => despachar({ tipo: "comecar" })} data-testid="julia-comecar">
              {TEXTOS_JULIA.comecar}
            </Button>
            <Link href={HREF_FALE_COM_A_VIVA} className={buttonClasses({ variant: "secondary", className: "mt-3 w-full" })} data-cta="">
              {TEXTOS_JULIA.prefiroEscrever}
            </Link>
          </div>
        </div>
      )}

      {(estado.fase === "ligando" || estado.fase === "conversa" || estado.fase === "microfone-negado" || estado.fase === "falha" || estado.fase === "fecho") && (
        <div className="fixed inset-0 z-50 flex items-stretch justify-center bg-surface md:items-center md:bg-black/45" data-testid={`julia-${estado.fase}`}>
          <div role="dialog" aria-modal="true" aria-labelledby="julia-conversa-titulo" className="flex w-full flex-col items-center overflow-y-auto bg-surface px-6 py-8 text-center md:max-w-md md:rounded-xl">
            <Avatar grande />
            <h3 id="julia-conversa-titulo" className="mt-3 font-title text-lg font-semibold text-ink">
              {estado.fase === "fecho" ? TEXTOS_JULIA.fechoTitulo : TEXTOS_JULIA.nome}
            </h3>
            <p className="mt-1 text-sm text-muted">
              {estado.fase === "conversa" ? TEXTOS_JULIA.estadoConversando : estado.fase === "ligando" ? TEXTOS_JULIA.estadoLigando : TEXTOS_JULIA.quem}
            </p>

            {(estado.fase === "ligando" || estado.fase === "conversa") && (
              <>
                {fala && (
                  <p className="mt-4 w-full rounded-xl border border-sage-200 bg-white p-4 text-left text-base text-ink" aria-live="polite" data-testid="julia-fala">
                    {fala}
                  </p>
                )}
                <button
                  type="button"
                  onClick={alternarMicrofone}
                  disabled={estado.fase !== "conversa"}
                  aria-pressed={!mudo}
                  className="mt-6 flex h-20 w-20 items-center justify-center rounded-full border-[3px] border-forest bg-white text-forest disabled:opacity-50"
                  data-testid="julia-anel"
                >
                  <Mic className="h-7 w-7" aria-hidden="true" />
                  <span className="sr-only">{mudo ? TEXTOS_JULIA.toqueParaFalar : TEXTOS_JULIA.toqueParaPausar}</span>
                </button>
                <p className="mt-2 text-sm text-muted" aria-hidden="true">
                  {mudo ? TEXTOS_JULIA.toqueParaFalar : TEXTOS_JULIA.toqueParaPausar}
                </p>
                <button
                  type="button"
                  onClick={encerrar}
                  className={buttonClasses({ variant: "secondary", className: "mt-6 w-full border-red-300 text-red-700" })}
                  data-cta=""
                  data-testid="julia-encerrar"
                >
                  {TEXTOS_JULIA.encerrar}
                </button>
              </>
            )}

            {(estado.fase === "microfone-negado" || estado.fase === "falha") && (
              <>
                <p className="mt-4 w-full rounded-xl border border-sage-200 bg-white p-4 text-left text-base text-ink" role="alert">
                  <strong>{estado.fase === "falha" ? TEXTOS_JULIA.falhaTitulo : TEXTOS_JULIA.negadoTitulo}</strong>
                  <br />
                  {estado.fase === "falha" ? TEXTOS_JULIA.falhaTexto : TEXTOS_JULIA.negadoTexto}
                </p>
                <Button className="mt-4 w-full" onClick={() => iniciar({ tipo: "tentar-de-novo" })} data-testid="julia-tentar">
                  {TEXTOS_JULIA.tentarDeNovo}
                </Button>
                <Link href={HREF_FALE_COM_A_VIVA} className={buttonClasses({ variant: "secondary", className: "mt-3 w-full" })} data-cta="" data-testid="julia-saida-escrita">
                  {estado.fase === "falha" ? TEXTOS_JULIA.escrever : TEXTOS_JULIA.prefiroEscrever}
                </Link>
              </>
            )}

            {estado.fase === "fecho" && (
              <>
                <p className="mt-4 w-full rounded-xl border border-sage-200 bg-white p-4 text-left text-base text-ink" data-testid="julia-fecho-texto">
                  {TEXTOS_JULIA.fechoTexto}
                </p>
                <Button className="mt-4 w-full" onClick={() => despachar({ tipo: "voltar" })} data-testid="julia-voltar">
                  {TEXTOS_JULIA.voltar}
                </Button>
                <Link href={HREF_FALE_COM_A_VIVA} className={buttonClasses({ variant: "secondary", className: "mt-3 w-full" })} data-cta="">
                  {TEXTOS_JULIA.escrever}
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Avatar({ grande = false }: { grande?: boolean }) {
  return (
    <span
      className={`flex shrink-0 items-center justify-center rounded-full bg-forest font-semibold text-white ${grande ? "h-[74px] w-[74px] text-2xl" : "h-12 w-12 text-xl"}`}
      aria-hidden="true"
    >
      J
    </span>
  );
}
