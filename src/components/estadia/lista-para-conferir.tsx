"use client";

/*
  Check-in, tela 5 — a lista do que conferir, por cômodo (ordem do Gerente de 15/12/2026): em cada item, a nota de quem
  registou como foi escrita, o estado e a foto; e, para o lado que confere, "Confere" e "Contesta com foto". O contador
  (aceites, contestados, por conferir) e o prazo de hoje ficam no topo. Nada aqui é sugestão automática: só as notas e
  as respostas das partes.
*/
import Link from "@/components/ui/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { responderItemConferencia } from "@/lib/data/conferencia-actions";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { EST } from "@/lib/estadia/tela5-estilo";
import { TEXTOS_CONTESTACAO as T, type Contador, type SituacaoItem } from "@/lib/estadia/conferencia-item-a-item";
import type { TipoConferencia } from "@/lib/conferencia";

export interface ItemParaConferir {
  id: string;
  descricao: string;
  estado: string | null;
  fotoUrl: string | null;
  situacao: SituacaoItem;
  resposta: { motivo: string | null; fotoUrl: string | null } | null;
}

export interface ListaParaConferirProps {
  contratoId: string;
  tipo: TipoConferencia;
  comodos: { comodo: string; itens: ItemParaConferir[] }[];
  contador: Contador;
  /** "até 12/04 às 23:59, horário de Brasília" (textoPrazoConferencia), ou vazio. */
  prazo: string;
  /** Quem lê é o lado que confere e ainda pode responder. */
  podeResponder: boolean;
  /** "Quem confere é o morador." (para quem capturou ou com o prazo encerrado) */
  aviso: string | null;
  /** A rota desta lista: a contestação de um item é `<base>?item=<id>`. Texto, não função (as props vêm do servidor). */
  hrefContestarBase: string;
}

const CARTAO = EST.cartao;
const SITUACAO: Record<SituacaoItem, { rotulo: string; cor: string }> = {
  aceite: { rotulo: "Aceite", cor: "border-[#177245] text-[#177245]" },
  contestado: { rotulo: "Contestado", cor: "border-[#b45309] text-[#b45309]" },
  por_conferir: { rotulo: "Por conferir", cor: "border-[#cfd9d3] text-[#6b7d74]" },
};

function Confere({ contratoId, tipo, itemId }: { contratoId: string; tipo: TipoConferencia; itemId: string }) {
  const router = useRouter();
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  return (
    <>
      <button
        type="button"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            setErro(null);
            const r = await semQuedaDeRede(responderItemConferencia({ contratoId, tipo, itemId, decisao: "confere" }));
            if (!r.ok) return setErro(r.error);
            router.refresh();
          })
        }
        className="inline-flex min-h-11 flex-1 items-center justify-center rounded-[12px] bg-[#0b5136] px-4 text-[15px] font-[800] text-white disabled:opacity-60"
        data-testid="item-confere"
      >
        {T.confere}
      </button>
      {erro && (
        <p role="alert" className="basis-full text-sm font-semibold text-red-700" data-testid="item-erro">
          {erro}
        </p>
      )}
    </>
  );
}

export function ListaParaConferir(p: ListaParaConferirProps) {
  const numeros: [string, number, string][] = [
    ["Aceites", p.contador.aceites, "contador-aceites"],
    ["Contestados", p.contador.contestados, "contador-contestados"],
    ["Por conferir", p.contador.porConferir, "contador-por-conferir"],
  ];
  return (
    <div className={EST.lista} data-testid="lista-para-conferir">
      <section className={CARTAO} data-testid="conferir-contador">
        <dl className="grid grid-cols-3 gap-3 text-center">
          {numeros.map(([rotulo, n, id]) => (
            <div key={id}>
              <dt className="text-[12.5px] text-[#6b7d74]">{rotulo}</dt>
              <dd className="mt-1 text-[20px] font-[800]" data-testid={id}>
                {n}
              </dd>
            </div>
          ))}
        </dl>
        {p.prazo && (
          <p className="mt-3 text-[13px] leading-[1.5] text-[#40534b]" data-testid="conferir-prazo">
            Prazo para conferir: {p.prazo}.
          </p>
        )}
        {p.aviso && (
          <p className="mt-2 text-[13px] leading-[1.5] text-[#40534b]" data-testid="conferir-aviso">
            {p.aviso}
          </p>
        )}
      </section>
      {p.comodos.length === 0 && (
        <p className="text-[14px] text-[#40534b]" data-testid="conferir-vazio">
          Ainda não há itens registados para conferir.
        </p>
      )}
      {p.comodos.map((c) => (
        <section key={c.comodo} className={CARTAO} data-testid="conferir-comodo">
          <h2 className="text-[16.5px] font-[800]">{c.comodo}</h2>
          <ul className="mt-2 divide-y divide-[#e4eae6]">
            {c.itens.map((i) => (
              <li key={i.id} className="py-3" data-testid="conferir-item" data-situacao={i.situacao}>
                <div className="flex gap-3">
                  {i.fotoUrl && (
                    // eslint-disable-next-line @next/next/no-img-element -- link protegido e temporário (E640)
                    <img src={i.fotoUrl} alt="" className={EST.miniatura} />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="whitespace-pre-line break-words text-[14px] leading-[1.55] text-[#33523f]" data-testid="conferir-nota">
                      {i.descricao}
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-[12.5px] text-[#6b7d74]">
                      {i.estado && <span>{i.estado}</span>}
                      <span className={`${EST.selo} ${SITUACAO[i.situacao].cor}`}>{SITUACAO[i.situacao].rotulo}</span>
                    </p>
                    {i.resposta?.motivo && (
                      <p className="mt-2 whitespace-pre-line break-words text-[13px] leading-[1.5] text-[#40534b]" data-testid="conferir-motivo">
                        Motivo: {i.resposta.motivo}
                      </p>
                    )}
                    {i.resposta?.fotoUrl && (
                      // eslint-disable-next-line @next/next/no-img-element -- link protegido e temporário (E640)
                      <img src={i.resposta.fotoUrl} alt="Foto de quem contestou" className={EST.miniaturaResposta} />
                    )}
                  </div>
                </div>
                {p.podeResponder && i.situacao === "por_conferir" && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Confere contratoId={p.contratoId} tipo={p.tipo} itemId={i.id} />
                    <Link
                      href={`${p.hrefContestarBase}?item=${encodeURIComponent(i.id)}`}
                      className="inline-flex min-h-11 flex-1 items-center justify-center rounded-[12px] border-[1.6px] border-[#0b5136] bg-white px-4 text-[15px] font-[800] text-[#0b5136]"
                      data-testid="item-contesta"
                    >
                      {T.contestaComFoto}
                    </Link>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
