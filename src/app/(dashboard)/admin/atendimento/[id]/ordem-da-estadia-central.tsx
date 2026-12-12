"use client";
/*
  E1470 F3 — a Central vê o mesmo chamado da estadia (detalhe E1098): a ordem ligada, a conversa das duas partes e a
  caixa da equipe. A equipe escreve quando um dos lados pediu ajuda ou quando o prazo passou (o servidor confere de novo).
*/
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import {
  falarNoChamadoComoEquipe,
  type OrdemNaCentral,
} from "@/lib/data/chamados-estadia-actions";
import { SO_STATUS_META, type SOStatus } from "@/lib/service-orders";
import { dataHoraBRT } from "@/lib/datas-brasilia";
import { TEXTO_EQUIPE_NO_CHAMADO } from "@/lib/chamados-estadia/resolucao";

const AUTOR = {
  inquilino: "Morador",
  proprietario: "Proprietário",
  equipe: "Equipe Viva",
} as const;

export function OrdemDaEstadiaCentral({
  chamadoId,
  ordem,
}: {
  chamadoId: string;
  ordem: OrdemNaCentral;
}) {
  const router = useRouter();
  const enviando = useRef(false);
  const [texto, setTexto] = useState("");
  const [saving, setSaving] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando.current) return;
    enviando.current = true;
    setSaving(true);
    setErro(null);
    const r = await semQuedaDeRede(falarNoChamadoComoEquipe(chamadoId, texto));
    setSaving(false);
    enviando.current = false;
    if (!r.ok) return setErro(r.error);
    setTexto("");
    router.refresh();
  }

  const status =
    SO_STATUS_META[ordem.status as SOStatus]?.label ?? ordem.status;
  return (
    <section
      className="mt-4 rounded-xl border border-line bg-white p-3"
      data-testid="central-ordem-estadia"
    >
      <p className="text-sm font-semibold text-ink">Chamado da estadia</p>
      <p className="mt-1 text-xs text-muted">
        <span data-testid="central-ordem-status">{status}</span> · aberto em{" "}
        {dataHoraBRT(ordem.abertaEm)}
      </p>
      <p className="mt-2 break-words text-sm text-ink">{ordem.descricao}</p>
      {ordem.equipeNoChamado && (
        <p
          className="mt-2 text-xs font-semibold text-forest"
          data-testid="central-ordem-equipe-no-chamado"
        >
          {TEXTO_EQUIPE_NO_CHAMADO}
        </p>
      )}
      <ul className="mt-3 space-y-2" data-testid="central-ordem-mensagens">
        {ordem.mensagens.length === 0 && (
          <li className="text-xs text-muted">
            Ainda sem mensagens entre as partes.
          </li>
        )}
        {ordem.mensagens.map((m) => (
          <li
            key={m.id}
            data-autor={m.autor}
            className={
              m.autor === "equipe"
                ? "rounded-lg bg-forest/5 px-3 py-2 text-sm"
                : "rounded-lg bg-sage-100 px-3 py-2 text-sm"
            }
          >
            <span className="block text-xs text-muted">
              {AUTOR[m.autor]} · {dataHoraBRT(m.criadoEm)}
            </span>
            <span className="block whitespace-pre-wrap break-words text-ink">
              {m.texto}
            </span>
          </li>
        ))}
      </ul>
      {ordem.equipePode ? (
        <form onSubmit={enviar} className="mt-3 space-y-2">
          <label className="block text-xs text-muted">
            Mensagem da equipe (as duas partes leem e são avisadas)
            <textarea
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              maxLength={2000}
              rows={2}
              className="mt-1 w-full rounded-lg border border-sage-200 bg-white px-2 py-1 text-sm text-ink"
              data-testid="central-ordem-texto"
            />
          </label>
          {erro && (
            <p
              role="alert"
              className="text-xs text-red-700"
              data-testid="central-ordem-erro"
            >
              {erro}
            </p>
          )}
          <Button
            type="submit"
            size="sm"
            variant="secondary"
            disabled={saving}
            data-testid="central-ordem-enviar"
          >
            Falar no chamado
          </Button>
        </form>
      ) : (
        <p
          className="mt-3 text-xs text-muted"
          data-testid="central-ordem-espera"
        >
          A equipe entra no chamado quando um dos lados pede ajuda ou quando o
          prazo passa.
        </p>
      )}
    </section>
  );
}
