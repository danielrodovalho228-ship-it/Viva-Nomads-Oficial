"use client";

/*
  Página nova do anúncio, fatia 2: a reserva (o período escolhido, a caixa do total e a candidatura em etapas) carrega
  no navegador, sobre o HTML em cache. É a MESMA peça do pedido da página de hoje (usePedidoNoAnuncio): o calendário da
  Disponibilidade, a caixa do total e a janela de etapas leem e escrevem a mesma seleção.
*/
import { createContext, useContext, useState, type ReactNode } from "react";
import { usePedidoNoAnuncio } from "@/components/property/pedido-no-anuncio";
import { AvailabilityCalendar } from "@/components/property/availability-calendar";
import { CaixaDoTotal } from "@/components/property/caixa-do-total";
import { useAuthStore } from "@/lib/store";
import { FAIXA_TESTE_VISITANTE, modoAnuncioTeste } from "@/lib/data/anuncio-teste";
import { mesesDoTotalDaPagina } from "@/lib/imovel/selecao-estadia";
import { estadiaMinimaDias } from "@/lib/availability";
import { fraseDisponivelAPartirDe } from "@/lib/anuncio/disponivel-a-partir";
import { dataDisponivelPublica } from "@/lib/imovel-pagina";
import { hojeEmBrasilia } from "@/lib/datas-brasilia";
import type { Property } from "@/lib/types";
import { OwnerCard } from "@/components/property/owner-card";
import { BarraFixaCelular } from "@/components/property/barra-fixa-celular";
import { barraFixaImovel } from "@/lib/barra-fixa-imovel";
import { calcularTotalMensal } from "@/lib/precos";
import { valorETotalDoAnuncio } from "@/lib/cartao-modelo";
import { isExemplo } from "@/lib/demo-listing";
import type { PerfilProprietario } from "@/lib/data/perfil-proprietario";
import { EA } from "@/lib/anuncio/anuncio-novo-estilo";
import { RAZOES_DA_PAGINA } from "@/lib/anuncio/blocos-do-anuncio";

type Reserva = {
  property: Property;
  pedido: ReturnType<typeof usePedidoNoAnuncio>;
  bloqueado: boolean;
  testeVisitante: boolean;
  aguardandoPerfil: boolean;
  disponivelDesde: string | null;
  setDisponivelDesde: (iso: string | null) => void;
};

const ContextoReserva = createContext<Reserva | null>(null);

export function useReserva(): Reserva {
  const r = useContext(ContextoReserva);
  if (!r) throw new Error("useReserva fora de <ReservaDoAnuncio>");
  return r;
}

/** Embrulha as colunas da página: a seleção do período e o pedido valem para o calendário, a caixa e o botão. */
export function ReservaDoAnuncio({ property, donoTeste, children }: { property: Property; donoTeste: boolean; children: ReactNode }) {
  const usuario = useAuthStore((s) => s.user);
  const authChecked = useAuthStore((s) => s.authChecked);
  // E93: a mesma regra do anúncio de teste da página de hoje (modoAnuncioTeste).
  const modoTeste = modoAnuncioTeste(property.title, { dono: !!usuario && usuario.id === property.ownerId, admin: usuario?.role === "admin", teste: usuario?.isTeste === true }, donoTeste);
  const aguardandoPerfil = modoTeste === "visitante" && (!authChecked || (!!usuario && usuario.isTeste === undefined));
  const testeVisitante = modoTeste === "visitante" && !aguardandoPerfil;
  const pedido = usePedidoNoAnuncio(property, { testeVisitante, aguardandoPerfil });
  const [disponivelDesde, setDisponivelDesde] = useState<string | null>(null);
  return (
    <ContextoReserva.Provider value={{ property, pedido, bloqueado: testeVisitante || aguardandoPerfil, testeVisitante, aguardandoPerfil, disponivelDesde, setDisponivelDesde }}>
      {children}
      {pedido.solicitacao}
      {pedido.pergunta}
    </ContextoReserva.Provider>
  );
}

/** A secção Disponibilidade: o calendário de hoje, ligado à seleção do pedido. */
export function CalendarioDoAnuncio({ haReal }: { haReal: boolean }) {
  const { property, pedido, disponivelDesde, setDisponivelDesde } = useReserva();
  const frase = fraseDisponivelAPartirDe(dataDisponivelPublica(disponivelDesde, property.availableFrom), hojeEmBrasilia());
  return (
    <>
      {pedido.avisoDataBusca && !pedido.selecao.entrada && (
        <p role="status" data-testid="aviso-data-busca">
          {pedido.avisoDataBusca}
        </p>
      )}
      <AvailabilityCalendar property={property} haReal={haReal} selecao={pedido.selecao} onSelecao={pedido.setSelecao} onDisponivelDesde={setDisponivelDesde} aposTitulo={frase && <p data-testid="disponivel-a-partir">{frase}</p>} />
    </>
  );
}

/** O topo da caixa de preço com o período escolhido (sem datas, a estadia mínima), pela caixa do total de hoje. */
export function TotalDaReserva() {
  const { property, pedido } = useReserva();
  return (
    <CaixaDoTotal property={property} meses={mesesDoTotalDaPagina(pedido.selecao, property.minPeriodDays)} dias={pedido.diasSelecao} estadiaMinimaAviso={pedido.abaixoDoMinimo ? estadiaMinimaDias(property.minPeriodDays) : null} />
  );
}

/**
 * Fatia 3: "Sobre o proprietário" pelo cartão de hoje (o selo do documento do imóvel, com a sua frase, vem do
 * documentoImovel). "Fazer uma pergunta" abre a MESMA janela da página de hoje (usePedidoNoAnuncio → abrirPergunta).
 */
export function ProprietarioDoAnuncio({
  proprietario,
  documentoImovel,
  taxaManutencao,
  zona,
  zonaRegra,
}: {
  proprietario: PerfilProprietario | null;
  documentoImovel: Parameters<typeof OwnerCard>[0]["documentoImovel"];
  taxaManutencao: { taxa: number; resolvidos: number } | null;
  zona?: { tipo: string; razao: string };
  zonaRegra?: { tipo: string; razao: string };
}) {
  const { property, pedido } = useReserva();
  const exemplo = isExemplo(property);
  return <OwnerCard property={property} proprietario={proprietario} documentoImovel={documentoImovel} taxaManutencao={taxaManutencao} onMensagem={exemplo ? undefined : pedido.abrirPergunta} zona={zona} zonaRegra={zonaRegra} />;
}

/** Fatia 3: a barra de baixo do celular de hoje, com o preço e o "Pedir para morar" (sem "Agendar visita", como no mockup). */
export function BarraDoAnuncio({ haReal }: { haReal: boolean }) {
  const { property, pedido, testeVisitante, aguardandoPerfil } = useReserva();
  const meses = mesesDoTotalDaPagina(pedido.selecao, property.minPeriodDays);
  const barra = barraFixaImovel({ monthlyPrice: property.monthlyPrice, totalMensal: calcularTotalMensal(property).total, meses, textoDoTotal: valorETotalDoAnuncio(property, meses, pedido.estadiaSelecao?.dias ?? null).valor.texto, exemplo: isExemplo(property), candidatouSe: pedido.candidatouSe });
  // Grupo 6 da fidelidade: a barra partilhada, ajustada por fora só no celular, com as zonas da medida por bloco. O
  // data-bloco do invólucro liga as zonas da barra ao bloco «barra» (a t9612 procura o [data-bloco] mais próximo); a
  // caixa do bloco continua a ser a da própria barra (seletorNaPagina).
  return (
    <div className={EA.barraCelular} data-bloco="barra">
      <BarraFixaCelular key={property.id} onSolicitar={pedido.abrirSolicitacao} haReal={haReal} barra={barra} pending={pedido.pending !== null} bloqueio={testeVisitante ? FAIXA_TESTE_VISITANTE : undefined} aguardando={aguardandoPerfil} zona={RAZOES_DA_PAGINA.barra} zonaRegra={RAZOES_DA_PAGINA.barraExemplo} />
    </div>
  );
}
