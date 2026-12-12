"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { agirNaPendencia } from "@/lib/data/conforto-actions";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { MOTIVO_MAX } from "@/lib/central/registo-acoes";
import { TEXTO_CONTESTACAO_NOTA, validarMotivoDaDecisao } from "@/lib/central/contestacao-central";

/**
 * Central, fatia 2b (mockup, tela 5): decidir a contestação do padrão mínimo, sempre com o motivo. Sem motivo, a tela
 * não manda; o servidor e o banco (0401) recusam de novo. A decisão fica no registo de acções e os dois lados a leem.
 */
export function DecidirContestacao({ id }: { id: string }) {
  const [pendente, iniciar] = useTransition();
  const [motivo, setMotivo] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const router = useRouter();
  const decidir = (decisao: "procedente" | "improcedente") => {
    const v = validarMotivoDaDecisao(motivo);
    if (!v.ok) return setMsg({ ok: false, t: v.erro });
    iniciar(async () => {
      const r = await semQuedaDeRede(agirNaPendencia(id, "decidir", { decisao, motivo }));
      setMsg(r.ok ? { ok: true, t: r.mensagem ?? "Decisão registrada." } : { ok: false, t: r.erro });
      if (r.ok) router.refresh();
    });
  };
  return (
    <div className="space-y-2 pt-1">
      <label htmlFor={`motivo-contestacao-${id}`} className="block text-xs font-semibold text-ink">
        O motivo (o dono e o morador leem este texto)
      </label>
      <textarea
        id={`motivo-contestacao-${id}`}
        data-testid="contestacao-motivo"
        value={motivo}
        onChange={(e) => setMotivo(e.target.value)}
        maxLength={MOTIVO_MAX}
        rows={2}
        className="w-full rounded-lg border border-line bg-white px-3 py-2 text-base text-ink"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" variant="secondary" disabled={pendente} onClick={() => decidir("procedente")} data-testid="contestacao-procedente">
          Procedente
        </Button>
        <Button size="sm" variant="outline" disabled={pendente} onClick={() => decidir("improcedente")} data-testid="contestacao-improcedente">
          Improcedente
        </Button>
      </div>
      {msg && (
        <p role={msg.ok ? "status" : "alert"} data-testid={msg.ok ? "contestacao-feito" : "contestacao-erro"} className={msg.ok ? "text-xs text-ink" : "text-xs text-red-700"}>
          {msg.t}
        </p>
      )}
      <p data-testid="contestacao-nota" className="text-xs leading-relaxed text-muted">
        {TEXTO_CONTESTACAO_NOTA}
      </p>
    </div>
  );
}
