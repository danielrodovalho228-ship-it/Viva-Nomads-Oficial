"use client";

/*
  E1458 · A. O Pix do morador — quem liga as 5 telas ao servidor. A tela vem de telaDoPix(cobrança, agora): o relógio
  conta a cada segundo e, com o código à espera, a tela pergunta ao servidor a cada 5 s ("esta tela muda sozinha").
*/
import { useCallback, useEffect, useState } from "react";
import { estadoDoPix, gerarCodigoPix, marcarPixCopiado } from "@/lib/data/pix-morador-actions";
import { quandoFoiPago, relogioPix, telaDoPix, type CobrancaPix } from "@/lib/pix-morador/pix";
import type { ResumoPix } from "@/lib/pix-morador/servidor";
import { TelaCodigoPix, TelaEscolherForma, TelaEsperaPix, TelaPixConfirmado, TelaPixExpirado, type FormaPagamento } from "./telas-pix";

export const INTERVALO_CONSULTA_MS = 5_000;

export function PagamentoPix({ resumo, inicial, agoraInicial }: { resumo: ResumoPix; inicial: CobrancaPix | null; agoraInicial: number }) {
  const [cobranca, setCobranca] = useState<CobrancaPix | null>(inicial);
  const [agora, setAgora] = useState(agoraInicial);
  const [forma, setForma] = useState<FormaPagamento>("pix");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const tela = telaDoPix(cobranca, agora);
  const esperando = tela === "codigo" || tela === "espera";

  useEffect(() => {
    if (!esperando) return;
    const relogio = setInterval(() => setAgora(Date.now()), 1_000);
    const consulta = setInterval(async () => {
      const r = await estadoDoPix(resumo.contratoId).catch(() => null);
      // O que o banco diz manda; o "copiei" desta visita fica (a tela não salta para a espera enquanto se paga).
      if (r?.ok && r.cobranca) setCobranca((c) => (c && r.cobranca && c.id === r.cobranca.id ? { ...r.cobranca, copiadoEm: c.copiadoEm ?? r.cobranca.copiadoEm } : r.cobranca));
    }, INTERVALO_CONSULTA_MS);
    return () => {
      clearInterval(relogio);
      clearInterval(consulta);
    };
  }, [esperando, resumo.contratoId]);

  const gerar = useCallback(async () => {
    setEnviando(true);
    setErro(null);
    const r = await gerarCodigoPix(resumo.contratoId).catch(() => null);
    setEnviando(false);
    if (r?.ok && r.cobranca) {
      setCopiado(false);
      setAgora(Date.now());
      setCobranca(r.cobranca);
    } else setErro(r && !r.ok ? r.error : "Não conseguimos gerar o código agora. Tente de novo em instantes.");
  }, [resumo.contratoId]);

  const copiar = useCallback(async () => {
    if (!cobranca) return;
    await navigator.clipboard?.writeText(cobranca.payload).catch(() => undefined);
    setCopiado(true);
    // O servidor lembra: quem voltar a esta tela depois de copiar abre já na espera.
    void marcarPixCopiado(resumo.contratoId).catch(() => null);
  }, [cobranca, resumo.contratoId]);

  const comum = { voltarHref: resumo.estadiaHref };
  if (tela === "escolher")
    return <TelaEscolherForma {...comum} contrato={resumo.contrato} valor={resumo.total} forma={forma} onForma={setForma} onContinuar={gerar} enviando={enviando} erro={erro} />;
  if (tela === "codigo" && cobranca)
    return <TelaCodigoPix {...comum} valor={resumo.total} relogio={relogioPix(cobranca.expiraEm, agora)} payload={cobranca.payload} qr={cobranca.qr} onCopiar={copiar} copiado={copiado} />;
  if (tela === "espera") return <TelaEsperaPix {...comum} valor={resumo.total} contrato={resumo.contrato} contratoHref={resumo.contratoHref} />;
  if (tela === "confirmado" && cobranca)
    return (
      <TelaPixConfirmado
        {...comum}
        quando={quandoFoiPago(cobranca.pagoEm ?? new Date(agora).toISOString())}
        itens={resumo.itens}
        total={resumo.total}
        caucao={resumo.caucao}
        instrucoesHref={resumo.estadiaHref}
      />
    );
  return <TelaPixExpirado {...comum} valor={resumo.total} contrato={resumo.contrato} onGerar={gerar} enviando={enviando} erro={erro} />;
}
