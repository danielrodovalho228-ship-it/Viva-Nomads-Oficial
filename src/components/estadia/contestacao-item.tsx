"use client";

/*
  Check-in, tela 5 — a contestação de UM item, fiel à tela 5 do mockup checkin-checkout-completo ("Contestação"):
  o item com a nota de quem registou (como foi escrita), as fotos de entrada e de saída lado a lado, o motivo, a nota
  da Viva, "Enviar contestação" e o rodapé. A foto de quem contesta é opcional (o botão no canto do campo).
  As medidas são as do mockup (celular e, a partir de lg, computador); o enquadramento (margens da página) é de quem
  a mostra: a rota da estadia ou o protótipo do laboratório (a prova de fidelidade, t2475).
*/
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { enviarFotoConferencia, responderItemConferencia } from "@/lib/data/conferencia-actions";
import { TEXTOS_CONTESTACAO as T, fraseDoItemContestado } from "@/lib/estadia/conferencia-item-a-item";
import type { TipoConferencia } from "@/lib/conferencia";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { EST } from "@/lib/estadia/tela5-estilo";

export interface ContestacaoItemProps {
  contratoId: string;
  tipo: TipoConferencia;
  itemId: string;
  /** "Sala · Vistoria de saída · Casa 3 quartos, Tibery" */
  contexto: string;
  /** O primeiro nome de quem registou o item. */
  quemRegistou: string;
  /** A nota do item, como foi escrita. */
  descricao: string;
  fotoEntrada: string | null;
  fotoSaida: string | null;
  voltar: string;
  /** Protótipo do laboratório: nada é enviado. */
  prototipo?: boolean;
}

function Foto({ url, rotulo, id }: { url: string | null; rotulo: string; id: string }) {
  return (
    <div className="flex-1" data-testid={id}>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- link protegido e temporário (E640), sem otimização
        <img src={url} alt={`Foto da ${rotulo.toLowerCase()}`} className={EST.foto} />
      ) : (
        <div className={EST.semFoto}>
          Sem foto {rotulo === T.fotoEntrada ? "na entrada" : "na saída"}
        </div>
      )}
      <p className={EST.rotuloFoto}>{rotulo}</p>
    </div>
  );
}

export function ContestacaoItem(p: ContestacaoItemProps) {
  const router = useRouter();
  const [motivo, setMotivo] = useState("");
  const [foto, setFoto] = useState<File | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, iniciar] = useTransition();
  const arquivo = useRef<HTMLInputElement>(null);

  const enviar = () =>
    iniciar(async () => {
      setErro(null);
      if (p.prototipo) return;
      let fotoPath: string | null = null;
      if (foto) {
        const f = new FormData();
        f.set("contratoId", p.contratoId);
        f.set("arquivo", foto);
        const r = await semQuedaDeRede(enviarFotoConferencia(f));
        if (!r.ok) return setErro(r.error);
        fotoPath = r.path ?? null;
      }
      const r = await semQuedaDeRede(responderItemConferencia({ contratoId: p.contratoId, tipo: p.tipo, itemId: p.itemId, decisao: "contesta", motivo, fotoPath }));
      if (!r.ok) return setErro(r.error);
      router.push(p.voltar);
      router.refresh();
    });

  return (
    <div className={EST.raiz} data-testid="contestacao">
      <a href={p.voltar} className={EST.voltar}>
        ← Voltar
      </a>
      <h1 className={EST.titulo}>{T.titulo}</h1>
      <p className={EST.contexto}>{p.contexto}</p>
      {/* No celular o cartão fecha antes do botão; no computador o botão e o rodapé ficam dentro dele (como no mockup). */}
      <div className={EST.cartaoComputador} data-testid="contestacao-cartao">
      <section className={EST.cartaoCelular}>
        <h2 className={EST.secao}>{T.secaoItem}</h2>
        <p className={EST.texto} data-testid="contestacao-nota">
          {fraseDoItemContestado(p.quemRegistou, p.descricao)}
        </p>
        <div className={EST.fotos}>
          <Foto url={p.fotoEntrada} rotulo={T.fotoEntrada} id="contestacao-foto-entrada" />
          <Foto url={p.fotoSaida} rotulo={T.fotoSaida} id="contestacao-foto-saida" />
        </div>
        <label htmlFor="motivo-contestacao" className={EST.secaoMotivo}>
          {T.secaoMotivo}
        </label>
        <div className="relative">
          <textarea
            id="motivo-contestacao"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder={T.exemploMotivo}
            maxLength={1000}
            className={EST.campo}
            data-testid="contestacao-motivo"
          />
          <button
            type="button"
            onClick={() => arquivo.current?.click()}
            className={EST.anexar}
            aria-label={foto ? `Foto escolhida: ${foto.name}. Trocar a foto` : "Juntar uma foto sua (opcional)"}
            data-testid="contestacao-anexar"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M4 8h3l2-2.5h6L17 8h3v11H4z" />
              <circle cx="12" cy="13" r="3.5" />
            </svg>
          </button>
          <input ref={arquivo} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} data-testid="contestacao-foto" />
        </div>
        {foto && (
          <p className={EST.fotoEscolhida} data-testid="contestacao-foto-escolhida">
            A sua foto vai junto: {foto.name}
          </p>
        )}
        <p className={EST.notaViva}>{T.notaViva}</p>
      </section>
      {erro && (
        <p role="alert" className={EST.erro} data-testid="contestacao-erro">
          {erro}
        </p>
      )}
      <button
        type="button"
        onClick={enviar}
        disabled={pendente}
        className={EST.enviar}
        data-testid="contestacao-enviar"
      >
        {T.enviar}
      </button>
      <p className={EST.rodape}>{T.rodape}</p>
      </div>
    </div>
  );
}
