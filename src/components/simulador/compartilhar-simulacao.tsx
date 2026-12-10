"use client";

import { useState } from "react";
import { Check, Copy, Download, Link2, Loader2, MessageCircle } from "lucide-react";
import { imprimirSimulacao, type FolhaSimulacao } from "@/lib/print-simulacao";
import { linkWhatsappDaSimulacao } from "@/lib/simulador-compartilhar";
import type { EntradaImovel } from "@/lib/calculo-imovel";

const BOTAO = "inline-flex min-h-11 items-center gap-2 rounded-xl border border-sage-200 px-4 py-3 text-sm font-medium text-forest hover:border-sage";

/**
 * E1362 (perna do compartilhamento): cria o link só de leitura da simulação e o mostra com "Copiar link" e "Enviar pelo
 * WhatsApp". Manda à rota SÓ a entrada, o nº de imóveis e se é o exemplo: a folha do link é calculada no servidor.
 * Mudou um número depois de criar o link? O link antigo continua com o retrato de quando foi criado; um clique novo cria
 * outro.
 */
export function CompartilharSimulacao({ entrada, imoveisAtivos, exemplo }: { entrada: EntradaImovel; imoveisAtivos: number; exemplo: boolean }) {
  const [url, setUrl] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  async function compartilhar() {
    setCriando(true);
    setErro(null);
    setCopiado(false);
    try {
      const r = await fetch("/api/simulacoes/compartilhar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entrada, imoveisAtivos, exemplo }),
      });
      const d = (await r.json().catch(() => ({}))) as { href?: string; error?: string };
      if (!r.ok || !d.href) {
        setErro(d.error ?? "Não conseguimos criar o link agora. Tente de novo.");
        return;
      }
      setUrl(`${window.location.origin}${d.href}`);
    } catch {
      setErro("Não conseguimos criar o link agora. Tente de novo.");
    } finally {
      setCriando(false);
    }
  }

  async function copiar() {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  }

  return (
    <div className="space-y-3">
      <button type="button" onClick={compartilhar} disabled={criando} aria-busy={criando} className={`${BOTAO} disabled:opacity-60`} data-testid="sim-compartilhar">
        {criando ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" /> : <Link2 className="h-4 w-4" />}
        {/* PROPOSTA DE TEXTO (E1362) */}
        {url ? "Criar um link novo" : "Compartilhar simulação"}
      </button>
      {erro && (
        <p role="alert" className="text-sm text-red-700">
          {erro}
        </p>
      )}
      {url && (
        <div className="rounded-xl border border-sage-200 bg-white p-4" role="status">
          {/* PROPOSTA DE TEXTO (E1362) */}
          <p className="text-sm text-ink">Link só de leitura, com os números e o resultado desta simulação. Não mostra nada da sua conta.</p>
          <p className="mt-2 break-all rounded-lg bg-surface-2 px-3 py-2 text-sm text-ink" data-testid="sim-compartilhar-link">
            {url}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={copiar} className={BOTAO} data-testid="sim-compartilhar-copiar">
              {copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />} {copiado ? "Link copiado" : "Copiar link"}
            </button>
            <a
              data-testid="sim-compartilhar-whatsapp"
              href={linkWhatsappDaSimulacao(url)}
              target="_blank"
              rel="noopener noreferrer"
              className={BOTAO}
            >
              <MessageCircle className="h-4 w-4" /> Enviar pelo WhatsApp
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

/** O PDF da folha guardada (a página pública do link): a mesma folha impressa com a marca. */
export function BaixarPdfDaFolha({ folha }: { folha: FolhaSimulacao }) {
  return (
    <button type="button" onClick={() => imprimirSimulacao(folha)} className={BOTAO} data-testid="simulacao-pdf">
      <Download className="h-4 w-4" /> Baixar PDF
    </button>
  );
}
