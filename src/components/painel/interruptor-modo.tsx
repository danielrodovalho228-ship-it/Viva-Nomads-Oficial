"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { salvarModo } from "@/lib/salvar-modo";
import { MODOS_DO_INICIO } from "@/lib/painel/inicio-morador";

/**
 * ESTACIONADO (E1487, emenda variante A, decisão do Daniel de 15/12): a troca de modo passou ao seletor do topo do menu
 * único. Este interruptor não é apagado, mas NENHUMA tela o desenha (trava e1487-seletor-modo-a.test.ts).
 *
 * E1467, fatia 1: o interruptor Morador | Proprietário, à vista no Início dos dois modos (antes vivia só na Conta). A troca
 * é a mesma da Conta: grava o modo no perfil e abre o Início do modo novo.
 */
export function InterruptorModo({ modo }: { modo: "owner" | "tenant" }) {
  const [trocando, setTrocando] = useState(false);
  async function trocar(alvo: "owner" | "tenant") {
    if (alvo === modo || trocando) return;
    setTrocando(true);
    await salvarModo(alvo).catch(() => {});
    window.location.assign("/dashboard");
  }
  return (
    <div role="group" aria-label="Modo" className="mt-3 flex rounded-xl bg-sage-100 p-1" data-testid="inicio-modo">
      {MODOS_DO_INICIO.map((m) => {
        const ativo = m.modo === modo;
        return (
          <button
            key={m.modo}
            type="button"
            aria-pressed={ativo}
            disabled={trocando}
            onClick={() => trocar(m.modo)}
            data-testid={`inicio-modo-${m.modo === "owner" ? "proprietario" : "morador"}`}
            className={cn("min-h-11 flex-1 rounded-lg px-3 text-sm", ativo ? "bg-forest font-semibold text-white" : "text-muted hover:text-ink")}
          >
            {m.rotulo}
          </button>
        );
      })}
    </div>
  );
}
