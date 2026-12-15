"use client";

/*
  E1458 · B. Confirmar a identidade — quem liga as 4 telas ao servidor. A tela vem de telaIdentidade(estado, passo): com
  o laudo válido, o selo; sem ele, o passo em curso. A captura é o passo hospedado da CAF: no laboratório é simulada
  (o "Tirar a foto" só avança), e a conferência é a de hoje (/api/caf/verify grava só o resultado; /api/caf/status lê o
  estado da fonte única). Sem a captura ligada, a tela diz que ainda não dá — nunca finge.
*/
import { useState } from "react";
import type { ChaveIdentidade, EstadoIdentidade } from "@/lib/identidade/estado";
import { TEXTOS_IDENTIDADE, quandoConfirmada, telaIdentidade, type PassoIdentidade } from "@/lib/identidade/confirmar";
import { TelaConfirmada, TelaDocumento, TelaPorque, TelaSelfie } from "./telas-identidade";

export function ConfirmarIdentidade({
  nome,
  voltarHref,
  estadoInicial,
  quandoInicial,
  capturaSimulada,
}: {
  nome: string;
  voltarHref: string;
  estadoInicial: ChaveIdentidade;
  quandoInicial: string;
  capturaSimulada: boolean;
}) {
  const [passo, setPasso] = useState<PassoIdentidade>("porque");
  const [estado, setEstado] = useState<ChaveIdentidade>(estadoInicial);
  const [quando, setQuando] = useState(quandoInicial);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const tela = telaIdentidade(estado, passo);

  const ir = (p: PassoIdentidade) => {
    setErro(null);
    setPasso(p);
  };

  const conferir = async () => {
    if (!capturaSimulada) return setErro(TEXTOS_IDENTIDADE.indisponivel);
    setEnviando(true);
    setErro(null);
    try {
      const res = await fetch("/api/caf/verify", { method: "POST" });
      const r = (await res.json().catch(() => ({}))) as { error?: string; reprovacao?: { titulo: string; proximoPasso: string } | null };
      const st = (await fetch("/api/caf/status")
        .then((x) => (x.ok ? x.json() : null))
        .catch(() => null)) as { identidade?: EstadoIdentidade } | null;
      if (st?.identidade?.estado === "confirmada") {
        setQuando(quandoConfirmada(st.identidade.validoAte, new Date()));
        setEstado("confirmada");
      } else setErro(r.reprovacao ? `${r.reprovacao.titulo} ${r.reprovacao.proximoPasso}` : (r.error ?? TEXTOS_IDENTIDADE.erro));
    } catch {
      setErro(TEXTOS_IDENTIDADE.erro);
    } finally {
      setEnviando(false);
    }
  };

  if (tela === "confirmada") return <TelaConfirmada voltarHref={voltarHref} nome={nome} quando={quando} />;
  if (tela === "documento")
    return <TelaDocumento onVoltar={() => ir("porque")} onTirar={() => (capturaSimulada ? ir("selfie") : setErro(TEXTOS_IDENTIDADE.indisponivel))} enviando={enviando} erro={erro} />;
  if (tela === "selfie") return <TelaSelfie onVoltar={() => ir("documento")} onTirar={conferir} enviando={enviando} erro={erro} />;
  return <TelaPorque voltarHref={voltarHref} nome={nome} onComecar={() => ir("documento")} />;
}
