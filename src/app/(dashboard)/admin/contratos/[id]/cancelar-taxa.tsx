"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmarNaPagina } from "@/components/ui/confirmar-na-pagina";
import { cancelarTaxaPelaCentral } from "@/lib/data/estadia-actions";
import { semQuedaDeRede } from "@/lib/erro-de-rede";

/**
 * E1289 (acréscimo T, ESPEC-E1289-v4 secção 8.3): a escrita deliberada da linha "taxas a cancelar" da Central — cancela a
 * cobrança em aberto da taxa do contrato cancelado sem as duas assinaturas. PROPOSTA DE TEXTO: o botão, o aviso e o texto.
 */
export function CancelarTaxa({ contratoId, status }: { contratoId: string; status: "pendente" | "vencido" }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <div data-testid="admin-contrato-taxa-a-cancelar">
      <p className="mb-3 text-sm text-ink">
        Este contrato foi cancelado sem as duas assinaturas e a cobrança da taxa de serviço continua {status === "vencido" ? "vencida" : "pendente"}. Pela regra da Viva, essa taxa não é cobrada.
      </p>
      <ConfirmarNaPagina
        aviso="Cancelar a cobrança da taxa deste contrato? Se a taxa já tiver sido paga, nada muda."
        confirmar="Cancelar a cobrança"
        testid="cancelar-taxa"
        onConfirmar={async () => {
          const r = await semQuedaDeRede(cancelarTaxaPelaCentral(contratoId));
          setMsg(r.ok ? { ok: true, texto: r.valor } : { ok: false, texto: r.erro });
          router.refresh();
        }}
      >
        Cancelar a cobrança da taxa
      </ConfirmarNaPagina>
      {msg && (
        <p role="status" className={msg.ok ? "mt-3 text-sm text-forest" : "mt-3 text-sm text-red-700"} data-testid="cancelar-taxa-resultado">
          {msg.texto}
        </p>
      )}
    </div>
  );
}
