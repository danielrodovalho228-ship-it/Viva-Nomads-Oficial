"use client";

// A1 (cópia de um anúncio): o que o editor mostra a mais num rascunho que é cópia de outro anúncio.
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { ITENS_CONFORTO } from "@/config/conforto-minimo";
import { erroTituloDaCopia, padraoAConfirmar, type CopiaDe } from "@/lib/anuncio/copiar-anuncio";

const CHAVES = ITENS_CONFORTO.map((i) => i.chave);

/** O padrão mínimo do anúncio copiado vem pré-marcado, mas só conta depois de o dono confirmar AQUI. */
export function CopiaPadraoAConfirmar(p: {
  copia: CopiaDe | null;
  confirmados: string[];
  carregado: boolean;
  desabilitado: boolean;
  aoConfirmar: (escolhidos: string[]) => void;
}) {
  const vindos = padraoAConfirmar(p.copia, p.confirmados, CHAVES);
  const [desmarcados, setDesmarcados] = useState<string[]>([]);
  if (!p.carregado || vindos.length === 0) return null;
  const escolhidos = vindos.filter((k) => !desmarcados.includes(k));
  return (
    <div className="mb-4 rounded-xl border border-line bg-white p-4" data-testid="copia-padrao-a-confirmar">
      <p className="text-sm font-semibold text-ink">Vieram marcados do anúncio «{p.copia?.titulo}»</p>
      <p className="mt-1 text-sm text-muted">Ainda não contam neste anúncio. Desmarque o que esta casa não tem e confirme.</p>
      <ul className="mt-3 space-y-2">
        {vindos.map((k) => (
          <li key={k}>
            <label className="flex items-center gap-2 text-sm text-ink">
              <input
                type="checkbox"
                checked={!desmarcados.includes(k)}
                onChange={() => setDesmarcados((d) => (d.includes(k) ? d.filter((x) => x !== k) : [...d, k]))}
                data-testid={`copia-padrao-${k}`}
              />
              {ITENS_CONFORTO.find((i) => i.chave === k)?.rotulo ?? k}
            </label>
          </li>
        ))}
      </ul>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="mt-3"
        disabled={p.desabilitado}
        data-testid="copia-padrao-confirmar"
        onClick={() => {
          p.aoConfirmar(escolhidos);
          setDesmarcados([]);
        }}
      >
        Confirmar os itens marcados
      </Button>
    </div>
  );
}

/** A cópia publica só com um título diferente do original (o servidor também recusa). */
export function CopiaAvisoTitulo(p: { titulo: string; copia: CopiaDe | null }) {
  const erro = erroTituloDaCopia(p.titulo, p.copia);
  if (!erro) return null;
  return (
    <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-ink" data-testid="copia-aviso-titulo" role="status">
      {erro}
    </p>
  );
}
