"use client";

/*
  E1261 PR 2 — os descontos do parecer, no cartão do contrato do DONO, com a retirada (ESPEC-E1261 v18, 4.3 e 10.8; lote 25).
  Cada item com o valor, o tipo, o cômodo e a resposta do morador; "Retirar este desconto" em cada um que ainda conta, até a
  caução ficar devolvida (I33); a confirmação com "Retirar" e "Manter" — no último item, a do ponto 3 (I32). O retirado
  aparece com o valor riscado e a linha da data, sem botões; com todos retirados, o {motivo} novo. Retirar não se desfaz.
*/
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { retirarDescontoDaCaucao } from "@/lib/data/resposta-caucao-actions";
import { brl } from "@/lib/caucao/devolucao-maquina";
import {
  BOTOES_DA_RETIRADA,
  MOTIVO_DESCONTOS_RETIRADOS,
  ROTULO_RETIRAR,
  confirmacaoDaRetirada,
  linhaRetiradoEm,
  podeRetirar,
  textoRespostaDada,
  type DescontosView,
} from "@/lib/caucao/resposta";

export function DescontosDoDono({ view }: { view: DescontosView }) {
  const router = useRouter();
  const [confirmando, setConfirmando] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);
  if (!view.itens.length) return null;
  const todosRetirados = view.itens.every((i) => i.status === "retirado");

  async function retirar(itemId: string) {
    setErro(null);
    setOcupado(true);
    try {
      const r = await retirarDescontoDaCaucao({ contratoId: view.contratoId!, itemId });
      if (!r.ok) return setErro(r.error);
      setFeito(r.texto);
      setConfirmando(null);
      router.refresh();
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-sage-200 bg-white p-3" data-testid="descontos-dono">
      {todosRetirados && <p className="text-sm text-ink">{MOTIVO_DESCONTOS_RETIRADOS}</p>}
      <ul className="space-y-2">
        {view.itens.map((i) => {
          const retirado = i.status === "retirado";
          const resposta = retirado ? i.statusAntes : i.status;
          return (
            <li key={i.id} className="rounded-lg border border-sage-200 p-3" data-testid="desconto-item">
              <p className="text-sm text-ink">
                <span className={retirado ? "line-through" : "font-semibold"}>{brl(i.valor)}</span> · {i.tipo}, {i.comodo}
              </p>
              {/* Lote 34 (dúvida 3): a resposta do morador, com a frase do dono que a lê. */}
              {(resposta === "aceito" || resposta === "contestado") && (
                <p className="text-xs text-muted" data-testid="desconto-resposta">
                  {textoRespostaDada({ papel: "dono", status: resposta, motivo: i.contestacao })}
                </p>
              )}
              {retirado && i.retiradoEm && (
                <p className="text-xs text-muted" data-testid="desconto-retirado">
                  {linhaRetiradoEm({ data: i.retiradoEm })}
                </p>
              )}
              {podeRetirar(view, i) && confirmando !== i.id && (
                <Button size="sm" variant="outline" className="mt-2" onClick={() => (setFeito(null), setConfirmando(i.id))} data-testid="desconto-retirar">
                  {ROTULO_RETIRAR}
                </Button>
              )}
              {podeRetirar(view, i) && confirmando === i.id && (
                <div className="mt-2 rounded-lg bg-sage-100 p-3" data-testid="desconto-confirmacao">
                  <p className="text-sm text-ink">{confirmacaoDaRetirada(view, i)}</p>
                  <div className="mt-2 flex gap-2">
                    <Button size="sm" disabled={ocupado} onClick={() => retirar(i.id)} data-testid="desconto-retirar-confirmar">
                      {BOTOES_DA_RETIRADA[0]}
                    </Button>
                    <Button size="sm" variant="outline" disabled={ocupado} onClick={() => setConfirmando(null)} data-testid="desconto-manter">
                      {BOTOES_DA_RETIRADA[1]}
                    </Button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {feito && (
        <p className="mt-2 text-sm text-ink" data-testid="desconto-feito">
          {feito}
        </p>
      )}
      {erro && <p className="mt-2 text-xs text-red-700">{erro}</p>}
    </div>
  );
}
