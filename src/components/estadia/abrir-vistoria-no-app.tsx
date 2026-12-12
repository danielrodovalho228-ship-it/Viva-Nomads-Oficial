"use client";

import { useEffect, useState } from "react";
import { ClipboardCheck } from "lucide-react";
import { appPiloto, mensagemAbrirVistoria, type AppNaPagina, type FluxoDaVistoria } from "@/lib/vistoria-guiada/ponte-app";

type Casca = { ReactNativeWebView?: { postMessage: (m: string) => void }; VivaNomadsApp?: AppNaPagina };

/**
 * Vistoria guiada (teste do piloto): pede ao app que abra a vistoria, pela ponte "abrir-vistoria". A página só o desenha
 * com a chave do piloto (a conta na lista do piloto, conferida no servidor); e ele só aparece dentro do
 * app, onde há a casca que escuta a mensagem. No navegador, nada se vê. E só no app PILOTO (a marca do app #78, no
 * User-Agent ou em window.VivaNomadsApp): o app de produção ignora o pedido, e o botão não abriria nada.
 */
export function AbrirVistoriaNoApp({ conta }: { conta: string }) {
  const [noApp, setNoApp] = useState(false);
  const [piloto, setPiloto] = useState(false);
  useEffect(() => {
    const casca = (window as unknown as Casca).ReactNativeWebView;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setNoApp(document.documentElement.getAttribute("data-app") === "1" && typeof casca?.postMessage === "function");
    setPiloto(appPiloto({ userAgent: navigator.userAgent, app: (window as unknown as Casca).VivaNomadsApp }));
  }, []);
  if (!noApp) return null;
  if (!piloto) return null;
  return (
    <PedidosDaVistoria
      conta={conta}
      enviar={(m) => (window as unknown as Casca).ReactNativeWebView?.postMessage(m)}
    />
  );
}

const PEDIDOS: { fluxo: FluxoDaVistoria; rotulo: string }[] = [
  { fluxo: "entrada", rotulo: "Vistoria de entrada" },
  { fluxo: "saida", rotulo: "Vistoria de saída" },
];

/** Os dois pedidos (entrada e saída). `enviar` é a ponte; separado para o teste medir a mensagem. */
export function PedidosDaVistoria({ conta, enviar }: { conta: string; enviar: (m: string) => void }) {
  return (
    <section className="rounded-xl border border-line bg-white p-4" data-testid="estadia-vistoria-piloto" aria-labelledby="vistoria-piloto-titulo">
      <h2 id="vistoria-piloto-titulo" className="font-title text-base font-semibold text-ink">
        Vistoria guiada
      </h2>
      <p className="mt-1 text-sm text-muted">Teste do piloto: abre no aplicativo, com dados de exemplo.</p>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        {PEDIDOS.map(({ fluxo, rotulo }) => (
          <button
            key={fluxo}
            type="button"
            data-testid={`abrir-vistoria-${fluxo}`}
            className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-ink"
            onClick={() => enviar(mensagemAbrirVistoria(fluxo, conta))}
          >
            <ClipboardCheck className="h-4 w-4" aria-hidden /> {rotulo}
          </button>
        ))}
      </div>
    </section>
  );
}
