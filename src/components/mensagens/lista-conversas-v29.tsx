"use client";

import Link from "next/link";
import { cn } from "@/lib/utils";
import { EST_LISTA, FUNDOS_DA_CAPA } from "@/lib/mensagens/lista-v29-estilo";
import { FILTROS_V29, ROTULO_DO_TIPO, TEXTOS_LISTA_V29, type FiltroV29, type ItemDaLista } from "@/lib/mensagens/lista-v29";

/*
  §29, fatia 1 — as telas 1 (a lista da moradora), 2 (sem conversas) e 8 (a lista do proprietário) do mockup
  mensagens-sequencia-completa-celular-17-12.html. Só apresentação: as regras (filtros, origem, hora, textos) moram em
  lib/mensagens/lista-v29.ts e as medidas em lib/mensagens/lista-v29-estilo.ts. A página real usa-a atrás da chave
  MENSAGENS_V29; o protótipo do laboratório (/laboratorio/prototipos/mensagens/<tela>) mostra-a com os dados do mockup.
*/

export type { ItemDaLista };

function IconeCapa({ icone }: { icone: "casa" | "predio" }) {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="1.8" aria-hidden>
      {icone === "predio" ? (
        <>
          <path d="M4 21V5a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v16" />
          <path d="M2 21h20" />
          <path d="M9 8h2m2 0h2M9 12h2m2 0h2M9 16h2m2 0h2" />
        </>
      ) : (
        <>
          <path d="M3 11l9-7 9 7" />
          <path d="M5 10v10h14V10" />
        </>
      )}
    </svg>
  );
}

export function ListaConversasV29({
  itens,
  filtro,
  aoFiltrar,
  aoAbrir,
  nota,
  extraFiltros,
}: {
  itens: readonly ItemDaLista[];
  filtro: FiltroV29;
  aoFiltrar: (f: FiltroV29) => void;
  aoAbrir: (id: string) => void;
  /** A nota do fim da lista (notaDaLista, pelo modo). */
  nota: string;
  /** Filtros da casa que o mockup não desenha (as Adiadas, E721), depois dos quatro. */
  extraFiltros?: React.ReactNode;
}) {
  return (
    <div className={EST_LISTA.moldura} data-testid="mensagens-v29-lista">
      <h1 className={EST_LISTA.titulo}>{TEXTOS_LISTA_V29.titulo}</h1>
      <div role="group" aria-label="Filtrar conversas" className={EST_LISTA.filtros}>
        {FILTROS_V29.map((f) => (
          <button
            key={f.id}
            type="button"
            aria-pressed={filtro === f.id}
            data-testid={`mensagens-v29-filtro-${f.id}`}
            onClick={() => aoFiltrar(f.id)}
            className={cn(EST_LISTA.filtro, filtro === f.id && EST_LISTA.filtroAtivo)}
          >
            {f.rotulo}
          </button>
        ))}
        {extraFiltros}
      </div>
      {itens.map((c, i) => (
        <button key={c.id} type="button" onClick={() => aoAbrir(c.id)} className={EST_LISTA.conversa} data-testid="mensagens-v29-conversa" data-conversa={c.id} data-tipo={c.tipo ?? ""}>
          <span className={EST_LISTA.capa} style={c.foto ? undefined : { background: FUNDOS_DA_CAPA[i % FUNDOS_DA_CAPA.length] }} data-testid="mensagens-v29-capa">
            {c.foto ? (
              // eslint-disable-next-line @next/next/no-img-element -- a capa do imóvel, já servida pelo armazenamento no tamanho da lista
              <img src={c.foto} alt="" loading="lazy" className={EST_LISTA.capaFoto} />
            ) : (
              <IconeCapa icone={c.icone ?? "casa"} />
            )}
          </span>
          <span className={cn("block", EST_LISTA.corpo)}>
            <span className={EST_LISTA.linhaNome}>
              <b className={EST_LISTA.nome}>{c.nome}</b>
              {c.tipo && (
                <span className={cn(EST_LISTA.etiqueta, EST_LISTA.etiquetaTom[c.tipo])} data-testid="mensagens-v29-etiqueta">
                  {ROTULO_DO_TIPO[c.tipo]}
                </span>
              )}
              <span className={EST_LISTA.hora} data-testid="mensagens-v29-hora">{c.hora}</span>
            </span>
            {c.imovel && <span className={cn("block", EST_LISTA.imovel)}>{c.imovel}</span>}
            <span className={cn("block", EST_LISTA.ultima, c.naoLidas > 0 && EST_LISTA.ultimaNaoLida)}>{c.ultima}</span>
          </span>
          {c.naoLidas > 0 && (
            <span className={EST_LISTA.naoLidas} data-testid="mensagens-v29-nao-lidas" aria-label={`${c.naoLidas} não lidas`}>
              {c.naoLidas}
            </span>
          )}
        </button>
      ))}
      <p className={EST_LISTA.nota} data-testid="mensagens-v29-nota">{nota}</p>
    </div>
  );
}

export function ListaVaziaV29() {
  return (
    <div className={EST_LISTA.moldura} data-testid="mensagens-v29-vazio">
      <h1 className={EST_LISTA.titulo}>{TEXTOS_LISTA_V29.titulo}</h1>
      <div className={EST_LISTA.vazio}>
        <div className={EST_LISTA.vazioDesenho} aria-hidden>
          <svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="#0b5136" strokeWidth="1.4">
            <path d="M21 12a8 8 0 0 1-8 8H4l2.2-2.9A8 8 0 1 1 21 12z" />
            <path d="M8.5 11h.01M12 11h.01M15.5 11h.01" strokeWidth="2.6" strokeLinecap="round" />
          </svg>
        </div>
        <h2 className={EST_LISTA.vazioTitulo}>{TEXTOS_LISTA_V29.vazioTitulo}</h2>
        <p className={EST_LISTA.vazioTexto}>{TEXTOS_LISTA_V29.vazioTexto}</p>
      </div>
      <Link href="/buscar" className={EST_LISTA.botao} data-testid="mensagens-v29-buscar">
        {TEXTOS_LISTA_V29.vazioBotao}
      </Link>
      <p className={EST_LISTA.nota}>{TEXTOS_LISTA_V29.vazioNota}</p>
    </div>
  );
}
