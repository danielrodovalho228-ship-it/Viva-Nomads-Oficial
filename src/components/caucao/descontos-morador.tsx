"use client";

/*
  E1261 PR 2 — a resposta do morador, item a item (ESPEC-E1261 v18, 4.2, 10.1, 10.3, 10.8 e 10.9). Na tela de Minhas
  locações. Cada item com as duas fotos (entrada e saída, lado a lado), o valor, o tipo, o cômodo e o comprovante; a linha da
  fronteira fica fixa acima dos botões; "Contesto este desconto" abre o campo do motivo. Um envio só: o botão só abre com
  todos os itens marcados (I22). O item retirado aparece com o valor riscado e a data, sem botões.
  Os textos são todos do coordenador (lotes 20 a 26); a resposta dada, depois do envio, mostra-se com a frase de quem lê
  (lote 34).
*/
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { responderDescontosDaCaucao } from "@/lib/data/resposta-caucao-actions";
import { brl } from "@/lib/caucao/devolucao-maquina";
import {
  BOTOES_DA_RESPOSTA,
  LINHA_DA_FRONTEIRA,
  MOTIVO_DESCONTOS_RETIRADOS,
  MSG_MOTIVO_DA_CONTESTACAO,
  ROTULO_DO_MOTIVO,
  linhaRetiradoEm,
  msgRespostaForaDoPrazo,
  oQueOMoradorVe,
  textoBotaoEnviarRespostas,
  textoRespostaDada,
  type DescontosView,
  type ItemDaTela,
} from "@/lib/caucao/resposta";

type Marca = { resposta: "aceito" | "contestado"; motivo: string };
// PROPOSTA DE TEXTO: o link do comprovante de cada item (o coordenador não o escreveu).
export const ROTULO_VER_COMPROVANTE = "Ver o comprovante";
const campo = "mt-1 w-full rounded-lg border border-sage-200 bg-white px-2 py-2 text-sm text-ink outline-none focus:border-sage";

function Provas({ i }: { i: ItemDaTela }) {
  return (
    <div className="mt-2 grid grid-cols-2 gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- as fotos vêm pelo link protegido, sem o otimizador */}
      {i.fotoEntradaUrl ? <img src={i.fotoEntradaUrl} alt={`Entrada: ${i.comodo}`} className="aspect-[4/3] w-full rounded-lg object-cover" /> : <span />}
      {/* eslint-disable-next-line @next/next/no-img-element -- as fotos vêm pelo link protegido, sem o otimizador */}
      {i.fotoSaidaUrl ? <img src={i.fotoSaidaUrl} alt={`Saída: ${i.comodo}`} className="aspect-[4/3] w-full rounded-lg object-cover" /> : <span />}
    </div>
  );
}

function Cabeca({ i }: { i: ItemDaTela }) {
  const retirado = i.status === "retirado";
  return (
    <div>
      <p className="text-sm text-ink">
        <span className={retirado ? "line-through" : "font-semibold"}>{brl(i.valor)}</span> · {i.tipo}, {i.comodo}
      </p>
      {i.descricao && <p className="text-xs text-muted">{i.descricao}</p>}
      {retirado && i.retiradoEm && (
        <p className="text-xs text-muted" data-testid="desconto-retirado">
          {linhaRetiradoEm({ data: i.retiradoEm })}
        </p>
      )}
      {i.comprovanteUrl && !retirado && (
        <a href={i.comprovanteUrl} target="_blank" rel="noreferrer" className="text-xs text-sage underline">
          {ROTULO_VER_COMPROVANTE}
        </a>
      )}
    </div>
  );
}

export function RespostaDosDescontos({ view }: { view: DescontosView }) {
  const router = useRouter();
  const [marcas, setMarcas] = useState<Record<string, Marca>>({});
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [feito, setFeito] = useState<string | null>(null);
  const mostra = oQueOMoradorVe(view);
  if (mostra === "nada") return null;
  const contam = view.itens.filter((i) => i.status !== "retirado");
  const todosMarcados = contam.every((i) => marcas[i.id]);
  const aceitos = contam.filter((i) => marcas[i.id]?.resposta === "aceito").length;
  const contestados = contam.filter((i) => marcas[i.id]?.resposta === "contestado").length;
  const marcar = (id: string, m: Partial<Marca>) => setMarcas((x) => ({ ...x, [id]: { ...(x[id] ?? { resposta: "aceito", motivo: "" }), ...m } }));

  async function enviar() {
    setErro(null);
    if (contam.some((i) => marcas[i.id]?.resposta === "contestado" && marcas[i.id].motivo.trim().length < 5)) return setErro(MSG_MOTIVO_DA_CONTESTACAO);
    setOcupado(true);
    try {
      const r = await responderDescontosDaCaucao({
        contratoId: view.contratoId!,
        // Os itens que o morador viu, com a marca de cada um; a função separa os que o dono retirou entretanto (lote 26).
        respostas: contam.map((i) => ({ id: i.id, resposta: marcas[i.id].resposta, motivo: marcas[i.id].resposta === "contestado" ? marcas[i.id].motivo : null })),
      });
      if (!r.ok) return setErro(r.error);
      setFeito(r.texto);
      router.refresh();
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="mt-3 rounded-xl border border-sage-200 bg-white p-3" data-testid="descontos-morador">
      {mostra === "liberado_por_retirada" && <p className="text-sm text-ink">{MOTIVO_DESCONTOS_RETIRADOS}</p>}
      {mostra === "prazo_encerrado" && view.contestarAte && <p className="text-sm text-ink">{msgRespostaForaDoPrazo({ contestarAte: new Date(view.contestarAte) })}</p>}
      {/* 10.1: a linha da fronteira, fixa acima dos botões. */}
      {mostra === "responder" && !feito && (
        <p className="text-xs text-muted" data-testid="descontos-fronteira">
          {LINHA_DA_FRONTEIRA}
        </p>
      )}
      <ul className="mt-2 space-y-3">
        {view.itens.map((i) => {
          const m = marcas[i.id];
          const podeResponder = mostra === "responder" && !feito && i.status !== "retirado";
          return (
            <li key={i.id} className="rounded-lg border border-sage-200 p-3" data-testid="desconto-item">
              <Cabeca i={i} />
              {i.status !== "retirado" && <Provas i={i} />}
              {!podeResponder && (i.status === "aceito" || i.status === "contestado") && (
                <p className="mt-2 text-xs text-ink" data-testid="desconto-resposta">
                  {textoRespostaDada({ papel: "morador", status: i.status, motivo: i.contestacao })}
                </p>
              )}
              {podeResponder && (
                <div className="mt-2">
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant={m?.resposta === "aceito" ? "primary" : "outline"} onClick={() => marcar(i.id, { resposta: "aceito" })} data-testid="desconto-aceito">
                      {BOTOES_DA_RESPOSTA[0]}
                    </Button>
                    <Button size="sm" variant={m?.resposta === "contestado" ? "primary" : "outline"} onClick={() => marcar(i.id, { resposta: "contestado" })} data-testid="desconto-contesto">
                      {BOTOES_DA_RESPOSTA[1]}
                    </Button>
                  </div>
                  {m?.resposta === "contestado" && (
                    <label className="mt-2 block text-xs text-muted">
                      {ROTULO_DO_MOTIVO}
                      <textarea className={campo} rows={3} maxLength={500} value={m.motivo} onChange={(e) => marcar(i.id, { motivo: e.target.value })} data-testid="desconto-motivo" />
                    </label>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {mostra === "responder" && !feito && (
        <Button size="sm" className="mt-3" disabled={ocupado || !todosMarcados} onClick={enviar} data-testid="descontos-enviar">
          {textoBotaoEnviarRespostas({ aceitos, contestados })}
        </Button>
      )}
      {feito && (
        <p className="mt-2 text-sm text-ink" data-testid="descontos-feito">
          {feito}
        </p>
      )}
      {erro && <p className="mt-2 text-xs text-red-700">{erro}</p>}
    </div>
  );
}
