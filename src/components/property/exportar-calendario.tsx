"use client";

import { useEffect, useState } from "react";
import { Check, Copy, RefreshCw, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
// E611: leitura por GET — o "Carregando o link…" não espera a fila das Server Actions (autosave do cadastro).
import { lerLinkExportacao } from "@/lib/calendario/leitura-cliente";
import { gerarOutroLinkCalendario } from "@/lib/data/blocks-actions";
import { AVISO_ANTES_DE_GERAR, mensagemDoOutroLink } from "@/lib/calendario/outro-link";

/**
 * E44 — "Exportar para outro site": o link secreto (.ics) que o dono cola no Airbnb/Booking. Lá, as datas ocupadas
 * daqui (contratos e bloqueios manuais) passam a aparecer bloqueadas. Par do "Importar datas de outro site" (Prompt 53).
 */
export function ExportarCalendario({ propertyId }: { propertyId: string }) {
  const [estado, setEstado] = useState<{ url?: string; erro?: string; demo?: boolean; carregando: boolean }>({ carregando: true });
  const [copiado, setCopiado] = useState(false);
  // E2411: gerar outro link (o antigo deixa de funcionar). Pede confirmação no próprio cartão, sem janela, e depois de
  // gerar diz outra vez que o antigo parou (achado da ronda das 22h). Os textos estão em outro-link.ts.
  const [confirmar, setConfirmar] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [avisoNovo, setAvisoNovo] = useState<string | null>(null);

  async function gerarOutro() {
    setGerando(true);
    try {
      const r = await gerarOutroLinkCalendario(propertyId);
      if (r.ok && r.url) setEstado({ url: r.url, carregando: false });
      setAvisoNovo(mensagemDoOutroLink(r));
    } catch {
      setAvisoNovo(mensagemDoOutroLink(null));
    } finally {
      setGerando(false);
      setConfirmar(false);
    }
  }

  useEffect(() => {
    let vivo = true;
    lerLinkExportacao(propertyId)
      .then((r) => vivo && setEstado({ url: r.url, erro: r.ok ? undefined : r.error, demo: r.demo, carregando: false }))
      .catch(() => vivo && setEstado({ erro: "Não foi possível carregar o link agora.", carregando: false }));
    return () => {
      vivo = false;
    };
  }, [propertyId]);

  async function copiar() {
    if (!estado.url) return;
    try {
      await navigator.clipboard.writeText(estado.url);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      /* sem permissão de área de transferência: o campo continua selecionável */
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-line bg-white p-4" data-testid="exportar-calendario">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink">
        <Share2 className="h-4 w-4 text-sage" aria-hidden /> Exportar para outro site
      </h3>
      <p className="mt-1 text-xs text-muted">
        Cole este link no calendário do Airbnb ou do Booking (opção “importar calendário”). As datas ocupadas aqui — contratos
        e os bloqueios que você fizer — aparecem bloqueadas lá. Só as datas: nada do morador. Não compartilhe o link.
      </p>
      {estado.carregando ? (
        <p className="mt-3 text-sm text-muted">Carregando o link…</p>
      ) : estado.url ? (
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor={`ics-${propertyId}`}>
            Link de exportação do calendário (.ics)
          </label>
          <input
            id={`ics-${propertyId}`}
            readOnly
            value={estado.url}
            onFocus={(e) => e.currentTarget.select()}
            className="min-h-11 w-full min-w-0 rounded-lg border border-line bg-surface-2 px-3 text-sm text-ink"
            data-testid="exportar-calendario-link"
          />
          <Button type="button" variant="secondary" size="sm" onClick={copiar} data-testid="exportar-calendario-copiar">
            {copiado ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            {copiado ? "Copiado" : "Copiar link"}
          </Button>
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted" data-testid="exportar-calendario-indisponivel">
          {estado.demo ? "No anúncio de exemplo não há link de calendário." : estado.erro}
        </p>
      )}
      {estado.url && (
        <div className="mt-3" data-testid="exportar-calendario-outro-bloco">
          {confirmar ? (
            <div className="rounded-lg bg-surface-2 p-3 text-sm text-ink" role="group" aria-label="Gerar outro link">
              <p className="sr-only">{AVISO_ANTES_DE_GERAR}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <Button type="button" variant="secondary" size="sm" onClick={gerarOutro} disabled={gerando} data-testid="exportar-calendario-outro-confirmar">
                  {gerando ? "Gerando…" : "Gerar o link novo"}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={() => setConfirmar(false)} disabled={gerando}>
                  Cancelar
                </Button>
              </div>
            </div>
          ) : (
            <button type="button" onClick={() => { setAvisoNovo(null); setConfirmar(true); }} className="area-de-toque-44 inline-flex items-center gap-1 text-sm font-medium text-forest underline underline-offset-2" data-testid="exportar-calendario-outro">
              <RefreshCw className="h-4 w-4" aria-hidden /> Gerar outro link
            </button>
          )}
          {avisoNovo && <p className="mt-2 text-sm text-muted" role="status" data-testid="exportar-calendario-outro-aviso">{avisoNovo}</p>}
        </div>
      )}
    </div>
  );
}
