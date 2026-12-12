"use client";

import { useId } from "react";
import Link from "next/link";
import { Check, ShieldCheck, X } from "lucide-react";
import type { Property } from "@/lib/types";
import { rotuloPreco } from "@/lib/cartao-preco";
import { Button, buttonClasses } from "@/components/ui/button";
import {
  TEXTOS_PERGUNTA,
  introDaPergunta,
  linhasDoSelo,
  respostaDaPergunta,
  type CaminhoRecusa,
  type SeloPergunta,
} from "@/lib/anuncio/pergunta-ao-dono";

/**
 * E1455 (E1454 fatia 5): a tela "Fazer uma pergunta" (quadro "Ao tocar em Fazer uma pergunta" do mockup do celular).
 * No celular ocupa a tela; no computador é uma janela ao centro. Sem campo de WhatsApp nem de contacto: a conversa nasce
 * e fica na Viva. O selo de confiança mostra só o que está confirmado. A regra de acesso é do servidor: o que ele
 * devolver (entrar, confirmar a identidade) aparece aqui como caminho.
 */
export function PerguntaAoDono({
  property,
  nomeDono,
  respostaLinha,
  selo,
  texto,
  onTexto,
  enviando,
  recusa,
  erro,
  onEnviar,
  onFechar,
}: {
  property: Pick<Property, "id" | "title" | "monthlyPrice">;
  nomeDono: string;
  respostaLinha: string | null;
  selo: SeloPergunta | null;
  texto: string;
  onTexto: (t: string) => void;
  enviando: boolean;
  recusa: CaminhoRecusa | null;
  erro: string | null;
  onEnviar: () => void;
  onFechar: () => void;
}) {
  const campo = useId();
  const titulo = useId();
  const linhas = linhasDoSelo(selo);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-night/40 sm:items-center sm:p-4" onClick={onFechar}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titulo}
        data-testid="pergunta-ao-dono"
        className="flex max-h-dvh w-full max-w-md flex-col bg-white sm:max-h-[90vh] sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex-1 overflow-y-auto p-4">
          <div className="flex items-start justify-between gap-3">
            <h3 id={titulo} className="font-title text-xl font-semibold text-ink">
              {TEXTOS_PERGUNTA.titulo}
            </h3>
            <button type="button" onClick={onFechar} aria-label="Fechar" className="alvo-toque rounded-lg p-1 text-muted hover:text-ink">
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <p className="mt-2 text-sm text-muted">{introDaPergunta(nomeDono)}</p>

          <p className="mt-4 text-xs font-semibold uppercase text-muted">{TEXTOS_PERGUNTA.imovel}</p>
          <p className="mt-1 text-sm font-medium text-ink" data-testid="pergunta-imovel">
            {property.title} · {rotuloPreco({ mensal: property.monthlyPrice }).mes}
          </p>

          <label htmlFor={campo} className="mt-4 block text-xs font-semibold uppercase text-muted">
            {TEXTOS_PERGUNTA.rotulo}
          </label>
          <textarea
            id={campo}
            rows={4}
            value={texto}
            onChange={(e) => onTexto(e.target.value)}
            placeholder={TEXTOS_PERGUNTA.exemplo}
            data-testid="pergunta-texto"
            className="mt-1 w-full rounded-xl border border-sage-200 px-4 py-3 text-base outline-none focus:border-sage"
          />

          <p className="mt-3 flex items-start gap-2 rounded-xl bg-surface-2 p-3 text-xs text-ink" data-testid="pergunta-aviso">
            <ShieldCheck className="h-4 w-4 shrink-0 text-forest" aria-hidden />
            <span>{TEXTOS_PERGUNTA.aviso}</span>
          </p>

          {linhas.length > 0 && (
            <div className="mt-3 rounded-xl border border-sage-200 bg-sage-100 p-3" data-testid="pergunta-selo">
              <p className="text-sm font-semibold text-ink">{TEXTOS_PERGUNTA.seloTitulo}</p>
              <ul className="mt-2 grid gap-1 text-sm text-ink">
                {linhas.map((l) => (
                  <li key={l} className="inline-flex items-center gap-2">
                    <Check className="h-4 w-4 text-forest" aria-hidden /> {l}
                  </li>
                ))}
              </ul>
              <p className="mt-2 text-xs text-muted">{TEXTOS_PERGUNTA.seloNota}</p>
            </div>
          )}

          <p className="mt-3 text-xs text-muted" data-testid="pergunta-resposta">
            {respostaDaPergunta(respostaLinha)}
          </p>

          {erro && (
            <p role="alert" className="mt-3 text-sm text-red-700" data-testid="pergunta-erro">
              {erro}
            </p>
          )}
          {recusa && (
            <Link href={recusa.href} data-testid="pergunta-recusa-caminho" className={buttonClasses({ variant: "secondary", size: "sm", className: "mt-2" })}>
              {recusa.rotulo}
            </Link>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t border-sage-200 p-4">
          <div className="flex min-w-0 flex-col">
            <b className="text-sm text-ink">{TEXTOS_PERGUNTA.gratis}</b>
            <small className="text-xs text-muted">{TEXTOS_PERGUNTA.naoEPedir}</small>
          </div>
          <Button variant="primary" size="md" onClick={onEnviar} disabled={enviando || texto.trim().length < 3} data-testid="pergunta-enviar">
            {enviando ? "Enviando..." : TEXTOS_PERGUNTA.enviar}
          </Button>
        </div>
      </div>
    </div>
  );
}
