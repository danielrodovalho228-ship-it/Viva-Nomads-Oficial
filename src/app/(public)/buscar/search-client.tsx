"use client";

import Link from "@/components/ui/link";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CHAVE_ULTIMA_BUSCA, serializarUltimaBusca } from "@/lib/marcas/regra";
import { CHAVE_VOLTAR_BUSCA, registroVoltarBusca } from "@/lib/imovel/voltar-busca";
import { ChevronDown, ArrowRight, List, MapPin, Megaphone } from "lucide-react";
import type { Property } from "@/lib/types";
import { PropertyCard } from "@/components/property-card";
import { CARTAO_NO_CELULAR } from "@/lib/fotos/sizes-no-celular";
import type { FiltrosDoCartao } from "@/lib/cartao-chips";
import { usePaginaJaVista } from "@/components/busca/pagina-vista";
import { cartoesDaFolha, rolagemAteOMapa } from "@/components/busca/folha-mapa";
import { CartaoFolhaMapa } from "@/components/busca/cartao-folha-mapa";
import { useAlturaMapaInteiro } from "@/components/busca/mapa-inteiro";
import { PilulaMapaFlutuante } from "@/components/busca/pilula-mapa-flutuante";
import { faixaEstaPresa, mostraPilulaMapa } from "@/lib/busca/pilula-mapa";
// O mapa (Mapbox com chave; senão Leaflet + CARTO) só carrega no navegador e só quando a vista do mapa está aberta
// (computador: coluna do mapa; celular: a pílula "Mapa").
const SearchMapDinamico = dynamic(
  () => import("@/components/search-map").then((m) => m.SearchMap),
  // E698: enquanto o módulo do mapa baixa, o quadro já diz que está carregando (e não fica um retângulo cinza vazio).
  { ssr: false, loading: () => <MapaCarregandoModulo /> }
);

// Mapa da /buscar (F6, 06/12): aberta numa aba escondida, a página não monta o mapa nem pede o módulo dele; monta
// quando a aba aparece pela 1ª vez. Até lá, o quadro diz que está carregando (o mesmo do E698).
function SearchMap(props: React.ComponentProps<typeof SearchMapDinamico>) {
  const vista = usePaginaJaVista();
  return vista ? <SearchMapDinamico {...props} /> : <MapaCarregandoModulo />;
}

function MapaCarregandoModulo() {
  return (
    <div className="grid h-full w-full place-items-center bg-surface-2" data-testid="mapa-carregando-modulo" role="status" aria-live="polite">
      <span className="rounded-full bg-white px-3 py-2 text-sm font-medium text-ink motion-safe:animate-pulse">Carregando o mapa…</span>
    </div>
  );
}
import { cn, distanceKm, hojeBR } from "@/lib/utils";
import { situacaoBuscaVazia } from "@/lib/busca-vazia";
import { comTotalMes } from "@/lib/precos";
import { PROPERTY_TYPES } from "@/lib/amenities";
import { registrarEvento } from "@/lib/eventos/registrar";
import { ConviteCidade } from "@/components/cidades/convite-cidade";
import { chaveCidade } from "@/lib/cidades";
import { localCasaImovel, nomeDoLocalNoTitulo } from "@/lib/busca/cidades-da-busca";
import { MUNICIPIOS } from "@/lib/municipios";
import { FAIXAS } from "@/lib/faixas";
import { garantiasDoFiltroPublico } from "@/lib/anuncio/nada-nasce-decidido";
import { FolhaFiltros } from "@/components/busca/painel-filtros-celular";
import { medicoesDaBusca, secaoInternetVisivel, velocidadesDaBusca } from "@/lib/busca/facetas";
import { cumpreGarantiaMinima } from "@/lib/busca/garantia-minima";
import { comodidadesDaUrl, comodidadesValidas, type ComodidadeFiltro } from "@/lib/busca/filtro-comodidades";
import { FILTROS_PAINEL_VAZIOS, contarFiltrosPainel, desconhecidosDoPainel, naoMedidosDoPainel, passaNoPainel, precoDaUrl, precoDeOrdem, quartosBanheirosDaUrl, seguroDaUrlLegada, type FiltrosPainel } from "@/lib/busca/painel-filtros";
import { acessibilidadeDaUrl } from "@/lib/busca/filtro-acessibilidade";
import type { ItemChecklist } from "@/lib/selos-estrutura";
import { FolhaQuartos } from "@/components/busca/folha-quartos";
import { datasFlexiveisDaUrl } from "@/lib/busca/datas-flexiveis";
import { AVISO_OCUPACAO_NAO_CONFERIDA, ocupacaoNaoConferida } from "@/lib/busca/ocupacao-busca";
import { avisoNivelSemResultado, filtroNivelDaUrl, filtroNivelNaUrl, niveisDaUrl, niveisNaUrl } from "@/lib/busca/filtro-nivel";
import type { Nivel } from "@/config/niveis";
import { ROTULO_NAO_MEDIDA, filtroInternetDaUrl, filtroInternetNaUrl, textoMaisNaoMedidos, textoVelocidadeDesconhecida, velocidadeDoImovel } from "@/lib/busca/filtro-internet";
import { Button, buttonClasses } from "@/components/ui/button";
import { SalvarBusca } from "@/components/busca/salvar-busca";
import { BarraPilulas } from "@/components/busca/barra-pilulas";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { CONTAGEM_CARREGANDO, contagemDaBusca, contagemPronta } from "@/lib/busca/titulo-busca";
import { isExemplo } from "@/lib/demo-listing";
import { baseDaVitrine } from "@/lib/busca/contagem-vitrine";
import { contarNaBase, exemplosForcadosNaUrl, mostrarCartaoPedido, soHaExemplos, TEXTO_CARTAO_PEDIDO, TEXTO_VITRINE_SO_EXEMPLOS } from "@/lib/busca/exemplos-e-pedido";
import { DescricaoBusca } from "@/components/busca/descricao-busca";
import type { ChaveChip, FiltrosDescricao } from "@/lib/busca/descricao-filtros";
import type { DestinoChip } from "@/components/busca/campo-destino";
import { useTempos } from "@/components/busca/use-tempos";
import { comparaRelevancia, desempatePorId } from "@/lib/busca/ordem-estavel";
import { distanciaAte, ordenarPorDestino, pontoDoDestino, textoDoCartao } from "@/lib/busca/distancia-destino";
import { guardarDestinoDaBusca } from "@/lib/busca/destino-sessao";
import { destinoDaUrl, destinoNaUrl, type EstadoDestino } from "@/lib/busca/destino-busca";
import { foraDoTempoPelaReta, type ModoRota } from "@/lib/rotas/tempo";
import { sincronizarUrlDaBusca } from "@/lib/navegacao/url-da-busca";
import { BarraCompararDaPagina } from "@/components/busca/barra-comparar";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";

// Filtro de garantia exibido na busca pública: caução unificada + seguro-fiança. E1322: a caução parcelada saiu (o
// fechamento regista a forma, mas nenhuma cobrança a cumpre) — já não há flag que a religue. ORDEM-DUET-1866: o
// seguro-fiança só aparece com a flag do garantidor ligada (a regra do E1317).
const GARANTIAS_FILTRO = garantiasDoFiltroPublico();

/** Raio (km) padrão ao redor de um endereço geocodificado. */
const DEFAULT_RADIUS_KM = 10;

// CTA do Pedido de Moradia no zero-resultado. Ligado por padrão (a rota
// /pedidos/novo já existe); desligue com NEXT_PUBLIC_PEDIDO_MORADIA=off.
const PEDIDO_MORADIA_ON = process.env.NEXT_PUBLIC_PEDIDO_MORADIA !== "off";

/** ISO (yyyy-mm-dd) → dd/mm/aaaa (pt-BR), sem depender do locale do navegador. */
export function SearchClient({
  properties: imoveis,
  destinos = [],
  modos = ["carro", "a_pe", "bicicleta"],
}: {
  properties: Property[];
  /** Prompt 37: destinos cadastrados (chips) e meios com dado (ônibus só com a chave). */
  destinos?: DestinoChip[];
  modos?: ModoRota[];
}) {
  // Filtro, ordem e pino usam o total do mês do cartão (ordem 826719b1, D1).
  const properties = useMemo(() => imoveis.map((p) => comTotalMes(p)), [imoveis]);
  const [locationQuery, setLocationQuery] = useState("");
  // Coordenadas de um endereço escolhido no autocomplete (filtra por raio).
  const [geoCenter, setGeoCenter] = useState<{ lat: number; lng: number } | null>(null);
  // Raio (km) ao redor do endereço buscado — ajustável quando há endereço.
  const [radiusKm, setRadiusKm] = useState(DEFAULT_RADIUS_KM);
  const [maxPrice, setMaxPrice] = useState(0);
  // E1395: o "5.000+" do preço segmentado (mockup do E1390) — o mínimo do total por mês; 0 = qualquer.
  const [minPrice, setMinPrice] = useState(0);
  const [minBedrooms, setMinBedrooms] = useState(0);
  // E1390: banheiros, Studio e "Número exato" (folha Quartos e banheiros) e a acessibilidade informada.
  const [quartosExtra, setQuartosExtra] = useState({ minBathrooms: 0, studioOnly: false, numeroExato: false, exatoBanheiros: false });
  const [acessibilidade, setAcessibilidade] = useState<ItemChecklist[]>([]);
  // Hóspedes (Onda 1): adultos + crianças → filtra pela capacidade do imóvel.
  const [adults, setAdults] = useState(1);
  const [children, setChildren] = useState(0);
  const [maxPeriod, setMaxPeriod] = useState(0); // período mínimo aceito <= X
  const [typeFilter, setTypeFilter] = useState(""); // tipo de imóvel ("" = todos)
  const [faixa, setFaixa] = useState(""); // faixa de prazo ("" = todas)
  const [dataEntrada, setDataEntrada] = useState(""); // disponível até esta data de entrada
  const [garantia, setGarantia] = useState(""); // "" | caucao_avista | caucao_parcelada | titulo | seguro_fianca
  const [petsOnly, setPetsOnly] = useState(false);
  const [exemplosForcados, setExemplosForcados] = useState(false); // ?exemplos=1: laboratório/QA

  const [petPorte, setPetPorte] = useState<FiltrosPainel["petPorte"]>("");
  const [furnishedOnly, setFurnishedOnly] = useState(false);
  const [readyToLiveOnly, setReadyToLiveOnly] = useState(false);
  const [homeOfficeOnly, setHomeOfficeOnly] = useState(false);
  // Prompt 57, fase 2: internet MEDIDA (download mínimo) e "só com internet medida".
  const [internetMin, setInternetMin] = useState(0);
  // Adendo 59.1: nível "a partir de" (`?nivel=`), escolhido na folha de filtros.
  const [nivelMin, setNivelMin] = useState<Nivel | "">("");
  // E573: níveis EXATOS do grupo "Nível" do painel (`?niveis=`); o rótulo/posição no painel é da Pista A.
  const [niveis, setNiveis] = useState<Nivel[]>([]);
  const [soInternetMedida, setSoInternetMedida] = useState(false);
  // Prompt 55 B2: datas flexíveis (só vale com data de entrada).
  const [datasFlexiveis, setDatasFlexiveis] = useState(false);
  const [verNaoMedidos, setVerNaoMedidos] = useState(false);
  const [comodidades, setComodidades] = useState<ComodidadeFiltro[]>([]); // garagem, lavar (ordem 583d2e71; Wi-Fi saiu no Adendo 3)
  const [workLocatedOnly, setWorkLocatedOnly] = useState(false);
  const [invoiceOnly, setInvoiceOnly] = useState(false);
  const [operatedOnly, setOperatedOnly] = useState(false);
  const [negociaOnly, setNegociaOnly] = useState(false); // E439: só quem aceita negociar (`?negocia=1`)
  const [silenciosoOnly, setSilenciosoOnly] = useState(false); // Filtros pacote 1: "Ambiente silencioso" (`?silencioso=1`)
  const [contasOnly, setContasOnly] = useState(false); // Filtros pacote 1: "Contas incluídas" (`?contas=1`)
  // E572/E580: só com o selo "Preço justo" (`?precojusto=1`) — o mesmo selo do card, sem chave.
  const [precoJustoOnly, setPrecoJustoOnly] = useState(false);
  // Folha de filtros (ordem 314f764e; Prompt 40): de baixo no celular, lateral no computador.
  const [painelAberto, setPainelAberto] = useState(false);
  // E1390: a folha dedicada da pílula "Quartos e banheiros".
  const [quartosAberto, setQuartosAberto] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null); // hover: card ↔ pin (só destaque)
  const [selecionadoId, setSelecionadoId] = useState<string | null>(null); // pin clicado: card aberto no mapa
  // E1023: cartão aberto no mapa (clique ou prévia do hover) — o card da lista mantém o destaque enquanto ele está aberto.
  const [abertoMapaId, setAbertoMapaId] = useState<string | null>(null);
  // Mapa só a partir de 1024 px (lg): no celular/tablet nem carrega o componente.
  const [comMapa, setComMapa] = useState(false);
  // E82-A + F4 (mockup busca-mapa-desktop, 06/12): no computador a lista e o mapa ficam lado a lado; a pílula "Mapa"
  // abre o mapa em tela inteira (pílula preenchida) e "Voltar à lista" volta ao lado a lado.
  const [mapaInteiro, setMapaInteiro] = useState(false);
  // F5 (mockup busca-mapa-mobile): no celular a pílula troca a lista pelo mapa (metade de cima) e a folha de cartões.
  const [mapaNoCelular, setMapaNoCelular] = useState(false);
  // E1405: a faixa presa (E780) ganha a borda de baixo só quando está presa — o cartão passa por baixo de uma barra.
  const faixaRef = useRef<HTMLDivElement>(null);
  const [faixaPresa, setFaixaPresa] = useState(false);
  useEffect(() => {
    let quadro = 0;
    const medir = () => {
      quadro = 0;
      const el = faixaRef.current;
      if (!el) return;
      setFaixaPresa(faixaEstaPresa({ rolagem: window.scrollY, topo: el.getBoundingClientRect().top, topoPreso: parseFloat(getComputedStyle(el).top) }));
    };
    const agendar = () => {
      if (!quadro) quadro = requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener("scroll", agendar, { passive: true });
    window.addEventListener("resize", agendar);
    return () => {
      window.removeEventListener("scroll", agendar);
      window.removeEventListener("resize", agendar);
      if (quadro) cancelAnimationFrame(quadro);
    };
  }, []);
  // F4: a tela inteira vai do topo do mapa até o fim da janela (o "Voltar à lista" sempre à vista).
  const [refMapaInteiro, alturaMapaInteiro] = useAlturaMapaInteiro(comMapa && mapaInteiro);
  // F5: ao abrir a vista do mapa no celular, o mapa sobe para logo abaixo da faixa fixa dos filtros (mapa em cima, o
  // primeiro cartão inteiro por baixo e o segundo a espreitar).
  useEffect(() => {
    if (!mapaNoCelular) return;
    const quadro = requestAnimationFrame(() => {
      const mapa = document.querySelector('[data-testid="busca-mapa"]');
      const faixa = document.querySelector("[data-barra-fixa]");
      if (!mapa || !faixa) return;
      // A faixa é fixa (sticky): o fim dela depois de rolar é o seu `top` mais a sua altura, não o de agora.
      const fimDaFaixa = parseFloat(getComputedStyle(faixa).top) + faixa.getBoundingClientRect().height;
      window.scrollBy({ top: rolagemAteOMapa(mapa.getBoundingClientRect().top, fimDaFaixa), behavior: "instant" });
    });
    return () => cancelAnimationFrame(quadro);
  }, [mapaNoCelular]);
  // E82-A: "Descrever o que procuro" abre a descrição numa folha (fora da página).
  const [descreverAberto, setDescreverAberto] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const aplicar = () => setComMapa(mq.matches);
    aplicar();
    mq.addEventListener("change", aplicar);
    return () => mq.removeEventListener("change", aplicar);
  }, []);
  const [sort, setSort] = useState<"relevance" | "trabalho" | "recent" | "price-asc" | "price-desc">("relevance");
  // Prompt 37: onde a pessoa vai trabalhar ou estudar (destino cadastrado ou endereço), meio e "até N min".
  const [estadoDestino, setEstadoDestino] = useState<EstadoDestino>({ destino: null, modo: "carro", ate: 0 });
  // E1397: a escolha do destino na tela da cidade saiu (ELIMINAÇÃO EXPRESSA); o destino ainda chega pela URL (?destino=).

  // Pula a 1ª execução do efeito de sync (no mount, com estado ainda vazio):
  // como os setState da restauração são assíncronos, deixar o sync rodar no
  // mount apagaria os parâmetros da URL antes do estado restaurado committar.
  const skipNextSync = useRef(true);
  // A16: a contagem só aparece depois de os filtros da URL estarem aplicados (o 1.º render, no servidor e no navegador,
  // ainda não os tem). Vira true no mesmo lote dos setState da restauração.
  const [urlAplicada, setUrlAplicada] = useState(false);
  // A16 (Pista 3): sem destino na URL, o "Meu local de trabalho" salvo na conta (com o seu "até N min") chega por um
  // pedido depois da montagem e também filtra. A contagem espera esse pedido terminar (com ou sem local salvo).
  const [localTrabalhoLido, setLocalTrabalhoLido] = useState(false);

  // Restaura a busca da URL: endereço/raio + todos os filtros, para links
  // compartilhados e reloads mostrarem exatamente os filtros ativos (M7).
  const restaurarFiltrosDaURL = useCallback(() => {
    const sp = new URLSearchParams(window.location.search);
    if (exemplosForcadosNaUrl(window.location.search)) setExemplosForcados(true);
    const local = sp.get("local");
    const lat = Number(sp.get("lat"));
    const lng = Number(sp.get("lng"));
    const r = Number(sp.get("r"));
    if (local) setLocationQuery(local);
    if (Number.isFinite(lat) && Number.isFinite(lng) && (lat !== 0 || lng !== 0)) {
      setGeoCenter({ lat, lng });
      if ([5, 10, 20].includes(r)) setRadiusKm(r);
    }
    const num = (k: string) => Number(sp.get(k)) || 0;
    // Preço: aceita `orcamento` (busca do hero) OU `preco` (sync interno) — A3.
    // E1406 (ordem 2404): mínimo e máximo juntos voltam os dois do URL (antes o teto apagava o mínimo).
    const preco = precoDaUrl(sp);
    if (preco.maxPrice) setMaxPrice(preco.maxPrice);
    if (preco.minPrice) setMinPrice(preco.minPrice);
    // E1390: quartos 1+ a 5+ (ou Studio), banheiros, "Número exato" e acessibilidade — a MESMA leitura do alerta.
    const qb = quartosBanheirosDaUrl(sp);
    if (qb.minBedrooms) setMinBedrooms(qb.minBedrooms);
    setQuartosExtra({ minBathrooms: qb.minBathrooms, studioOnly: qb.studioOnly, numeroExato: qb.numeroExato, exatoBanheiros: qb.exatoBanheiros });
    setAcessibilidade(acessibilidadeDaUrl(sp.get("acess")));
    if (num("adultos") >= 1) setAdults(Math.min(16, num("adultos")));
    if (num("criancas") >= 1) setChildren(Math.min(10, num("criancas")));
    // Período: novos valores (60/120/180 = 1–2/3–4/5–6 meses) + legado do hero
    // (30/90 → mapeados) — A3: a URL reflete na duração da pílula Datas (I1).
    const per = num("periodo");
    const perMap: Record<number, number> = { 30: 60, 60: 60, 90: 120, 120: 120, 180: 180 };
    if (perMap[per]) setMaxPeriod(perMap[per]);
    const ordem = sp.get("ordem");
    const ed = destinoDaUrl(sp);
    setEstadoDestino(ed);
    if (ordem === "recent" || ordem === "price-asc" || ordem === "price-desc") setSort(ordem);
    else if (ed.destino) setSort("trabalho");
    const tipo = sp.get("tipo");
    if (tipo && PROPERTY_TYPES.some((t) => t.value === tipo)) setTypeFilter(tipo);
    const fx = sp.get("faixa");
    if (fx && FAIXAS.some((f) => f.key === fx)) setFaixa(fx);
    const ent = sp.get("entrada");
    if (ent && /^\d{4}-\d{2}-\d{2}$/.test(ent)) setDataEntrada(ent);
    if (datasFlexiveisDaUrl(sp)) setDatasFlexiveis(true);
    const gar = sp.get("garantia");
    if (gar && GARANTIAS_FILTRO.some((g) => g.key === gar)) setGarantia(gar);
    const on = (k: string) => sp.get(k) === "1";
    if (on("pet")) setPetsOnly(true);
    const porte = sp.get("porte");
    if (on("pet") && (porte === "P" || porte === "M" || porte === "G")) setPetPorte(porte);
    if (on("mobiliado")) setFurnishedOnly(true);
    if (on("pronto")) setReadyToLiveOnly(true);
    if (on("homeoffice")) setHomeOfficeOnly(true);
    if (on("localizado")) setWorkLocatedOnly(true);
    // E574: "Emite nota fiscal" = dono PJ/MEI que declarou emitir nota da locação (PF gera recibo, nunca entra).
    if (on("nota")) setInvoiceOnly(true);
    // E43 (Adendo 3): o atalho antigo `?seguro=1` vira a garantia "Seguro-fiança" — a mesma migração das buscas salvas.
    if (!gar && GARANTIAS_FILTRO.some((g) => g.key === "seguro_fianca") && seguroDaUrlLegada(gar, sp.get("seguro"))) setGarantia("seguro_fianca");
    if (on("gestor")) setOperatedOnly(true);
    if (on("negocia")) setNegociaOnly(true);
    if (on("silencioso")) setSilenciosoOnly(true);
    if (on("contas")) setContasOnly(true);
    if (on("precojusto")) setPrecoJustoOnly(true);
    setComodidades(comodidadesDaUrl(sp.get("comod")));
    const fi = filtroInternetDaUrl(sp);
    setInternetMin(fi.internetMin);
    setSoInternetMedida(fi.soInternetMedida);
    setNivelMin(filtroNivelDaUrl(sp));
    setNiveis(niveisDaUrl(sp));
  }, []);

  // Restaura no mount (link compartilhado / reload) e re-aplica a cada
  // voltar/avançar do navegador (popstate) — sem o listener, navegar no
  // histórico deixaria os controles dessincronizados da URL. Ao re-aplicar por
  // popstate, marca skipNextSync para não reescrever a URL que o histórico
  // acabou de restaurar.
  useEffect(() => {
    // Lê a URL (sistema externo) e aplica nos controles; só roda no navegador.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    restaurarFiltrosDaURL();
    setUrlAplicada(true);
  }, [restaurarFiltrosDaURL]);

  useEffect(() => {
    const onPop = () => {
      skipNextSync.current = true;
      restaurarFiltrosDaURL();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [restaurarFiltrosDaURL]);

  // Reflete a busca atual na URL (replaceState só quando muda — sem recarregar nem rolar),
  // para o endereço e o raio serem compartilháveis / sobreviverem a um reload.
  useEffect(() => {
    if (skipNextSync.current) {
      skipNextSync.current = false;
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const label = locationQuery.trim();
    if (label) params.set("local", label);
    else params.delete("local");
    if (geoCenter) {
      params.set("lat", geoCenter.lat.toFixed(6));
      params.set("lng", geoCenter.lng.toFixed(6));
      params.set("r", String(radiusKm));
    } else {
      params.delete("lat");
      params.delete("lng");
      params.delete("r");
    }
    const put = (k: string, on: boolean, v: string) => (on ? params.set(k, v) : params.delete(k));
    put("preco", maxPrice > 0, String(maxPrice));
    put("precomin", minPrice > 0, String(minPrice));
    put("quartos", minBedrooms > 0, String(minBedrooms));
    put("studio", quartosExtra.studioOnly, "1");
    put("banheiros", quartosExtra.minBathrooms > 0, String(quartosExtra.minBathrooms));
    // Pista 3 (ORDEM-DUET-2302): cada grupo com o seu "Número exato" (mockup aprovado); só vai à URL com o número escolhido.
    put("exato", quartosExtra.numeroExato && minBedrooms > 0, "1");
    put("exatob", quartosExtra.exatoBanheiros && quartosExtra.minBathrooms > 0, "1");
    put("acess", acessibilidade.length > 0, acessibilidade.join(","));
    put("adultos", adults > 1, String(adults));
    put("criancas", children > 0, String(children));
    put("periodo", maxPeriod > 0, String(maxPeriod));
    put("tipo", !!typeFilter, typeFilter);
    put("faixa", !!faixa, faixa);
    put("entrada", !!dataEntrada, dataEntrada);
    put("flex", !!dataEntrada && datasFlexiveis, "1");
    put("garantia", !!garantia, garantia);
    put("ordem", sort !== "relevance", sort);
    put("pet", petsOnly, "1");
    put("porte", petsOnly && !!petPorte, petPorte);
    put("mobiliado", furnishedOnly, "1");
    put("pronto", readyToLiveOnly, "1");
    put("homeoffice", homeOfficeOnly, "1");
    put("localizado", workLocatedOnly, "1");
    put("nota", invoiceOnly, "1");
    params.delete("seguro"); // Adendo 3 (E43): o atalho antigo não volta para a URL (virou garantia=seguro_fianca).
    put("gestor", operatedOnly, "1");
    put("negocia", negociaOnly, "1");
    put("silencioso", silenciosoOnly, "1");
    put("contas", contasOnly, "1");
    put("precojusto", precoJustoOnly, "1");
    put("comod", comodidades.length > 0, comodidades.join(","));
    filtroInternetNaUrl(params, { internetMin, soInternetMedida });
    filtroNivelNaUrl(params, nivelMin);
    niveisNaUrl(params, niveis);
    destinoNaUrl(params, estadoDestino);
    if (sort === "trabalho") params.delete("ordem");
    const qs = params.toString();
    // E1047: só com a URL diferente — cada replaceState vira um "restore" do router, que descarta o toque num card em curso.
    sincronizarUrlDaBusca(qs ? `${window.location.pathname}?${qs}` : window.location.pathname);
  }, [
    locationQuery, geoCenter, radiusKm, maxPrice, minPrice, minBedrooms, adults, children, maxPeriod, sort,
    typeFilter, faixa, dataEntrada, garantia, petsOnly, petPorte, furnishedOnly,
    readyToLiveOnly, homeOfficeOnly, workLocatedOnly, invoiceOnly, operatedOnly, negociaOnly, silenciosoOnly, contasOnly, precoJustoOnly, comodidades, estadoDestino,
    internetMin, soInternetMedida, datasFlexiveis, nivelMin, niveis, quartosExtra, acessibilidade,
  ]);

  // Prompt 37: sem destino na URL, o "Meu local de trabalho" salvo na conta vira o padrão (só para quem está logado;
  // a resposta vem só para a própria pessoa).
  useEffect(() => {
    if (destinoDaUrl(new URLSearchParams(window.location.search)).destino) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocalTrabalhoLido(true);
      return;
    }
    let vivo = true;
    fetch("/api/conta/local-trabalho")
      .then((r) => (r.ok ? r.json() : null))
      .then((j: { estado?: EstadoDestino } | null) => {
        if (vivo && j?.estado?.destino) {
          setEstadoDestino(j.estado);
          setSort((s) => (s === "relevance" ? "trabalho" : s));
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (vivo) setLocalTrabalhoLido(true);
      });
    return () => {
      vivo = false;
    };
  }, []);

  // E207: ao abrir um imóvel daqui (cartão, pino do mapa…), guarda qual foi e a URL desta busca (com os filtros): o
  // detalhe mostra "← Voltar aos resultados" só para esse imóvel.
  useEffect(() => {
    const aoClicar = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="/imoveis/"]') as HTMLAnchorElement | null;
      if (!a) return;
      const reg = registroVoltarBusca(a.getAttribute("href") ?? "", window.location.pathname + window.location.search);
      try {
        if (reg) window.sessionStorage.setItem(CHAVE_VOLTAR_BUSCA, reg);
      } catch {
        /* armazenamento bloqueado: o detalhe segue sem o voltar */
      }
    };
    document.addEventListener("click", aoClicar, true);
    return () => document.removeEventListener("click", aoClicar, true);
  }, []);

  // Pedido pré-preenchido (ordem 8302024d): guarda no aparelho a data de entrada e o período da última
  // busca; a página do imóvel usa para sugerir a data (editável). Nada de dado pessoal, nada vai ao servidor.
  useEffect(() => {
    try {
      if (dataEntrada || maxPeriod > 0 || adults + children > 1) {
        window.localStorage.setItem(
          CHAVE_ULTIMA_BUSCA,
          serializarUltimaBusca({ inicio: dataEntrada, meses: maxPeriod > 0 ? Math.round(maxPeriod / 30) : 0, pessoas: adults + children })
        );
      }
    } catch {
      /* localStorage bloqueado: segue sem guardar */
    }
  }, [dataEntrada, maxPeriod, adults, children]);

  // Evento anônimo "busca" (0067): 1 por local pesquisado, depois que a pessoa
  // para de digitar. Só a CIDADE vai (e só se for de um anúncio da lista) —
  // nunca o texto digitado, que pode ser um endereço.
  const ultimaBusca = useRef<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const q = chaveCidade(locationQuery);
      const cidade = q ? (properties.find((p) => p.city && q.includes(chaveCidade(p.city)))?.city ?? null) : null;
      const chave = cidade ? chaveCidade(cidade) : q ? "?" : "";
      if (ultimaBusca.current === chave) return;
      ultimaBusca.current = chave;
      registrarEvento("busca", { cidade });
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [locationQuery, properties]);

  // Muda a cada "Limpar filtros": remonta a busca por descrição (campo e chips) — ordem 826719b1, D5.
  const [reinicioDescricao, setReinicioDescricao] = useState(0);
  // Zera todos os filtros (usado no estado vazio para o usuário recomeçar).
  // E1408 (ordem 2404): "Limpar filtros" limpa TUDO — a folha inteira pela mesma fonte do "Limpar tudo" (antes ficavam o
  // preço mínimo, "Ambiente silencioso" e "Contas incluídas"), mais o que vive fora da folha.
  function limparForaDaFolha() {
    setAdults(1);
    setChildren(0);
    setFaixa("");
    setFurnishedOnly(false);
    setWorkLocatedOnly(false);
  }
  function clearFilters() {
    setReinicioDescricao((n) => n + 1);
    setLocationQuery("");
    setGeoCenter(null);
    setRadiusKm(DEFAULT_RADIUS_KM);
    definirFiltrosDoPainel(FILTROS_PAINEL_VAZIOS);
    limparForaDaFolha();
    setEstadoDestino({ destino: null, modo: "carro", ate: 0 });
    setSort("relevance");
  }

  // Filtros da folha (preço, quartos, estadia, tipo, pets, home office, selo, garantia,
  // comodidades): a MESMA regra para a lista e para a contagem "Mostrar N imóveis".
  const filtrosPainel: FiltrosPainel = useMemo(
    () => ({
      maxPrice, minPrice, minBedrooms, petsOnly, petPorte, homeOfficeOnly, readyToLiveOnly, comodidades,
      periodo: maxPeriod, tipo: typeFilter, garantia, notaOnly: invoiceOnly, gestorOnly: operatedOnly,
      negociaOnly,
      precoJustoOnly,
      silenciosoOnly,
      contasOnly,
      internetMin, soInternetMedida,
      entrada: dataEntrada, datasFlexiveis, nivelMin, niveis,
      ...quartosExtra,
      acessibilidade,
    }),
    [quartosExtra, acessibilidade, maxPrice, minPrice, minBedrooms, petsOnly, petPorte, homeOfficeOnly, readyToLiveOnly, comodidades, maxPeriod, typeFilter, garantia, invoiceOnly, operatedOnly, negociaOnly, silenciosoOnly, contasOnly, precoJustoOnly, internetMin, soInternetMedida, dataEntrada, datasFlexiveis, nivelMin, niveis]
  );
  // E1358: com o filtro especial ligado, o chip do mesmo nome acende no cartão.
  const filtrosDoCartao: FiltrosDoCartao = useMemo(
    () => ({
      nota: invoiceOnly,
      internet: internetMin > 0 || soInternetMedida,
      silencioso: silenciosoOnly,
      pets: petsOnly,
      garagem: comodidades.includes("garagem"),
      lavar: comodidades.includes("lavar"),
    }),
    [invoiceOnly, internetMin, soInternetMedida, silenciosoOnly, petsOnly, comodidades]
  );

  const { base, dist } = useMemo(() => {
    // Distância calculada UMA vez por imóvel quando há endereço — reusada no
    // filtro por raio e na ordenação por proximidade (evita recomputar o
    // haversine N + ~2·N·log N vezes a cada digitação).
    const dist = geoCenter
      ? new Map(
          properties.map((p) => [p.id, distanceKm(geoCenter.lat, geoCenter.lng, p.lat, p.lng)])
        )
      : null;
    const list = properties.filter((p) => {
      // Com endereço geocodificado, filtra por raio; senão, por nome (bairro/cidade).
      if (dist) {
        if (dist.get(p.id)! > radiusKm) return false;
      } else if (!localCasaImovel(locationQuery, p)) {
        // E1410 (ordem 2404): com ou sem acento e em qualquer caixa (antes "uberlandia" zerava a lista).
        return false;
      }
      // Hóspedes: só exclui quando a capacidade É conhecida e menor que o total
      // (imóveis sem capacidade cadastrada continuam aparecendo — não some estoque).
      if (p.maxGuests != null && p.maxGuests < adults + children) return false;
      // FILTROS-2: anúncio em adequação (abaixo do padrão mínimo) nunca entra nos resultados — antes de qualquer filtro.
      if (!cumpreGarantiaMinima(p)) return false;
      // Estadia, tipo, garantia, nota, seguro e gestor: na folha (passaNoPainel), para a contagem ao vivo bater.
      if (faixa && !(p.faixasAceitas ?? []).includes(faixa)) return false;
      if (furnishedOnly && !p.furnished) return false;
      if (workLocatedOnly && !p.tagWorkLocated) return false;
      return true;
    });
    return { base: list, dist };
  }, [properties, locationQuery, geoCenter, radiusKm, adults, children, faixa, furnishedOnly, workLocatedOnly]);

  // E131: a lista e todas as contagens partem da MESMA base (a regra dos exemplos decidida uma vez, sem os filtros da
  // folha). Assim nenhuma pílula ou faceta conta mais imóveis do que a lista sem filtro mostra.
  const baseVisivel = useMemo(() => baseDaVitrine(base, (p) => isExemplo(p.id), exemplosForcados), [base, exemplosForcados]);
  // E695: o que existe no lugar digitado ANTES da data e dos filtros decide se "a Viva ainda não chegou" é verdade.
  // M8 (ordem 2404): o nome do lugar nos títulos vem da lista oficial (CITIES; fora dela, o IBGE), nunca como foi digitado.
  const localDoTitulo = useMemo(() => nomeDoLocalNoTitulo(locationQuery, MUNICIPIOS), [locationQuery]);
  // E1411 (ordem 2404): a mensagem só fala da data quando há data, e de filtros quando há filtros da folha.
  const temFiltrosDaFolha = contarFiltrosPainel({ ...filtrosPainel, entrada: "", datasFlexiveis: false }) > 0;
  const situacaoVazia = useMemo(
    () => situacaoBuscaVazia({ local: localDoTitulo, imoveisNoLocal: baseVisivel, hoje: hojeBR(), temData: !!dataEntrada, temFiltros: temFiltrosDaFolha }),
    [localDoTitulo, baseVisivel, dataEntrada, temFiltrosDaFolha]
  );
  const contarComPainel = useCallback((f: FiltrosPainel) => contarNaBase(baseVisivel, (p) => passaNoPainel(p, f)), [baseVisivel]);
  // Prompt 57, fase 2: os de internet informada, mas não medida (só com o filtro de internet ligado). Exemplo não entra.
  const contarNaoMedidos = useCallback((f: FiltrosPainel) => naoMedidosDoPainel(base, f).filter((p) => !isExemplo(p.id)).length, [base]);
  // FILTROS-1 (E40): medições válidas da busca atual — sem nenhuma, a seção "Internet medida" some da folha.
  const medicoes = useMemo(() => medicoesDaBusca(baseVisivel), [baseVisivel]);
  // Adendo 3 (E40): sem nenhuma medição válida na busca atual, o filtro de internet (vindo da URL ou de antes) é
  // ignorado — o chip ativo sai e a URL perde ?internet/?medida. Ajuste de estado no render (padrão do React para
  // estado derivado), sem efeito: a lista nunca chega a zerar por um filtro que ninguém pode cumprir.
  // E1078: a seção é de VELOCIDADE (a medida, ou a informada sem medição); o estrito "Só com internet medida" segue
  // dependendo de haver medição.
  const velocidades = useMemo(() => velocidadesDaBusca(baseVisivel), [baseVisivel]);
  if (!secaoInternetVisivel(velocidades) && (internetMin > 0 || soInternetMedida)) {
    setInternetMin(0);
    setSoInternetMedida(false);
  } else if (!secaoInternetVisivel(medicoes) && soInternetMedida) {
    setSoInternetMedida(false);
  }
  const naoMedidos = useMemo(() => naoMedidosDoPainel(base, filtrosPainel).filter((p) => !isExemplo(p.id)), [base, filtrosPainel]);
  // E1078: os que ficam de fora por não ter velocidade nenhuma (nem medida nem informada) — só a contagem, no fim da lista.
  const desconhecidos = useMemo(() => desconhecidosDoPainel(base, filtrosPainel).filter((p) => !isExemplo(p.id)).length, [base, filtrosPainel]);

  // A duração dos cartões (E1413): a mesma no cartão e na ordem por preço.
  const mesesDoCartao = maxPeriod > 0 ? Math.round(maxPeriod / 30) : undefined;
  const semTempo = useMemo(() => {
    // Prompt 30, item 6 (com imóvel real na busca, os exemplos saem) já vale na baseVisivel — a mesma das contagens.
    let list = baseVisivel.filter((p) => passaNoPainel(p, filtrosPainel));
    // E1413 (ordem 2404): ordena pelo MESMO número que o cartão mostra (o total do cartão), não pelo mensal.
    if (sort === "price-asc") list = [...list].sort((a, b) => precoDeOrdem(a, mesesDoCartao) - precoDeOrdem(b, mesesDoCartao) || desempatePorId(a, b));
    else if (sort === "price-desc") list = [...list].sort((a, b) => precoDeOrdem(b, mesesDoCartao) - precoDeOrdem(a, mesesDoCartao) || desempatePorId(a, b));
    // Adicionados recentemente: mais novos (data de cadastro) primeiro.
    else if (sort === "recent")
      list = [...list].sort(
        (a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "") || desempatePorId(a, b)
      );
    // Relevância com endereço: mais perto primeiro; senão, anúncios mais completos.
    else if (dist)
      list = [...list].sort((a, b) => dist.get(a.id)! - dist.get(b.id)! || desempatePorId(a, b));
    else
      // E810: a ordem de relevância pela função pura (mesma lista, mesma ordem, em qualquer carregamento).
      list = [...list].sort(comparaRelevancia);
    return list;
  }, [baseVisivel, dist, filtrosPainel, sort, mesesDoCartao]);

  // Prompt 37: tempos até o destino (do servidor, arredondados). O filtro "até N min" só vale com tempo de rota — sem
  // provedor, tudo fica "em linha reta" e ninguém some; a ordem "Mais perto do trabalho" usa as faixas de minutos.
  const idsSemTempo = useMemo(() => semTempo.map((p) => p.id), [semTempo]);
  const { tempos, carregando: calculandoTempos, reta: tempoEmLinhaReta } = useTempos(estadoDestino.destino, estadoDestino.modo, idsSemTempo);
  // E79: ponto do destino ativo (local pessoal ou âncora) para a linha reta no cartão que o servidor não traz.
  const alvoDestino = useMemo(() => pontoDoDestino(estadoDestino.destino, destinos), [estadoDestino.destino, destinos]);
  useEffect(() => {
    guardarDestinoDaBusca(estadoDestino.destino, estadoDestino.modo, alvoDestino);
  }, [estadoDestino.destino, estadoDestino.modo, alvoDestino]);
  const results = useMemo(() => {
    if (!estadoDestino.destino) return semTempo;
    let list = semTempo;
    if (estadoDestino.ate && !tempoEmLinhaReta && tempos.size > 0) list = list.filter((p) => {
      const t = tempos.get(p.id);
      return t?.min != null && t.min <= estadoDestino.ate;
    });
    // E523: sem tempo de rota (linha reta), o limite "até N min" não era aplicado — 15 min a pé mantinha imóveis a ~4 km.
    // A rota nunca é mais curta que a linha reta: sai quem, nem na velocidade máxima do modo, chegaria no tempo.
    else if (estadoDestino.ate) list = list.filter((p) => !foraDoTempoPelaReta(distanciaAte(p, alvoDestino)?.metros, estadoDestino.modo, estadoDestino.ate));
    // A mesma conta que o cartão mostra: posição do servidor primeiro; o resto pela distância em linha reta.
    if (sort === "trabalho") list = ordenarPorDestino(list, (id) => tempos.get(id)?.pos, (p) => distanciaAte(p, alvoDestino)?.metros ?? null);
    return list;
  }, [semTempo, estadoDestino, tempos, tempoEmLinhaReta, sort, alvoDestino]);
  // A16: com "até N min", o filtro só está aplicado quando os tempos até o destino chegam.
  const contagemOk = contagemPronta({ urlAplicada: urlAplicada && localTrabalhoLido, aguardandoTempos: !!(estadoDestino.destino && estadoDestino.ate && calculandoTempos) });
  const opcoesOrdem = (recentes: string): [string, string][] => [
    ...(estadoDestino.destino ? ([["trabalho", "Mais perto do trabalho"]] as [string, string][]) : []),
    // E1395: a ordem do mockup aprovado (MOCKUP-E1390, passo 4) — Relevância, Menor preço, Maior preço, Mais recentes.
    ["relevance", "Relevância"],
    ["price-asc", "Menor preço"],
    ["price-desc", "Maior preço"],
    ["recent", recentes],
  ];

  const activeCount =
    (maxPrice || minPrice ? 1 : 0) +
    (minBedrooms || quartosExtra.studioOnly ? 1 : 0) +
    (quartosExtra.minBathrooms ? 1 : 0) +
    acessibilidade.length +
    (adults > 1 || children > 0 ? 1 : 0) +
    (maxPeriod ? 1 : 0) +
    (typeFilter ? 1 : 0) +
    (faixa ? 1 : 0) +
    (dataEntrada ? 1 : 0) +
    (dataEntrada && datasFlexiveis ? 1 : 0) +
    (garantia ? 1 : 0) +
    (internetMin || soInternetMedida ? 1 : 0) +
    (negociaOnly ? 1 : 0) + // E439
    (silenciosoOnly ? 1 : 0) + // Filtros pacote 1
    (contasOnly ? 1 : 0) + // Filtros pacote 1
    (precoJustoOnly ? 1 : 0) + // E572/E580
    (niveis.length ? 1 : 0) + // E573
    [petsOnly, furnishedOnly, readyToLiveOnly, homeOfficeOnly, workLocatedOnly, invoiceOnly, operatedOnly].filter(
      Boolean
    ).length +
    comodidades.length;

  // E1390: o número no ícone de filtros da barra — tudo o que mora na folha "Filtros" (a duração e as datas flexíveis
  // moram na linha de resumo da barra e não contam aqui).
  const secundariosAtivos = contarFiltrosPainel(filtrosPainel) - (filtrosPainel.periodo ? 1 : 0) - (filtrosPainel.entrada && filtrosPainel.datasFlexiveis ? 1 : 0);

  // Link do Pedido de Moradia com os parâmetros da busca já preenchidos (Fase 4).
  const pedidoHref = useMemo(() => {
    const q = new URLSearchParams();
    if (locationQuery.trim()) q.set("cidade", locationQuery.trim());
    if (dataEntrada) q.set("inicio", dataEntrada);
    if (maxPeriod > 0) q.set("meses", String(Math.round(maxPeriod / 30)));
    if (adults > 1) q.set("adultos", String(adults));
    if (children > 0) q.set("criancas", String(children));
    if (maxPrice > 0) q.set("orcamento", String(maxPrice));
    if (internetMin > 0) q.set("internet", String(internetMin));
    const s = q.toString();
    return `/pedidos/novo${s ? `?${s}` : ""}`;
  }, [locationQuery, dataEntrada, maxPeriod, adults, children, maxPrice, internetMin]);

  // "Ampliar a busca": afrouxa os filtros secundários, mantém a cidade e a data.
  function ampliarBusca() {
    setMaxPrice(0);
    setMinPrice(0);
    setMinBedrooms(0);
    setQuartosExtra({ minBathrooms: 0, studioOnly: false, numeroExato: false, exatoBanheiros: false });
    setAcessibilidade([]);
    setAdults(1);
    setChildren(0);
    setMaxPeriod(0);
    setTypeFilter("");
    setGarantia("");
    setFaixa("");
    setPetsOnly(false); setPetPorte("");
    setReadyToLiveOnly(false);
    setHomeOfficeOnly(false);
    setWorkLocatedOnly(false);
    setInvoiceOnly(false);
    setOperatedOnly(false);
    setNegociaOnly(false);
    setPrecoJustoOnly(false);
    setNiveis([]);
    setComodidades([]);
    setInternetMin(0);
    setSoInternetMedida(false);
    setFurnishedOnly(false);
  }

  // Busca por descrição (ordem c470bb63): cidades e bairros que existem no catálogo.
  const locaisDoCatalogo = useMemo(
    () => [...new Set(properties.flatMap((p) => [p.city, p.neighborhood]).filter(Boolean))],
    [properties]
  );
  // Só mexe no que a descrição citou; o resto dos filtros fica como a pessoa deixou.
  function aplicarDescricao(f: FiltrosDescricao) {
    if (f.maxPrice) {
      setMaxPrice(f.maxPrice);
      setMinPrice(0);
    }
    if (f.minBedrooms) setMinBedrooms(f.minBedrooms);
    if (f.petsOnly) {
      setPetsOnly(true);
      setPetPorte(f.petPorte);
    }
    if (f.homeOfficeOnly) setHomeOfficeOnly(true);
    if (f.readyToLiveOnly) setReadyToLiveOnly(true);
    if (f.furnishedOnly) setFurnishedOnly(true);
    if (f.comodidades.length) setComodidades((l) => [...new Set([...l, ...f.comodidades])]);
    if (f.local) {
      setLocationQuery(f.local);
      setGeoCenter(null);
    }
  }
  function removerDescricao(chave: ChaveChip) {
    if (chave === "local") {
      setLocationQuery("");
      setGeoCenter(null);
    } else if (chave === "maxPrice") {
      setMaxPrice(0);
      setMinPrice(0);
    }
    else if (chave === "minBedrooms") setMinBedrooms(0);
    else if (chave === "petsOnly") {
      setPetsOnly(false);
      setPetPorte("");
    } else if (chave === "homeOfficeOnly") {
      setHomeOfficeOnly(false);
      setSoInternetMedida(false);
    }
    else if (chave === "readyToLiveOnly") setReadyToLiveOnly(false);
    else if (chave === "furnishedOnly") setFurnishedOnly(false);
    else setComodidades((l) => l.filter((c) => c !== chave));
  }

  // Muda sempre que um filtro muda: o "Salvar busca" reconsulta se a busca atual já está salva.
  const versaoBusca = [
    locationQuery, geoCenter?.lat, geoCenter?.lng, radiusKm, maxPrice, minPrice, minBedrooms, adults, children, maxPeriod, sort, typeFilter,
    faixa, dataEntrada, garantia, petsOnly, petPorte, furnishedOnly, readyToLiveOnly, homeOfficeOnly, workLocatedOnly, invoiceOnly, operatedOnly, negociaOnly, silenciosoOnly, contasOnly, precoJustoOnly, comodidades.join(","),
    internetMin, soInternetMedida, datasFlexiveis, nivelMin, niveis.join(","),
    quartosExtra.minBathrooms, quartosExtra.studioOnly, quartosExtra.numeroExato, quartosExtra.exatoBanheiros, acessibilidade.join(","),
  ].join("|");
  // E589: define os filtros da busca a partir da folha (sem fechar nada) — o "Mostrar N" e o "Limpar tudo" usam a mesma.
  function definirFiltrosDoPainel(f: FiltrosPainel) {
    setMaxPrice(f.maxPrice);
    setMinPrice(f.minPrice ?? 0);
    setMinBedrooms(f.studioOnly ? 0 : f.minBedrooms);
    setQuartosExtra({ minBathrooms: f.minBathrooms ?? 0, studioOnly: !!f.studioOnly, numeroExato: !!f.numeroExato, exatoBanheiros: !!f.exatoBanheiros });
    setAcessibilidade(f.acessibilidade ?? []);
    setPetsOnly(f.petsOnly);
    setPetPorte(f.petsOnly ? f.petPorte : "");
    setHomeOfficeOnly(f.homeOfficeOnly);
    setReadyToLiveOnly(f.readyToLiveOnly);
    setComodidades(comodidadesValidas(f.comodidades));
    setInternetMin(f.internetMin);
    setNivelMin(f.nivelMin ?? "");
    setNiveis(f.niveis ?? []);
    setSoInternetMedida(f.homeOfficeOnly && f.soInternetMedida);
    // Só sobraram os de internet não medida: o botão da folha já abre essa lista.
    setVerNaoMedidos(contarComPainel(f) === 0 && contarNaoMedidos(f) > 0);
    // A folha não edita a data; "Limpar tudo" a apaga junto com os outros filtros (a contagem já contava sem ela).
    setDataEntrada(f.entrada);
    setDatasFlexiveis(!!f.entrada && f.datasFlexiveis);
    setMaxPeriod(f.periodo);
    setTypeFilter(f.tipo);
    setGarantia(f.garantia);
    setInvoiceOnly(f.notaOnly);
    setOperatedOnly(f.gestorOnly);
    setNegociaOnly(f.negociaOnly ?? false);
    setSilenciosoOnly(f.silenciosoOnly ?? false);
    setContasOnly(f.contasOnly ?? false);
    setPrecoJustoOnly(f.precoJustoOnly ?? false);
  }
  function aplicarPainel(f: FiltrosPainel) {
    definirFiltrosDoPainel(f);
    setPainelAberto(false);
    setQuartosAberto(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // A cidade da linha da contagem.
  const cidadesDaLista = [...new Set(properties.map((p) => p.city).filter(Boolean))];
  const cidadeDaLista = cidadesDaLista.length === 1 ? cidadesDaLista[0] : "";

  return (
    // Computador (lg+, ordem ca0e7dad): largura total; a linha de pílulas, a contagem e a lista (~58%, 3 cards por
    // linha) + mapa fixo (~42%).
    <div className="flex flex-col pb-4 pt-2 sm:pb-6 lg:px-6 lg:py-0" data-testid="busca">
      {/* E82-A + E91 + E95 (mockup BUSCA-CARD): UMA linha de controles e, acima da lista, SÓ a linha da contagem com
          "Salvar busca" e "Descrever o que procuro". Nada de título grande, banner, caixa de destino ou de descrição na
          página: o destino vive no painel da pílula Local; a descrição, numa folha. */}
      {/* E780: no celular a faixa de filtros (chips + Mais filtros · Ordenar · Mapa) fica PRESA logo abaixo do cabeçalho, inteira, e
          a contagem rola por baixo dela. Antes tudo rolava e o cabeçalho fixo cobria a metade de cima dos chips. No computador
          (lg+) a faixa segue no fluxo. */}
      {/* E1461 (12/12): sem sessão, o topo público está em todas as larguras — a faixa prende-se logo abaixo dele (72 px), como
          antes do E1404. E1427: com sessão, a faixa do menu único (44 px) fica em cima em todas as larguras — os filtros
          prendem-se debaixo dela (o <html> leva data-faixa enquanto ela está na tela). */}
      {/* E1405: presa, a faixa mostra a borda de baixo (cinza do contorno); solta, a mesma borda é transparente — prender não
          empurra a lista. Sem sombra: a única da casa é a do botão flutuante. */}
      <div
        ref={faixaRef}
        className={cn("sticky top-18 z-30 bg-white lg:static [html[data-faixa]_&]:top-11 border-b lg:border-b-0", faixaPresa ? "border-line" : "border-transparent")}
        data-testid="busca-topo-fixo"
        data-barra-fixa
        data-presa={faixaPresa ? "1" : "0"}
      >
      {/* E1390 (decisão do Daniel, 10/12): no celular a barra e a linha de controles vão de fora a fora — só a margem
          pequena (16 px, a do FF); nada de coluna estreita centrada. */}
      {/* E1397 (à FF): a barra encosta no cabeçalho — só 8 px de ar (antes 24 a 32 px vazios). */}
      <div data-sem-faixa-flutuante className="container-page max-sm:px-4 lg:max-w-none lg:px-0 lg:pt-2">
        <BarraPilulas
          filtros={filtrosPainel}
          contar={contarComPainel}
          aplicar={aplicarPainel}
          local={locationQuery}
          moradores={{ adultos: adults, criancas: children }}
          onBuscar={(b) => {
            // E1397: o "Buscar" da folha aplica a cidade, os moradores e os filtros de uma vez.
            if (b.local !== locationQuery) {
              setLocationQuery(b.local);
              setGeoCenter(null);
            }
            setAdults(b.adultos);
            setChildren(b.criancas);
            aplicarPainel(b.filtros);
          }}
          nMaisFiltros={secundariosAtivos}
          onMaisFiltros={() => setPainelAberto(true)}
          onQuartos={() => setQuartosAberto(true)}
          versaoBusca={versaoBusca}
          mostrarSalvar={results.length > 0}
          mapa={comMapa ? mapaInteiro : mapaNoCelular}
          onMapa={() => (comMapa ? setMapaInteiro((v) => !v) : setMapaNoCelular((v) => !v))}
        />
      </div>
      </div>

      <div className="container-page max-sm:px-4 lg:max-w-none lg:px-0">
        {/* A linha da contagem (E91): "15 imóveis em Uberlândia · R$ 0 de taxa para você" + Salvar busca + Descrever +
            Publicar pedido (E106). */}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1" data-testid="linha-contagem">
          <h1 className="text-base font-semibold tabular-nums text-ink" data-testid="titulo-busca">
            {/* Conformidade fina (01/11, mockup busca-card): o lugar em verde, o resto em tinta (o texto é o mesmo). */}
            {/* A16: até o filtro estar aplicado, o carregamento no lugar do número. */}
            {!contagemOk ? (
              <span data-testid="contagem-carregando" role="status" aria-live="polite" className="text-muted motion-safe:animate-pulse">
                {CONTAGEM_CARREGANDO}
              </span>
            ) : (() => {
              const texto = contagemDaBusca({ n: results.length, local: localDoTitulo || cidadeDaLista });
              const i = texto.lastIndexOf(" em ");
              return i < 0 ? texto : (
                <>
                  {texto.slice(0, i + 4)}
                  <span className="text-forest" data-testid="titulo-busca-local">{texto.slice(i + 4)}</span>
                </>
              );
            })()}
          </h1>
          {/* Conformidade (30/10): no celular o complemento quebrava a linha começando pelo "·" solto; lá ele fica na
              linha de baixo, sem o separador; do sm para cima, na mesma linha, com o "·". */}
          {contagemOk && results.length > 0 && (
            <span className="w-full text-sm text-muted sm:w-auto" data-testid="complemento-busca">
              <span aria-hidden className="hidden sm:inline">· </span>R$ 0 de taxa para você
            </span>
          )}
          {/* As duas ações ficam juntas (no celular, uma linha só abaixo da contagem). */}
          <div className="flex flex-wrap items-center gap-x-4">
            {/* E1390: o "Salvar busca" virou o botão redondo da linha de controles (um lugar só). */}
            <button type="button" onClick={() => setDescreverAberto(true)} className="inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-4 hover:text-forest" data-testid="abrir-descrever">
              Descrever o que procuro
            </button>
            {/* E106: o pedido de moradia na tela principal, como entrada SECUNDÁRIA (texto, nunca um 2º primário); o
                cartão do fim da lista continua. */}
            {PEDIDO_MORADIA_ON && (
              <Link href={pedidoHref} className="inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-4 hover:text-forest" data-testid="linha-publicar-pedido">
                Publicar pedido
              </Link>
            )}
          </div>
        </div>
      </div>

      {descreverAberto && (
        <BottomSheet open onClose={() => setDescreverAberto(false)} title="Descrever o que procuro" lateral testId="folha-descrever">
          <DescricaoBusca key={reinicioDescricao}
            locais={locaisDoCatalogo}
            onAplicar={(f) => {
              aplicarDescricao(f);
              setDescreverAberto(false);
            }}
            onRemover={removerDescricao}
          />
        </BottomSheet>
      )}
      {painelAberto && (
        // E82-A: "Mais filtros" já está na linha desde o 1º desenho; tocado antes de a URL ser lida (link com
        // ?garantia=…), a folha recomeça com os filtros que valem — nunca abre vazia por cima de uma busca filtrada.
        <FolhaFiltros
          key={JSON.stringify(filtrosPainel)}
          inicial={filtrosPainel}
          contar={contarComPainel}
          contarNaoMedidos={contarNaoMedidos}
          onAplicar={aplicarPainel}
          onLimpar={() => {
            // E1409 (ordem 2404): "Limpar tudo" é tudo — também Moradores e o que vive fora da folha.
            definirFiltrosDoPainel(FILTROS_PAINEL_VAZIOS);
            limparForaDaFolha();
          }}
          onFechar={() => setPainelAberto(false)}
          garantias={GARANTIAS_FILTRO}
          medicoes={medicoes}
          velocidades={velocidades}
          ordem={sort}
          opcoesOrdem={opcoesOrdem("Mais recentes")}
          onOrdem={(v) => setSort(v as typeof sort)}
        />
      )}

      {quartosAberto && (
        <FolhaQuartos
          key={JSON.stringify(filtrosPainel)}
          inicial={filtrosPainel}
          contar={contarComPainel}
          onAplicar={aplicarPainel}
          onFechar={() => setQuartosAberto(false)}
        />
      )}

      {/* Frente 3 (t70): sem a faixa do "Fale com a Viva" (C1b) — a /buscar não mostra o botão (E95) e o mapa termina na margem de 24 px (E659). */}
      <div data-sem-faixa-flutuante className="container-page mt-4 lg:flex lg:max-w-none lg:items-start lg:gap-6 lg:px-0 max-sm:px-4">
        {/* Estabilidade (02/11): a coluna do mapa é reservada pelo CSS (lg:), não pelo matchMedia — antes, no 1º desenho
            comMapa era falso, a lista ocupava 100% e encolhia para 58% quando o mapa entrava (CLS 0,30 a 1280 px).
            O componente do mapa continua carregando só no computador (comMapa). */}
        <div data-testid="busca-lista" className={cn("min-w-0 lg:py-4", mapaInteiro ? "lg:hidden" : "lg:block lg:w-[58%]", mapaNoCelular && "hidden")}>
          {/* E1389: a faixa "Comparar (N)" acima da lista (E529), faixa normal da página. */}
          <BarraCompararDaPagina />
          {/* E1298: a leitura da ocupação falhou — a lista vem inteira, sem tirar os ocupados, e diz isso no topo. */}
          {ocupacaoNaoConferida(properties) && (
            <p className="mb-4 rounded-lg bg-sage-100 px-4 py-3 text-sm font-medium text-forest" role="status" data-testid="aviso-ocupacao-nao-conferida">
              {AVISO_OCUPACAO_NAO_CONFERIDA}
            </p>
          )}
          {/* E723: sem imóvel real publicado, a lista é só de exemplos — e diz isso no topo. */}
          {soHaExemplos(results, (p) => isExemplo(p.id)) && !exemplosForcados && (
            <p className="mb-4 rounded-lg bg-sage-100 px-4 py-3 text-sm font-medium text-forest" data-testid="busca-so-exemplos">
              {TEXTO_VITRINE_SO_EXEMPLOS}
            </p>
          )}

          {results.length === 0 && nivelMin && contarComPainel({ ...filtrosPainel, nivelMin: "" }) > 0 ? (
            // NIVEL-BUSCA-A: o `?nivel=` zerou a busca — o aviso diz isso e "Ver todos" tira só o filtro de nível.
            <div className="flex flex-col items-start rounded-xl border border-line bg-white p-6 sm:p-8" data-testid="busca-vazia-nivel">
              <p className="font-title text-lg font-semibold text-ink">{avisoNivelSemResultado(nivelMin)}</p>
              <button type="button" onClick={() => setNivelMin("")} className={buttonClasses({ className: "mt-4" })} data-testid="busca-vazia-nivel-ver-todos">
                Ver todos
              </button>
            </div>
          ) : results.length === 0 ? (
            // Prompt 48: busca sem resultado diz o que aconteceu e dá os três próximos passos — pedido de moradia,
            // limpar filtros (ou ampliar a busca) e criar alerta. Sem ilustração genérica: E1374 fornada 3 (exceção do Gerente,
            // 09/12) — só o desenho da família da Viva ("busca"), por cima da frase.
            <div className="flex flex-col items-start rounded-xl border border-line bg-white p-6 sm:p-8" data-testid="busca-vazia">
              <IlustracaoViva nome="busca" className="h-24 w-32" />
              {/* E695: "ainda não chegou" só quando o lugar tem ZERO imóveis; havendo imóveis que a data/os filtros excluíram,
                  a mensagem é de data/filtro (com a próxima disponibilidade), e o convite de cidade não aparece. */}
              {situacaoVazia.tipo === "sem_disponibilidade" ? (
                <>
                  <p className="font-title text-lg font-semibold text-ink" data-testid="busca-vazia-titulo">{situacaoVazia.titulo}</p>
                  <p className="mt-1 max-w-md text-sm text-muted" data-testid="busca-vazia-proxima">{situacaoVazia.detalhe}</p>
                </>
              ) : (
                <>
                  <p className="font-title text-lg font-semibold text-ink" data-testid="busca-vazia-titulo">
                    {localDoTitulo
                      ? `Ainda não temos imóvel para essa busca em ${localDoTitulo}.`
                      : "Ainda não há imóveis para esta busca"}
                  </p>
                  <ConviteCidade texto={locationQuery} semDesenho />
                </>
              )}
              <p className="mt-1 max-w-md text-sm text-muted">
                {PEDIDO_MORADIA_ON
                  ? "Publique um pedido de moradia e os proprietários da cidade encontram você, ou crie um alerta para saber quando entrar um imóvel assim."
                  : "Crie um alerta para saber quando entrar um imóvel assim. Novos imóveis entram toda semana."}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                {PEDIDO_MORADIA_ON && (
                  <Link href={pedidoHref} className={buttonClasses()} data-testid="busca-vazia-pedido">
                    <Megaphone className="h-4 w-4" aria-hidden /> Publicar um pedido de moradia
                  </Link>
                )}
                {activeCount > 0 ? (
                  <button type="button" onClick={clearFilters} className={buttonClasses({ variant: "secondary" })} data-testid="busca-vazia-limpar">
                    Limpar filtros
                  </button>
                ) : (
                  <button type="button" onClick={ampliarBusca} className={buttonClasses({ variant: "secondary" })} data-testid="busca-vazia-ampliar">
                    Ampliar a busca
                  </button>
                )}
                <SalvarBusca versao={versaoBusca} rotulo="Criar alerta desta busca" rotuloSalva="Alerta criado" />
              </div>
              <Link
                href="/dashboard/imoveis/novo"
                className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-ink underline underline-offset-4 hover:text-forest"
              >
                É proprietário? Anuncie seu imóvel <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          ) : (
            // EXCEÇÃO da regra de grade par (ordem 86dcb4db, B2; decidido pela coordenação):
            // ao lado do mapa a /buscar mantém 3 cards por linha em telas largas (aprovado na ordem ca0e7dad).
            <div className="grid items-start gap-x-4 gap-y-8 sm:grid-cols-2 sm:gap-x-6 lg:gap-x-4 xl:grid-cols-3" data-testid="grade-resultados">
              {/* h2 (invisível) entre o h1 do topo e os h3 dos cards — sem pular nível. */}
              <h2 className="sr-only">Imóveis encontrados</h2>
              {results.map((p, i) => (
                <div
                  key={p.id}
                  data-testid="card-resultado"
                  data-id={p.id}
                  data-destaque={activeId === p.id || selecionadoId === p.id || abertoMapaId === p.id ? "1" : "0"}
                  onMouseEnter={() => setActiveId(p.id)}
                  onMouseLeave={() => setActiveId(null)}
                  className={cn(
                    // E1358: min-w-0 — o título numa linha (truncate) não alarga o item da grade.
                    "flex min-w-0 flex-col rounded-xl transition-shadow",
                    (activeId === p.id || selecionadoId === p.id || abertoMapaId === p.id) && "ring-2 ring-forest ring-offset-4"
                  )}
                >
                  {/* E1358: só o primeiro cartão carrega com prioridade; os outros, preguiçosos. */}
                  <PropertyCard
                    property={p}
                    periodMonths={mesesDoCartao}
                    prioridade={i === 0}
                    filtrosAtivos={filtrosDoCartao}
                    cartaoNoCelular={CARTAO_NO_CELULAR.listaDaBusca}
                  />
                  {/* E1078: com o filtro de velocidade ligado, quem entra pela velocidade INFORMADA (sem medição) leva o rótulo. */}
                  {(internetMin > 0 || soInternetMedida) && velocidadeDoImovel(p, new Date())?.medida === false && (
                    <p className="mt-2 text-sm text-muted" data-testid="rotulo-nao-medida">
                      {ROTULO_NAO_MEDIDA}
                    </p>
                  )}
                  {/* Imóvel sem ponto (ou sem tempo depois do cálculo): sem dado, sem linha. */}
                  {(() => {
                    // E79: o km (linha reta enquanto não houver rota) fica sempre visível com destino ativo; nunca some.
                    const texto = estadoDestino.destino ? textoDoCartao(tempos.get(p.id)?.texto, distanciaAte(p, alvoDestino), calculandoTempos) : null;
                    return texto ? (
                      <p className="mt-2 text-sm font-medium text-ink" data-testid="tempo-cartao">
                        {texto}
                      </p>
                    ) : null;
                  })()}
                </div>
              ))}
            </div>
          )}

          {/* Prompt 57, fase 2: nenhum imóvel some por não ter testado a internet — os de internet informada, mas não
              medida, ficam no fim da lista, com o rótulo "não medida". */}
          {desconhecidos > 0 && (
            <p className="mt-8 text-sm text-muted" data-testid="velocidade-desconhecida">{textoVelocidadeDesconhecida(desconhecidos)}</p>
          )}
          {naoMedidos.length > 0 && (
            <section className="mt-8" data-testid="nao-medidos">
              <button
                type="button"
                onClick={() => setVerNaoMedidos((v) => !v)}
                aria-expanded={verNaoMedidos}
                data-testid="mais-nao-medidos"
                className="flex min-h-11 w-full items-center justify-between gap-3 rounded-xl border border-line px-4 py-3 text-left text-sm font-medium text-ink hover:border-ink"
              >
                {textoMaisNaoMedidos(naoMedidos.length)}
                <ChevronDown className={cn("h-4 w-4 shrink-0 motion-safe:transition-transform", verNaoMedidos && "rotate-180")} aria-hidden />
              </button>
              {verNaoMedidos && (
                <div className="mt-6 grid items-start gap-x-4 gap-y-8 sm:grid-cols-2 sm:gap-x-6 lg:gap-x-4 xl:grid-cols-3" data-testid="grade-nao-medidos">
                  {naoMedidos.map((p) => (
                    <div key={p.id} data-testid="card-nao-medido" data-id={p.id} className="flex min-w-0 flex-col">
                      <PropertyCard property={p} periodMonths={mesesDoCartao} filtrosAtivos={filtrosDoCartao} />
                      <p className="mt-2 text-sm text-muted" data-testid="rotulo-nao-medida">
                        {ROTULO_NAO_MEDIDA}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Menos de 3 imóveis REAIS (Prompt 30, item 6): a porta do pedido, já com cidade, datas e valor. */}
          {PEDIDO_MORADIA_ON && results.length > 0 && mostrarCartaoPedido(results, (p) => isExemplo(p.id)) && (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line px-4 py-4" data-testid="busca-cartao-pedido">
              <p className="min-w-0 text-sm font-medium text-ink">{TEXTO_CARTAO_PEDIDO}</p>
              <Link href={pedidoHref} className={buttonClasses({ variant: "secondary", size: "sm" })}>
                <Megaphone className="h-4 w-4" aria-hidden /> Publicar pedido
              </Link>
            </div>
          )}


          {/* O botão flutuante "Fale com a Viva" não aparece aqui (cobria "Mais filtros"). */}
          <p className="mt-6 text-center text-sm text-muted" data-testid="buscar-ajuda">
            Precisa de ajuda?{" "}
            <Link href="/ajuda" className="font-semibold text-ink underline underline-offset-4">
              Fale com a Viva
            </Link>
          </p>
        </div>

        {/* Mapa (só lg+): fixo sob a faixa de filtros e ocupa a altura visível. E659: termina DENTRO da margem da página
            (sem margem negativa): colado na borda da janela, os rótulos dos bairros e a atribuição do mapa (canto
            inferior direito) eram cortados. */}
        <div
          data-testid="busca-mapa"
          ref={refMapaInteiro}
          className={cn(
            "relative lg:sticky lg:top-18 lg:block lg:h-[calc(100vh-4.5rem)] lg:shrink-0 lg:bg-surface-2",
            mapaInteiro ? "lg:relative lg:top-0 lg:w-full" : "lg:w-[42%]",
            mapaNoCelular ? "block h-[28svh] w-full overflow-hidden rounded-xl" : "hidden",
          )}
          style={alturaMapaInteiro ? { height: alturaMapaInteiro } : undefined}
          data-inteiro={mapaInteiro ? "1" : "0"}
        >
          {(comMapa || mapaNoCelular) && (
            <SearchMap
              properties={results}
              activeId={activeId}
              onHover={setActiveId}
              selectedId={selecionadoId}
              onSelect={setSelecionadoId}
              onAberto={setAbertoMapaId}
              focus={geoCenter}
              radiusKm={radiusKm}
              semCartao={!comMapa}
              className="h-full w-full rounded-none border-0 border-l border-line lg:rounded-xl lg:border"
            />
          )}
          {/* F4: com o mapa em tela inteira, "Voltar à lista" (canto de baixo à esquerda) volta ao lado a lado. */}
          {mapaInteiro && (
            <button
              type="button"
              onClick={() => setMapaInteiro(false)}
              className="absolute bottom-6 left-6 z-[500] hidden min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-ink shadow-flutuante hover:border-ink lg:inline-flex"
              data-testid="voltar-lista-mapa"
            >
              <MapPin className="h-4 w-4" aria-hidden /> Voltar à lista
            </button>
          )}
        </div>

        {/* F5 (mockup busca-mapa-mobile): por baixo do mapa, a folha de cartões — o imóvel do pin tocado primeiro — e o
            botão "Lista" para voltar. A pega no topo é só desenho (a folha rola com a página). */}
        {mapaNoCelular && (
          <section data-testid="folha-mapa" aria-label="Imóveis do mapa" className="mt-3 rounded-t-xl bg-white px-4 pb-(--folga-flutuante-celular) pt-3 lg:hidden">
            <div aria-hidden className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-line" />
            <ul className="flex flex-col gap-6">
              {cartoesDaFolha(results, selecionadoId).map((p) => (
                <li key={p.id} data-testid="cartao-folha-mapa" data-id={p.id}>
                  <CartaoFolhaMapa property={p} periodMonths={mesesDoCartao} />
                </li>
              ))}
            </ul>
          </section>
        )}
        {/* E1373 (especificação aprovada do E1358): com a lista à vista, a pílula "Mapa | N imóveis" flutua no lugar do
            "Lista" e abre a vista do mapa. */}
        {contagemOk && mostraPilulaMapa({ n: results.length, mapaNoCelular }) && (
          <PilulaMapaFlutuante n={results.length} onAbrir={() => setMapaNoCelular(true)} />
        )}
        {mapaNoCelular && (
          // Acima da barra de abas do celular (vn-lista-mapa parte de --altura-abas).
          <Button
            type="button"
            variant="flutuante"
            onClick={() => setMapaNoCelular(false)}
            className="vn-lista-mapa fixed left-1/2 z-30 -translate-x-1/2 gap-2 bg-forest font-semibold hover:bg-night lg:hidden"
            data-testid="botao-lista-mapa"
          >
            <List className="h-4 w-4" aria-hidden /> Lista
          </Button>
        )}
      </div>
    </div>
  );
}


