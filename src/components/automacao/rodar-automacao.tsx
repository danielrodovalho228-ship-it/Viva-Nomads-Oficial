"use client";

import { plural } from "@/lib/plural";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { rodarAutomacaoAgora } from "@/lib/automacao/acoes";
import { semQuedaDeRede } from "@/lib/erro-de-rede";

/** Admin: roda o passo diário do Prompt 38 na hora (de verdade só no laboratório ou com AUTOMACOES_ATIVO=1). */
export function RodarAutomacao() {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const rodar = () =>
    iniciar(async () => {
      const r = await semQuedaDeRede(rodarAutomacaoAgora());
      if (!r.ok) return setMsg(r.erro);
      const v = r.valor;
      setMsg(`${v.simulado ? "Simulação" : "Feito"}: ${v.automaticos} ${plural(v.automaticos, "pedido automático", "pedidos automáticos")}, ${v.sugestoesMorador} ${plural(v.sugestoesMorador, "sugestão", "sugestões")} ao morador, ${v.semResposta} ${plural(v.semResposta, "aviso", "avisos")} de 24 h.`);
      router.refresh();
    });
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button type="button" variant="secondary" size="sm" disabled={pendente} onClick={rodar} data-testid="rodar-automacao">
        {pendente ? "Rodando…" : "Rodar a automação de hoje"}
      </Button>
      {msg && (
        <p role="status" className="text-sm text-ink" data-testid="rodar-automacao-resultado">
          {msg}
        </p>
      )}
    </div>
  );
}
