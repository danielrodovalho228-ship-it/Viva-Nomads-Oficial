"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Copy, Download, Link2, Loader2, MessageCircle, Trash2 } from "lucide-react";
import { imprimirSimulacao, type FolhaSimulacao } from "@/lib/print-simulacao";
import { linkWhatsappDaSimulacao, type CdiDaConta } from "@/lib/simulador-compartilhar";
import type { EntradaImovel } from "@/lib/calculo-imovel";

const BOTAO = "inline-flex min-h-11 items-center gap-2 rounded-xl border border-sage-200 px-4 py-3 text-sm font-medium text-forest hover:border-sage";

/**
 * E1362 (perna do compartilhamento): cria o link só de leitura da simulação e o mostra com "Copiar link" e "Enviar pelo
 * WhatsApp". Manda à rota SÓ a entrada, o nº de imóveis, se é o exemplo e o CDI usado: a folha do link é calculada no
 * servidor. Abaixo, "Seus links compartilhados", cada um com "Revogar" (decisão do Gerente, 10/12, ponto 2).
 * Mudou um número depois de criar o link? O link antigo continua com o retrato de quando foi criado; um clique novo cria
 * outro.
 */
export function CompartilharSimulacao({
  entrada,
  imoveisAtivos,
  exemplo,
  cdi,
}: {
  entrada: EntradaImovel;
  imoveisAtivos: number;
  exemplo: boolean;
  cdi: CdiDaConta | null;
}) {
  const [url, setUrl] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [links, setLinks] = useState<LinkCompartilhado[]>([]);
  const [revogando, setRevogando] = useState<string | null>(null);

  const lerLinks = useCallback(async () => {
    const lidos = await buscarLinks();
    if (lidos) setLinks(lidos);
  }, []);
  useEffect(() => {
    let vivo = true;
    buscarLinks().then((lidos) => {
      if (vivo && lidos) setLinks(lidos);
    });
    return () => {
      vivo = false;
    };
  }, []);

  async function revogar(href: string) {
    const token = href.split("/").pop() ?? "";
    setRevogando(href);
    setErro(null);
    try {
      const r = await fetch("/api/simulacoes/compartilhar", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      if (!r.ok) {
        const d = (await r.json().catch(() => ({}))) as { error?: string };
        setErro(d.error ?? "Não conseguimos revogar o link agora. Tente de novo.");
        return;
      }
      if (url?.endsWith(href)) setUrl(null);
      await lerLinks();
    } catch {
      setErro("Não conseguimos revogar o link agora. Tente de novo.");
    } finally {
      setRevogando(null);
    }
  }

  async function compartilhar() {
    setCriando(true);
    setErro(null);
    setCopiado(false);
    try {
      const r = await fetch("/api/simulacoes/compartilhar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entrada, imoveisAtivos, exemplo, cdi }),
      });
      const d = (await r.json().catch(() => ({}))) as { href?: string; error?: string };
      if (!r.ok || !d.href) {
        setErro(d.error ?? "Não conseguimos criar o link agora. Tente de novo.");
        return;
      }
      setUrl(`${window.location.origin}${d.href}`);
      void lerLinks();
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
        <div data-cartao className="rounded-xl border border-sage-200 bg-white p-4" role="status">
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
      {links.length > 0 && (
        <div data-cartao className="rounded-xl border border-sage-200 bg-white p-4" data-testid="sim-links-lista">
          {/* PROPOSTA DE TEXTO (E1362) */}
          <p className="text-sm font-medium text-forest">Seus links compartilhados</p>
          <p className="mt-1 text-xs text-muted">Revogado, o link deixa de abrir para quem o recebeu.</p>
          <ul className="mt-3 space-y-2">
            {links.map((l) => (
              <li key={l.href} className="flex flex-wrap items-center justify-between gap-2 text-sm text-ink" data-testid="sim-link-item" data-href={l.href}>
                <span className="min-w-0 break-all">
                  {l.titulo} · {new Date(l.criadoEm).toLocaleDateString("pt-BR")} · {l.href}
                </span>
                <button
                  type="button"
                  onClick={() => revogar(l.href)}
                  disabled={revogando === l.href}
                  aria-busy={revogando === l.href}
                  className={`${BOTAO} disabled:opacity-60`}
                  data-testid="sim-link-revogar"
                >
                  {revogando === l.href ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" /> : <Trash2 className="h-4 w-4" />} Revogar
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

type LinkCompartilhado = { href: string; titulo: string; criadoEm: string };

/** Os links desta pessoa (GET da rota); sem resposta, null e o resto segue. */
async function buscarLinks(): Promise<LinkCompartilhado[] | null> {
  try {
    const r = await fetch("/api/simulacoes/compartilhar", { cache: "no-store" });
    const d = (await r.json().catch(() => ({}))) as { links?: LinkCompartilhado[] };
    return r.ok && Array.isArray(d.links) ? d.links : null;
  } catch {
    return null;
  }
}

/** O PDF da folha guardada (a página pública do link): a mesma folha impressa com a marca. */
export function BaixarPdfDaFolha({ folha }: { folha: FolhaSimulacao }) {
  return (
    <button type="button" onClick={() => imprimirSimulacao(folha)} className={BOTAO} data-testid="simulacao-pdf">
      <Download className="h-4 w-4" /> Baixar PDF
    </button>
  );
}
