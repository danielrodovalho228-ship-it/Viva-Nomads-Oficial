"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { validarDevolucao } from "@/lib/central/revisao-anuncio";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { MOTIVO_MAX } from "@/lib/central/registo-acoes";
import { aprovarAnuncioNaCentral, devolverAnuncioNaCentral } from "@/lib/data/revisao-anuncio-actions";

/**
 * Central, fatia 1b: aprovar e pôr no ar, ou devolver com o motivo. Devolver sem motivo não é possível: o botão de
 * confirmar só manda com o motivo escrito, e o servidor (e o banco) recusam de novo.
 */
export function DecisaoRevisao({ propertyId, documentoAprovado }: { propertyId: string; documentoAprovado: boolean }) {
  const router = useRouter();
  const [devolvendo, setDevolvendo] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();

  function aprovar() {
    setErro(null);
    iniciar(async () => {
      const r = await semQuedaDeRede(aprovarAnuncioNaCentral(propertyId));
      if (!r.ok) return setErro(r.erro);
      setFeito("Aprovado: o anúncio está no ar.");
      router.refresh();
    });
  }

  function devolver() {
    const v = validarDevolucao(motivo);
    if (!v.ok) return setErro(v.erro);
    setErro(null);
    iniciar(async () => {
      const r = await semQuedaDeRede(devolverAnuncioNaCentral(propertyId, v.motivo));
      if (!r.ok) return setErro(r.erro);
      setFeito("Devolvido: o dono vê o motivo no anúncio dele.");
      router.refresh();
    });
  }

  if (feito) {
    return (
      <p role="status" data-testid="revisao-feito" className="mt-4 rounded-lg bg-sage-100 px-3 py-2 text-sm text-forest">
        {feito}
      </p>
    );
  }

  return (
    <div className="mt-4">
      {!documentoAprovado && (
        <p data-testid="revisao-sem-documento" className="mb-3 text-sm text-ink">
          O documento ainda não está aprovado. Reveja-o em Documentos: aprovar o documento liberta o anúncio para esta revisão.
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row">
        <Button data-testid="revisao-aprovar" onClick={aprovar} disabled={pendente || !documentoAprovado} className="w-full sm:w-auto">
          Aprovar e pôr no ar
        </Button>
        {!devolvendo && (
          <Button data-testid="revisao-devolver" variant="outline" onClick={() => setDevolvendo(true)} disabled={pendente} className="w-full sm:w-auto">
            Devolver com o motivo
          </Button>
        )}
      </div>
      {devolvendo && (
        <div className="mt-3">
          <label htmlFor={`motivo-${propertyId}`} className="block text-sm font-semibold text-ink">
            O motivo (o dono vê este texto no anúncio dele)
          </label>
          <textarea
            id={`motivo-${propertyId}`}
            data-testid="revisao-motivo-campo"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            maxLength={MOTIVO_MAX}
            rows={3}
            className="mt-2 w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-ink"
          />
          <div className="mt-2 flex flex-col gap-2 sm:flex-row">
            <Button data-testid="revisao-confirmar-devolver" onClick={devolver} disabled={pendente} className="w-full sm:w-auto">
              Devolver ao dono
            </Button>
            <Button variant="tertiary" onClick={() => { setDevolvendo(false); setErro(null); }} disabled={pendente}>
              Cancelar
            </Button>
          </div>
        </div>
      )}
      {erro && (
        <p role="alert" data-testid="revisao-erro" className="mt-3 text-sm text-red-600">
          {erro}
        </p>
      )}
    </div>
  );
}
