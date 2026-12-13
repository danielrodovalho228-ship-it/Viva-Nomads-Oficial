"use client";

import { useCallback, useEffect, useState } from "react";
import { lerMeusMotivos, salvarMotivosEstadia } from "@/lib/data/perfil-actions";
import { CHAVE_MOTIVOS_APARELHO, motivosGuardados, validarMotivosEstadia } from "@/lib/anuncio/perto-motivo";

export interface MotivosEstadia {
  pronto: boolean;
  logado: boolean;
  motivos: string[] | null;
  saudeConsentida: boolean;
}

/** Sem sessão: a escolha fica neste aparelho, com a mesma regra (saúde só com a autorização). */
function lerDoAparelho(): Omit<MotivosEstadia, "pronto" | "logado"> {
  try {
    const j = JSON.parse(window.localStorage.getItem(CHAVE_MOTIVOS_APARELHO) ?? "null") as { motivos?: unknown; saude?: unknown } | null;
    if (!j) return { motivos: null, saudeConsentida: false };
    const saude = j.saude === true;
    return { motivos: motivosGuardados({ motivos_estadia: j.motivos, motivo_saude_consentido_em: saude ? "aparelho" : null, motivo_estadia: null }), saudeConsentida: saude };
  } catch {
    return { motivos: null, saudeConsentida: false };
  }
}

/**
 * E1454 fatia 3: o motivo da estadia de quem vê a página. Com sessão, o do perfil (vale nos outros anúncios); sem
 * sessão, o do aparelho. `guardar` usa a regra única (validarMotivosEstadia) e, com sucesso, o bloco reordena na hora.
 */
export function useMotivosEstadia() {
  const [estado, setEstado] = useState<MotivosEstadia>({ pronto: false, logado: false, motivos: null, saudeConsentida: false });

  useEffect(() => {
    let vivo = true;
    lerMeusMotivos()
      .catch(() => ({ logado: false, motivos: null, saudeConsentida: false }))
      .then((r) => {
        if (!vivo) return;
        setEstado(r.logado ? { pronto: true, ...r } : { pronto: true, logado: false, ...lerDoAparelho() });
      });
    return () => {
      vivo = false;
    };
  }, []);

  const guardar = useCallback(
    async (motivos: string[], consentimentoSaude: boolean): Promise<{ ok: boolean; erro?: string }> => {
      if (estado.logado) {
        const r = await salvarMotivosEstadia({ motivos, consentimentoSaude });
        if (!r.ok) return { ok: false, erro: r.error };
        setEstado((e) => ({ ...e, motivos: r.motivos ?? motivos, saudeConsentida: (r.motivos ?? motivos).includes("tratamento_medico") }));
        return { ok: true };
      }
      const v = validarMotivosEstadia({ motivos, consentimentoSaude });
      if (!v.ok) return { ok: false, erro: v.erro };
      try {
        window.localStorage.setItem(CHAVE_MOTIVOS_APARELHO, JSON.stringify({ motivos: v.valor.motivos_estadia, saude: v.valor.saude }));
      } catch {
        // Sem armazenamento (modo privado): a ordem muda nesta visita.
      }
      setEstado((e) => ({ ...e, motivos: v.valor.motivos_estadia, saudeConsentida: v.valor.saude }));
      return { ok: true };
    },
    [estado.logado],
  );

  return { ...estado, guardar };
}
