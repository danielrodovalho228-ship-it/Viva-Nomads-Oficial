"use client";

import { useCallback, useEffect, useState } from "react";
import { lerMeusMotivos, salvarMotivosEstadia } from "@/lib/data/perfil-actions";
import { validarMotivosEstadia } from "@/lib/anuncio/perto-motivo";
import { armazenamentoDoAparelho, gravarMotivosNoAparelho, lerMotivosDoAparelho } from "@/lib/anuncio/motivo-aparelho";

export interface MotivosEstadia {
  pronto: boolean;
  logado: boolean;
  motivos: string[] | null;
  saudeConsentida: boolean;
  /** Sem sessão: o navegador guarda a escolha? (false = bloqueado; a frase diz "vale só nesta visita"). */
  aparelho: boolean;
}

/** O armazenamento deste aparelho (null quando o navegador não deixa guardar). Só no cliente. */
const aparelho = () => armazenamentoDoAparelho(() => window.localStorage);

/**
 * E1454 fatia 3: o motivo da estadia de quem vê a página. Com sessão, o do perfil (vale nos outros anúncios); sem
 * sessão, o do aparelho. `guardar` usa a regra única (validarMotivosEstadia) e, com sucesso, o bloco reordena na hora.
 */
export function useMotivosEstadia() {
  const [estado, setEstado] = useState<MotivosEstadia>({ pronto: false, logado: false, motivos: null, saudeConsentida: false, aparelho: true });

  useEffect(() => {
    let vivo = true;
    lerMeusMotivos()
      .catch(() => ({ logado: false, motivos: null, saudeConsentida: false }))
      .then((r) => {
        if (!vivo) return;
        if (r.logado) return setEstado({ pronto: true, aparelho: true, ...r });
        const s = aparelho();
        setEstado({ pronto: true, logado: false, aparelho: s !== null, ...lerMotivosDoAparelho(s) });
      });
    return () => {
      vivo = false;
    };
  }, []);

  const guardar = useCallback(
    async (motivos: string[], consentimentoSaude: boolean): Promise<{ ok: boolean; erro?: string; soNestaVisita?: boolean }> => {
      if (estado.logado) {
        const r = await salvarMotivosEstadia({ motivos, consentimentoSaude });
        if (!r.ok) return { ok: false, erro: r.error };
        setEstado((e) => ({ ...e, motivos: r.motivos ?? motivos, saudeConsentida: (r.motivos ?? motivos).includes("tratamento_medico") }));
        return { ok: true };
      }
      const v = validarMotivosEstadia({ motivos, consentimentoSaude });
      if (!v.ok) return { ok: false, erro: v.erro };
      // Defeito do Zeus (14/12): grava e confere; se o navegador não guardou, a tela diz "só nesta visita".
      const guardou = gravarMotivosNoAparelho(aparelho(), { motivos: v.valor.motivos_estadia, saude: v.valor.saude });
      setEstado((e) => ({ ...e, motivos: v.valor.motivos_estadia, saudeConsentida: v.valor.saude, aparelho: guardou }));
      if (!guardou) return { ok: true, soNestaVisita: true };
      return { ok: true };
    },
    [estado.logado],
  );

  return { ...estado, guardar };
}
