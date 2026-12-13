"use client";

import { Loader2 } from "lucide-react";
import { Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { Valores } from "@/app/(dashboard)/dashboard/propostas/[id]/proposta-detalhe";
import type { VersaoView } from "@/lib/data/propostas-actions";
import { calcularTotais, type TermosProposta } from "@/lib/propostas/regras";
import { textoChegaNaConversa, tituloDaPrevia } from "@/lib/propostas/telas-proposta";

/** A versão que a moradora vai receber, montada dos termos do formulário (a mesma conta que o servidor refaz ao gravar). */
export function versaoDaPrevia(termos: TermosProposta, pessoas: number | null): VersaoView {
  return { versao: 1, autor: "owner", termos, totais: calcularTotais(termos), pessoas, mensagem: null, criadaEm: "", mudou: [] };
}

/**
 * Proposta e contrato, fatia 1 (tela 14): "Ver como a moradora vê" — a prévia exacta antes de enviar. Os valores são
 * renderizados pelo mesmo componente da proposta recebida (Valores), por isso o que se vê aqui é o que ela vai ver.
 */
export function PreviaDaProposta({
  nome,
  termos,
  pessoas,
  enviando,
  onEnviar,
  onVoltar,
}: {
  nome: string;
  termos: TermosProposta;
  pessoas: number | null;
  enviando: boolean;
  onEnviar: () => void;
  onVoltar: () => void;
}) {
  return (
    <Panel title={tituloDaPrevia(nome)} data-testid="proposta-previa">
      <p className="mb-3 text-sm text-muted">A prévia exacta da proposta, antes de enviar.</p>
      <p className="mb-2 font-semibold text-ink">Quanto fica, tudo à vista</p>
      <Valores v={versaoDaPrevia(termos, pessoas)} />
      <div className="mt-4 flex flex-wrap gap-2">
        <Button type="button" onClick={onEnviar} disabled={enviando} data-testid="enviar-proposta">
          {enviando ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" /> : null} Está certo, enviar
        </Button>
        <Button type="button" variant="secondary" onClick={onVoltar} disabled={enviando} data-testid="previa-voltar">
          Voltar e ajustar
        </Button>
      </div>
      <p className="mt-2 text-[12px] text-muted" data-testid="previa-chega-na-conversa">{textoChegaNaConversa(nome)}</p>
    </Panel>
  );
}
