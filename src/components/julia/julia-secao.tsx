"use client";

import { useEffect, useReducer, useState } from "react";
import { Mic } from "lucide-react";
import Link from "@/components/ui/link";
import { Button, buttonClasses } from "@/components/ui/button";
import { useAuthStore } from "@/lib/store";
import { HREF_FALE_COM_A_VIVA } from "@/lib/ajuda/rotas";
import { TEXTOS_JULIA, JULIA_FOLHA_TEXTO } from "@/lib/julia/textos";
import { juliaVisivel } from "@/lib/julia/chave";
import { ESTADO_INICIAL_JULIA, proximoEstadoJulia, pedeMicrofone } from "@/lib/julia/estado";
import { SessaoJulia, VISTA_INICIAL, anelAtivo, rotuloDoAnel, type ClienteDeVoz } from "@/lib/julia/sessao";

/**
 * §77 — a Júlia na seção de contato da /para-proprietarios (mockup docs/mockups/julia-para-proprietarios.html).
 * Atrás da JULIA_ATIVA (lida pela página no build) ou da conta de teste. O cliente da ElevenLabs só é carregado depois
 * do botão de começar da folha, nunca com a página; o microfone é pedido só aí, depois da folha de consentimento.
 * A vida da conversa (microfone, sessão, mudo, fala) mora em src/lib/julia/sessao.ts, provada com falsos.
 */
export function JuliaSecao({ ligadaNoAmbiente, agenteId }: { ligadaNoAmbiente: boolean; agenteId: string | null }) {
  const user = useAuthStore((s) => s.user);
  const visivel = juliaVisivel(ligadaNoAmbiente, user?.isTeste);
  const [estado, despachar] = useReducer(proximoEstadoJulia, ESTADO_INICIAL_JULIA);
  const [vista, setVista] = useState(VISTA_INICIAL);
  const [sessao] = useState(
    () =>
      new SessaoJulia(
        {
          agenteId,
          pedirMicrofone: () => navigator.mediaDevices.getUserMedia({ audio: true }),
          carregarCliente: async () => (await import("@elevenlabs/client")).Conversation as unknown as ClienteDeVoz,
        },
        despachar,
        setVista,
      ),
  );

  // Depois do consentimento (fase «ligando»), e só aí, a sessão pede o microfone e liga.
  useEffect(() => {
    if (!pedeMicrofone(estado)) return;
    void sessao.ligar();
  }, [estado, sessao]);

  // Sair da página com a conversa aberta (ou a ligar) fecha-a.
  useEffect(() => () => sessao.desmontar(), [sessao]);

  function encerrar() {
    despachar({ tipo: "encerrar" });
    sessao.encerrar();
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
          onClick={() => despachar({ tipo: "tocar" })}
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
                {vista.fala && (
                  <p className="mt-4 w-full rounded-xl border border-sage-200 bg-white p-4 text-left text-base text-ink" aria-live="polite" data-testid="julia-fala">
                    {vista.fala}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => sessao.alternarMicrofone()}
                  disabled={!anelAtivo(estado.fase)}
                  aria-pressed={!vista.mudo}
                  className="mt-6 flex h-20 w-20 items-center justify-center rounded-full border-[3px] border-forest bg-white text-forest disabled:opacity-50"
                  data-testid="julia-anel"
                >
                  <Mic className="h-7 w-7" aria-hidden="true" />
                  <span className="sr-only">{rotuloDoAnel(vista.mudo)}</span>
                </button>
                <p className="mt-2 text-sm text-muted" aria-hidden="true">
                  {rotuloDoAnel(vista.mudo)}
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
                <Button className="mt-4 w-full" onClick={() => despachar({ tipo: "tentar-de-novo" })} data-testid="julia-tentar">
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
