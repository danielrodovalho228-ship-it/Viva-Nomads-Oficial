"use client";

import { plural } from "@/lib/plural";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ConfirmarNaPagina } from "@/components/ui/confirmar-na-pagina";
import { encerrarJornadasDeTeste } from "@/lib/data/jornada-teste-actions";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { textoRetidos } from "@/lib/estadia/encerramento";

/** "Encerrar jornadas de teste" (Prompt 29, item 2): confirmação na página, resultado sempre escrito na tela. */
export function EncerrarJornadasTeste() {
  const router = useRouter();
  const [msg, setMsg] = useState<{ ok: boolean; texto: string } | null>(null);
  return (
    <div>
      <p className="mb-3 text-sm text-muted">
        Encerra os contratos ativos de teste (anúncio [TESTE…] e morador de teste) de todos os anúncios de teste. Conta real nunca é tocada.
      </p>
      <ConfirmarNaPagina
        aviso="Encerrar todas as jornadas de teste ativas? Os contratos de teste ativos passam para encerrados."
        confirmar="Encerrar jornadas"
        testid="encerrar-jornadas"
        onConfirmar={async () => {
          const r = await semQuedaDeRede(encerrarJornadasDeTeste());
          setMsg(
            r.ok
              ? {
                  ok: true,
                  // E1289: os não assinados são cancelados (PROPOSTA DE TEXTO a contagem e a frase dos retidos).
                  texto: `${r.encerrados} ${r.encerrados === 1 ? "contrato de teste encerrado" : "contratos de teste encerrados"} em ${r.anuncios} ${r.anuncios === 1 ? "anúncio" : "anúncios"} de teste.${r.cancelados ? ` ${r.cancelados} ${plural(r.cancelados, "contrato de teste cancelado: ainda não tinha", "contratos de teste cancelados: ainda não tinham")} as duas assinaturas.` : ""}${r.retidos ? ` ${textoRetidos(r.retidos)}` : ""}`,
                }
              : { ok: false, texto: r.error }
          );
          router.refresh();
        }}
      >
        Encerrar jornadas de teste
      </ConfirmarNaPagina>
      {msg && (
        <p role="status" className={msg.ok ? "mt-3 text-sm text-forest" : "mt-3 text-sm text-red-700"} data-testid="encerrar-jornadas-resultado">
          {msg.texto}
        </p>
      )}
    </div>
  );
}
