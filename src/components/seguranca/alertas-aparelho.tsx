"use client";

import { useEffect, useState } from "react";
import { Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { meusAlertasDeAparelho, minhaTravaDeDinheiro, responderAlerta, type AlertaAparelho } from "@/lib/data/aparelho-novo-actions";
import { MSG_DINHEIRO_PARADO, TEXTOS_ALERTA, avisoDepoisDoNaoFuiEu, fecharAsOutras, travadoDepoisDoNaoFuiEu } from "@/lib/seguranca/aparelho-novo";

/**
 * Segurança F2c — no topo de Conta › Segurança: cada entrada num aparelho novo, com "Fui eu" e "Não fui eu"; e, com a
 * trava do dinheiro ativa, o aviso de que as mudanças de dinheiro estão paradas. "Não fui eu": o servidor trava o
 * dinheiro e fecha a sessão do alerta; aqui fecham-se as outras sessões (este aparelho fica) e pede-se a troca da senha.
 */
export function AlertasAparelho() {
  const [alertas, setAlertas] = useState<AlertaAparelho[]>([]);
  const [travado, setTravado] = useState(false);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    let vivo = true;
    meusAlertasDeAparelho()
      .then((r) => vivo && r.ok && setAlertas(r.alertas))
      .catch(() => undefined);
    minhaTravaDeDinheiro()
      .then((r) => vivo && setTravado(r.ativa))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, []);

  async function responder(id: string, resposta: "fui_eu" | "nao_fui_eu") {
    setOcupado(id);
    setErro(null);
    const r = await responderAlerta({ id, resposta }).catch(() => ({ ok: false as const, erro: "Sem conexão. Tente de novo." }));
    if (!r.ok) {
      setOcupado(null);
      return setErro(r.erro);
    }
    let texto: string;
    if (r.resposta === "nao_fui_eu") {
      // Só se promete o que se confirmou: o fecho das outras sessões e a trava (se ligada) vêm do resultado.
      const sb = createClient();
      const outrasFechadas = sb ? await fecharAsOutras((o) => sb.auth.signOut(o)) : false;
      setTravado((t) => t || travadoDepoisDoNaoFuiEu(r.trava));
      texto = avisoDepoisDoNaoFuiEu({ outrasFechadas, trava: r.trava });
    } else texto = r.aviso;
    setOcupado(null);
    setAlertas((l) => l.filter((a) => a.id !== id));
    setAviso(texto);
  }

  if (alertas.length === 0 && !travado && !aviso && !erro) return null;

  return (
    <Panel title={TEXTOS_ALERTA.titulo} data-testid="alertas-aparelho">
      {alertas.length > 0 && <p className="text-sm text-ink">{TEXTOS_ALERTA.explicacao}</p>}
      <ul className="mt-2 divide-y divide-line">
        {alertas.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-3" data-testid={`alerta-${a.id}`}>
            <span className="min-w-0">
              <span className="block text-base font-semibold text-ink">{a.aparelho}</span>
              {a.quando && <span className="block text-sm text-muted">Entrou em {a.quando}</span>}
            </span>
            <span className="flex gap-2">
              <Button variant="secondary" size="sm" disabled={ocupado === a.id} onClick={() => void responder(a.id, "fui_eu")} data-testid={`alerta-fui-eu-${a.id}`}>
                {TEXTOS_ALERTA.fuiEu}
              </Button>
              <Button variant="destructive" size="sm" disabled={ocupado === a.id} onClick={() => void responder(a.id, "nao_fui_eu")} data-testid={`alerta-nao-fui-eu-${a.id}`}>
                {TEXTOS_ALERTA.naoFuiEu}
              </Button>
            </span>
          </li>
        ))}
      </ul>
      {aviso && (
        <p role="status" className="mt-3 text-sm text-ink" data-testid="alerta-aviso">
          {aviso}{" "}
          <a href="#trocar-senha" className="font-semibold underline underline-offset-4">
            Trocar a senha
          </a>
        </p>
      )}
      {travado && (
        <p className="mt-3 text-sm font-semibold text-amber-900" data-testid="dinheiro-parado">
          {MSG_DINHEIRO_PARADO}
        </p>
      )}
      {erro && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          {erro}
        </p>
      )}
    </Panel>
  );
}
