"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { TEXTOS_CONFIRMAR_DINHEIRO } from "@/lib/seguranca/confirmacao-dinheiro";
import { codigoCompleto, normalizarCodigo } from "@/lib/seguranca/codigo-acesso";

/**
 * Segurança F2 — o passo do código da confirmação extra nas ações de dinheiro: o porquê, o campo do código, Confirmar,
 * Enviar outro código e Cancelar. Quem o usa já pediu o código (enviarCodigoDeDinheiro) e recebe o código em onConfirmar.
 */
export function ConfirmarComCodigo({
  prefixo,
  ocupado,
  onConfirmar,
  onOutroCodigo,
  onCancelar,
}: {
  prefixo: string;
  ocupado: boolean;
  onConfirmar: (codigo: string) => void;
  onOutroCodigo: () => void;
  onCancelar: () => void;
}) {
  const [codigo, setCodigo] = useState("");
  return (
    <div className="mt-4 grid gap-3 rounded-xl border border-line p-4 sm:col-span-2" data-testid={`${prefixo}-confirmacao`}>
      <p className="text-base font-semibold text-ink">{TEXTOS_CONFIRMAR_DINHEIRO.titulo}</p>
      <p className="text-sm text-ink">{TEXTOS_CONFIRMAR_DINHEIRO.explicacao}</p>
      <label className="grid gap-1">
        <span className="text-sm font-medium text-ink">{TEXTOS_CONFIRMAR_DINHEIRO.rotuloCodigo}</span>
        <input
          className="input"
          placeholder=" "
          inputMode="numeric"
          autoComplete="one-time-code"
          value={codigo}
          onChange={(e) => setCodigo(normalizarCodigo(e.target.value))}
          data-testid={`${prefixo}-codigo`}
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="primary" size="sm" onClick={() => onConfirmar(codigo)} disabled={ocupado || !codigoCompleto(codigo)} data-testid={`${prefixo}-confirmar`}>
          {TEXTOS_CONFIRMAR_DINHEIRO.confirmar}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            setCodigo("");
            onOutroCodigo();
          }}
          disabled={ocupado}
          data-testid={`${prefixo}-outro-codigo`}
        >
          {TEXTOS_CONFIRMAR_DINHEIRO.outroCodigo}
        </Button>
        <Button type="button" variant="ghost" size="sm" onClick={onCancelar} data-testid={`${prefixo}-cancelar`}>
          {TEXTOS_CONFIRMAR_DINHEIRO.cancelar}
        </Button>
      </div>
    </div>
  );
}
