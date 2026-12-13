"use client";

import { FRASE_CONVERSA_CHAT } from "@/config/conversa-chat";
import { ETAPAS_CANDIDATURA, TERMOS_CANDIDATURA, LIMITE_APRESENTACAO, etapaAnterior, proximaEtapa, progressoEtapa, validarApresentacao, type EtapaCandidatura } from "@/lib/candidatura-etapas";
import { AvisoPetCandidatura } from "@/components/property/aviso-pet-candidatura";
import { ProblemaComIsto } from "@/components/ajuda/problema-com-isto";
import { hojeBR } from "@/lib/utils";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  MapPin,
  Check,
  CheckCircle2,
  FileSignature,
  MessageSquare,
  MessageCircle,
  ShieldCheck,
  ArrowRight,
  CalendarDays,
  Clock,
  Handshake,
  Hash,
  X,
} from "lucide-react";
import type { Property } from "@/lib/types";
import { Button, ButtonLink, buttonClasses, marcaCta } from "@/components/ui/button";
import { FRASE_CTA_IMOVEL, ROTULO_CTA_IMOVEL } from "@/lib/imovel-cta";
import { ShareButton } from "@/components/share-button";
import { VisitaPresencial, VisitaVideo } from "@/components/property/visita-video";
import { destinoDoRodape } from "@/lib/visitas/escolha-modalidade";
import { minhasVisitasNoImovel } from "@/lib/data/visitas-video-actions";
import type { EstadoVisitaAnuncio, ModalidadeVisita } from "@/lib/visitas-video";
import { useAuthStore } from "@/lib/store";
import { ConviteFotoCandidatura } from "@/components/account/convite-foto-candidatura";
import { alvoAbrir, urlLoginParaAbrir, type AlvoAbrir } from "@/lib/imovel/abrir-apos-login";
import { urlEntrada } from "@/lib/auth/entrada";
import { IdealPara } from "@/components/property/ideal-para";
import { CompararNoAnuncio } from "@/components/property/comparar-no-anuncio";
import { PropertyTags, InvoiceBadge, InsuranceBadge } from "@/components/ui/badge";
import { SelosAnuncio } from "@/components/property/selos-anuncio";
import { selosDaFoto } from "@/lib/cartao-selos-foto";
import { notaDoImovel } from "@/lib/imovel/nota-do-imovel";
import { NotaDoImovelTopo } from "@/components/property/nota-do-imovel";
import { ComparacaoAirbnbFicha } from "@/components/precos/comparacao-airbnb-ficha";
import { SELO_NF_UI } from "@/lib/flags";
import { ImoveisParecidos } from "@/components/property/imoveis-parecidos";
import { PropertyGallery } from "@/components/property-gallery";
import { VideoWalkthrough } from "@/components/video-walkthrough";
import { VideoArquivoPlayer } from "@/components/video-arquivo";
import { requestLead } from "@/lib/data/actions";
import { getMeusDados } from "@/lib/data/perfil-actions";
import { MOTIVOS, isMotivo } from "@/lib/pedidos/pedidos";
import { marcarVisto } from "@/lib/marcas/actions";
import { useMarcasStore } from "@/lib/marcas/store";
import { CHAVE_ULTIMA_BUSCA, ultimaBuscaParaPedido } from "@/lib/marcas/regra";
import { CHAVE_VOLTAR_BUSCA, ROTULO_VOLTAR_BUSCA, destinoVoltarBusca } from "@/lib/imovel/voltar-busca";
import type { LeadKind } from "@/lib/leads";
import { hojeEmBrasilia } from "@/lib/datas-brasilia";
import { PriceCard } from "@/components/property/price-card";
import { AvisoAntigolpe } from "@/components/seguranca/aviso-antigolpe";
import { BarraFixaCelular } from "@/components/property/barra-fixa-celular";
import { FAIXA_TESTE, FAIXA_TESTE_VISITANTE, modoAnuncioTeste } from "@/lib/data/anuncio-teste";

/** E796: a faixa do anúncio de teste é o motivo do "Pedir para morar" desativado (aria-describedby). */
const ID_FAIXA_TESTE = "faixa-anuncio-teste";
import { barraFixaImovel } from "@/lib/barra-fixa-imovel";
import { calcularTotalMensal, estadiaDoImovelEmDias } from "@/lib/precos";
import { linhasDoTotalDaProposta, totalDaPagina } from "@/lib/cartao-modelo";
import { abaixoDaEstadiaMinima, estadiaMinimaDias } from "@/lib/availability";
import { quartosTexto, banheirosTexto } from "@/lib/anuncio/plural";
import { FavoriteButton } from "@/components/favorite-button";
import { AmenitiesGrid } from "@/components/property/amenities-grid";
import { WorkspaceSection } from "@/components/property/workspace-section";
import { LocationNearby } from "@/components/property/location-nearby";
import { GoogleProximities } from "@/components/property/google-proximities";
import { StayRules } from "@/components/property/stay-rules";
import { DestaquesImovel } from "@/components/property/destaques-imovel";
import { SobreImovel } from "@/components/property/sobre-imovel";
import { BomSaber } from "@/components/property/bom-saber";
import { EstruturaInformada } from "@/components/property/estrutura-informada";
import type { ChecklistEstrutura } from "@/lib/selos-estrutura";
import { escalaDaBarra } from "@/lib/estilo/barra-progresso";
import { PadraoMinimoImovel } from "@/components/conforto/padrao-minimo-imovel";
import { NivelImovel } from "@/components/niveis/nivel-imovel";
import { AvaliacaoFicha } from "@/components/niveis/avaliacao-ficha";
import type { Exibicao59 } from "@/lib/data/exibicao-59";
import { AvailabilityCalendar } from "@/components/property/availability-calendar";
import { CaminhoReserva } from "@/components/property/caminho-reserva";
import { PrivacidadeAcesso } from "@/components/property/privacidade-acesso";
import { OwnerCard } from "@/components/property/owner-card";
import { DenunciarAnuncio } from "@/components/anuncio/denunciar-anuncio";
import type { PerfilProprietario } from "@/lib/data/perfil-proprietario";
import { Reviews } from "@/components/property/reviews";
import { CartaoSuave } from "@/components/property/cartao-suave";
import { PerguntaAoDono } from "@/components/property/pergunta-ao-dono";
import { caminhoDaRecusa, type CaminhoRecusa, type SeloPergunta } from "@/lib/anuncio/pergunta-ao-dono";
import { meuSeloDaPergunta } from "@/lib/data/pergunta-selo-actions";
import { CHAVE_CARTAO_FECHADO, CHAVE_VISTOS, mostrarCartaoSuave, registrarAnuncioVisto, urlEntrarVoltandoAqui } from "@/lib/anuncio/isca";
import { CampoData } from "@/components/ui/campo-data";
import { AvaliacoesExemplo } from "@/components/property/avaliacoes-exemplo";
import { FaixaProprietario } from "@/components/property/faixa-proprietario";
import { avaliacoesDoExemplo, proprietarioDoExemplo, respostaExemploLabel, SELO_EXEMPLO } from "@/config/exemplo-proprietarios";
import { ComposicaoCustos } from "@/components/property/composicao-custos";
import { linhaRespostaJuntoAoPreco } from "@/lib/anuncio/resposta-junto-preco";
import { fraseDisponivelAPartirDe } from "@/lib/anuncio/disponivel-a-partir";
import { isExemplo, EXEMPLO_SEM_CONTATO, EXEMPLO_AVISO_DEMO } from "@/lib/demo-listing";
import { destinoContatoViva, parcelasDoResumo, resumoSolicitacao } from "@/lib/reserva-imovel";
import { SELECAO_VAZIA, comEntrada, comEntradaDaBusca, entradaDaBusca, comPessoas, comSaida, linhaPeriodoNaMensagem, diasDaSelecao, mesesDoTotalDaPagina, type SelecaoEstadia } from "@/lib/imovel/selecao-estadia";
import { registrarEvento } from "@/lib/eventos/registrar";
import { NavSecoes } from "@/components/property/nav-secoes";
import { dataDisponivelPublica, secoesDoImovel, sinaisDeConfianca, type SinalConfianca } from "@/lib/imovel-pagina";
import { seloSeguroVisivel } from "@/lib/anuncio/nada-nasce-decidido";
import { videoDoAnuncio } from "@/lib/video-anuncio";
import { CLASSE_ICONE_LISTA, TRACO_ICONE_LISTA } from "@/lib/anuncio/comodidades-icones";
import { linhaLocalizacao } from "@/lib/localizacao";

/** E53: linhas do resumo à vista no passo Revisar (o resto fica em "Detalhes dos valores"). */
const LINHAS_REVISAR = new Set(["Motivo da estadia", "Mensal", "Total por mês (com contas)", "Total do contrato", "Conta do total"]);

export function PropertyDetail({
  property: anuncio,
  similar,
  tituloOutros = "Imóveis parecidos",
  proprietario = null,
  exibicao59 = null,
  estrutura = null,
  donoTeste = false,
  haReal,
}: {
  property: Property;
  similar: Property[];
  /** E1454 fatia 1: "Outros imóveis em {cidade}" quando há imóveis da mesma cidade (outrosImoveis). */
  tituloOutros?: string;
  /** E786: o dono é conta de teste (lido no servidor) — o anúncio é de teste mesmo sem a marca no título. */
  donoTeste?: boolean;
  proprietario?: PerfilProprietario | null;
  /** Prompt 59-A: padrão mínimo confirmado e taxa de manutenção no prazo (anúncio de exemplo: null). */
  exibicao59?: Exibicao59 | null;
  /** E225-A: a estrutura informada pelo proprietário (só de anúncio ativo; exemplo: null). */
  estrutura?: ChecklistEstrutura | null;
  /** E1294: há imóvel real publicado (lido no servidor)? Sem nenhum, o exemplo não oferece "Ver imóveis reais". */
  haReal: boolean;
}) {
  // Anúncio de EXEMPLO: sem nota, avaliações, selos do dono, taxa de resposta,
  // "Aceita Seguro-Fiança" (em estruturação) nem dados do Google — nada disso
  // existe de verdade para um anúncio ilustrativo.
  const property = isExemplo(anuncio) ? semSinaisInventados(anuncio) : anuncio;
  const router = useRouter();
  // 65-B: uma fonte só — o arquivo enviado vence; o link do YouTube/Vimeo só sem arquivo.
  const video = videoDoAnuncio(property);
  const [pending, setPending] = useState<LeadKind | null>(null);
  const [sent, setSent] = useState<{ duvida?: boolean; visita?: boolean }>({});
  const [selfNote, setSelfNote] = useState(false);
  const [leadErro, setLeadErro] = useState<string | null>(null);
  const [candidatouSe, setCandidatouSe] = useState(false);
  // F37: quando a pessoa quer entrar (opcional); o Fechamento do dono abre com essa data.
  // E53: entrada, saída e pessoas são UMA seleção — o calendário de Disponibilidade, a caixa de reserva e o diálogo do
  // "Solicitar" leem e escrevem a mesma (regras em selecao-estadia).
  const [selecao, setSelecao] = useState<SelecaoEstadia>(SELECAO_VAZIA);
  // E673: a primeira entrada possível (o calendário lê os períodos ocupados); o cartão de preço e a barra dizem a mesma data.
  const [disponivelDesde, setDisponivelDesde] = useState<string | null>(null);
  const inicioDesejado = selecao.entrada;
  // Motivo da estadia (lista única MOTIVOS): vem do perfil, editável; o servidor revalida.
  const [motivoEstadia, setMotivoEstadia] = useState("");
  // E1454 fatia 3 (adenda): o motivo só vai ao proprietário com esta marca, pedido a pedido — começa DESMARCADA.
  const [enviarMotivo, setEnviarMotivo] = useState(false);
  // Prompt 8: quantas pessoas vão morar (vai na candidatura; o servidor confere com a capacidade).
  const pessoas = selecao.pessoas;
  // Composer de dúvida: o morador escreve a mensagem de verdade. A visita presencial (prompt 23) tem o próprio pedido,
  // com até 3 horários em horário de Brasília, como a visita por vídeo.
  const [composeKind, setComposeKind] = useState<"duvida" | null>(null);
  const [composeText, setComposeText] = useState("");
  // QA do Muse (18/10): sem login, "Agendar visita" e "Visita por vídeo" levam ao login e voltam com a janela aberta.
  const usuario = useAuthStore((s) => s.user);
  const authChecked = useAuthStore((s) => s.authChecked);
  const semLogin = authChecked && !usuario && !isExemplo(property);
  // E93: anúncio de teste aberto pelo link. Quem não é o dono nem admin (e enquanto a sessão não carregou) vê a faixa
  // e o "Solicitar" desativado; o dono, o admin e a conta de teste (is_teste) veem a página normal, com a faixa discreta.
  const modoTeste = modoAnuncioTeste(property.title, { dono: !!usuario && usuario.id === property.ownerId, admin: usuario?.role === "admin", teste: usuario?.isTeste === true }, donoTeste);
  // QA do Muse (29/10): enquanto a sessão ou o perfil (is_teste) não chegaram, o anúncio de teste não mostra a faixa de
  // visitante — antes ela piscava para a conta de teste até o perfil carregar. O "Solicitar" fica só desativado.
  const aguardandoPerfil = modoTeste === "visitante" && (!authChecked || (!!usuario && usuario.isTeste === undefined));
  const testeVisitante = modoTeste === "visitante" && !aguardandoPerfil;
  const [abrirVideo, setAbrirVideo] = useState(false);
  const [abrirPresencial, setAbrirPresencial] = useState(false);
  // "Agendar visita" do rodapé fixo do celular: abre a mesma janela do cartão (cada toque soma 1).
  const [sinalVisita, setSinalVisita] = useState(0);
  // E422: o rodapé abre o diálogo pelo botão de vídeo quando a presencial já está ocupada.
  const [sinalVideo, setSinalVideo] = useState(0);
  const irParaLogin = (alvo: AlvoAbrir) => router.push(urlLoginParaAbrir(property.id, alvo));
  useEffect(() => {
    const alvo = alvoAbrir(window.location.search);
    if (!alvo) return;
    const t = setTimeout(() => {
      if (alvo === "visita") setAbrirPresencial(true);
      else setAbrirVideo(true);
    }, 0);
    return () => clearTimeout(t);
  }, []);
  // Passo de confirmação do "Enviar candidatura": resumo + (exemplo) aviso de demonstração.
  const [solicitacaoAberta, setSolicitacaoAberta] = useState(false);
  // E518: o Esc fecha o "Pedir para morar" (em qualquer passo) — menos durante o envio.
  useEffect(() => {
    if (!solicitacaoAberta) return;
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === "Escape" && pending === null) setSolicitacaoAberta(false);
    };
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [solicitacaoAberta, pending]);
  const [solicitacaoErro, setSolicitacaoErro] = useState<string | null>(null);
  // Candidatura em etapas (ordem eb4b11d8): revisar → mensagem → confirmar → confirmação.
  const [etapa, setEtapa] = useState<EtapaCandidatura>("revisar");
  const [apresentacao, setApresentacao] = useState("");

  // Avaliações — FONTE ÚNICA (A2): usa o array real de reviews, igual à seção de
  // avaliações. `rating` só é usado como média quando há review real.
  const exemplo = isExemplo(property);
  const reviewsReais = property.reviews?.length ?? 0;
  // Anúncio de exemplo (prompt 9): dados de demonstração, só em anúncio de exemplo e sempre marcados.
  const donoExemplo = exemplo ? proprietarioDoExemplo(property.id) : null;
  const avaliacoesExemplo = exemplo ? avaliacoesDoExemplo(property.id) : [];
  // E1345: a nota do imóvel ao lado do título vem da fonte única (a mesma do comparar).
  const nota = notaDoImovel(property);
  const temFaixa = !!donoExemplo || !!proprietario;
  // E1454 fatia 1: o tempo de resposta junto ao preço, só com dado real (o medido das conversas ou o do exemplo).
  const fraseDisponivel = fraseDisponivelAPartirDe(dataDisponivelPublica(disponivelDesde, property.availableFrom), hojeEmBrasilia());
  const resposta = donoExemplo
    ? linhaRespostaJuntoAoPreco(donoExemplo.nome, respostaExemploLabel(donoExemplo.respostaHoras))
    : linhaRespostaJuntoAoPreco(proprietario?.nome, proprietario?.resposta?.tempo);

  // Dúvida / visita / candidatura: registra o interesse e avisa o proprietário
  // (pela plataforma). Candidatura segue para o fluxo de fechamento.
  // Evento anônimo de uso (0067): uma visualização por abertura do anúncio.
  useEffect(() => {
    if (!isExemplo(property)) registrarEvento("ver_anuncio", { imovelId: property.id, cidade: property.city });
  }, [property]);

  // E329 (01/11) + varredura 01/11: visita em aberto deste morador neste imóvel (agendada, pedida ou já passada) → o
  // botão daquela modalidade mostra o estado e leva a Visitas.
  // E423: guarda DE QUEM são os estados; enquanto não chegam para o usuário atual, os botões de visita esperam (antes
  // "Visita por vídeo" aparecia no 1º desenho e trocava para "Visita agendada" quando a consulta chegava).
  const [visitasDe, setVisitasDe] = useState<{ para: string | null; estados: Partial<Record<ModalidadeVisita, EstadoVisitaAnuncio>> }>({ para: null, estados: {} });
  const usuarioId = usuario?.id ?? null;
  const visitas = visitasDe.para === usuarioId ? visitasDe.estados : {};
  const carregandoVisitas = !exemplo && (!authChecked || (!!usuarioId && visitasDe.para !== usuarioId));
  // E424: pedido enviado → o botão daquela modalidade mostra "… pedida" com a explicação, sem recarregar.
  const aoPedirVisita = (m: ModalidadeVisita) => setVisitasDe((v) => ({ para: v.para, estados: { ...v.estados, [m]: "pedida" } }));
  useEffect(() => {
    if (!usuarioId || isExemplo(property)) return;
    let vivo = true;
    void minhasVisitasNoImovel(property.id)
      .then((m) => {
        if (vivo) setVisitasDe({ para: usuarioId, estados: m });
      })
      // Falhou a leitura: libera os botões (o servidor segue sendo a trava).
      .catch(() => {
        if (vivo) setVisitasDe({ para: usuarioId, estados: {} });
      });
    return () => {
      vivo = false;
    };
  }, [usuarioId, property]);

  // E1454 fatia 4: sem sessão, este aparelho conta os anúncios abertos; ao 3.º aparece o cartão suave. "Agora não" cala-o
  // por 30 dias. Só neste aparelho (localStorage), nada vai ao servidor.
  const [cartaoSuave, setCartaoSuave] = useState(false);
  useEffect(() => {
    if (!semLogin) return;
    try {
      const ls = window.localStorage;
      let antes: unknown = null;
      try {
        antes = JSON.parse(ls.getItem(CHAVE_VISTOS) ?? "null");
      } catch {
        antes = null;
      }
      const vistos = registrarAnuncioVisto(antes, property.id);
      ls.setItem(CHAVE_VISTOS, JSON.stringify(vistos));
      const fechado = Number(ls.getItem(CHAVE_CARTAO_FECHADO));
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o localStorage só no navegador (SSR não tem)
      setCartaoSuave(mostrarCartaoSuave(vistos, Number.isFinite(fechado) && fechado > 0 ? fechado : null, Date.now()));
    } catch {
      /* localStorage bloqueado: sem cartão */
    }
  }, [semLogin, property.id]);
  const fecharCartaoSuave = () => {
    setCartaoSuave(false);
    try {
      window.localStorage.setItem(CHAVE_CARTAO_FECHADO, String(Date.now()));
    } catch {
      /* sem localStorage: fecha só agora */
    }
  };

  // E1455 (E1454 fatia 5): "Fazer uma pergunta" a partir do cartão do proprietário. A regra (sessão + CAF dos dois lados)
  // é do servidor; a tela segue o que ele devolve. Sem sessão, o botão leva ao /auth com a volta a este anúncio.
  const [pergunta, setPergunta] = useState<{ aberta: boolean; texto: string; enviando: boolean; recusa: CaminhoRecusa | null; erro: string | null; selo: SeloPergunta | null }>(
    { aberta: false, texto: "", enviando: false, recusa: null, erro: null, selo: null },
  );
  const abrirPergunta = () => {
    if (semLogin) {
      router.push(urlEntrarVoltandoAqui(property.id));
      return;
    }
    setPergunta({ aberta: true, texto: "", enviando: false, recusa: null, erro: null, selo: null });
    void meuSeloDaPergunta()
      .then((selo) => setPergunta((p) => ({ ...p, selo })))
      .catch(() => {});
  };
  const enviarPergunta = async () => {
    setPergunta((p) => ({ ...p, enviando: true, recusa: null, erro: null }));
    const r = await requestLead(property.id, property.title, "duvida", pergunta.texto).catch(() => null);
    if (r?.ok) {
      setPergunta((p) => ({ ...p, aberta: false, enviando: false }));
      setSent((s) => ({ ...s, duvida: true }));
      return;
    }
    if (r?.selfOwned) setSelfNote(true);
    const recusa = caminhoDaRecusa(property.id, r);
    setPergunta((p) => ({
      ...p,
      enviando: false,
      recusa,
      erro: r?.error ?? (recusa ? null : "Não foi possível enviar agora. Verifique a conexão e tente novamente."),
    }));
  };

  // Marca "Visto" (ordem 8302024d): só logado grava; deslogado/exemplo ignoram em silêncio.
  const marcarVistoLocal = useMarcasStore((s) => s.marcarVistoLocal);
  useEffect(() => {
    if (isExemplo(property)) return;
    void marcarVisto(property.id).then((r) => {
      if (r.ok) marcarVistoLocal(property.id);
    });
  }, [property, marcarVistoLocal]);

  // Pedido pré-preenchido: data de entrada da última busca (editável; vencida ou estranha é descartada).
  // E920: a DURAÇÃO da última busca não entra mais na página. Ela era lida aqui, depois de carregar, e trocava sozinha o
  // período do total ("em 1 mês" → "em 6 meses"). O total abre e fica no período de referência (mesesDoTotalDaPagina).
  const [avisoDataBusca, setAvisoDataBusca] = useState<string | null>(null);
  useEffect(() => {
    try {
      const { inicio } = ultimaBuscaParaPedido(window.localStorage.getItem(CHAVE_ULTIMA_BUSCA), hojeBR());
      // E517: a data da busca só pré-seleciona se couber neste anúncio (disponibilidade e mínimo); senão, aviso.
      const daBusca = entradaDaBusca(inicio, { availableFrom: property.availableFrom, availableUntil: property.availableUntil, minDias: property.minPeriodDays, hoje: hojeBR() });
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o localStorage só no navegador (SSR não tem)
      // E816: a entrada que vem da busca fica MARCADA como tal (a tela diz "da sua última busca" e deixa limpar).
      if (daBusca.entrada) setSelecao((atual) => (atual.entrada ? atual : comEntradaDaBusca(atual, daBusca.entrada)));
      setAvisoDataBusca(daBusca.aviso);
    } catch {
      /* localStorage bloqueado: segue sem pré-preencher */
    }
  }, [property.availableFrom, property.availableUntil, property.minPeriodDays]);

  // Candidatura pré-preenchida com o motivo do perfil (deslogado: sem sessão, fica vazio).
  useEffect(() => {
    if (isExemplo(property)) return;
    let vivo = true;
    void getMeusDados()
      .then((d) => {
        if (vivo && d && isMotivo(d.motivoEstadia)) setMotivoEstadia((atual) => atual || d.motivoEstadia);
      })
      .catch(() => {});
    return () => {
      vivo = false;
    };
  }, [property]);

  async function handleLead(kind: LeadKind, note?: string) {
    // DEMONSTRAÇÃO (anúncio de exemplo): abre o mesmo fluxo, mas não chama o servidor nem grava nada.
    if (exemplo) {
      setLeadErro(EXEMPLO_AVISO_DEMO);
      return false;
    }
    if (kind === "candidatura") registrarEvento("iniciar_candidatura", { imovelId: property.id, cidade: property.city });
    setPending(kind);
    setLeadErro(null);
    // E53: a saída ainda não tem coluna no pedido — com o período completo ela segue numa linha da mensagem.
    const periodo = kind === "candidatura" ? linhaPeriodoNaMensagem(selecao) : null;
    if (periodo) note = note ? `${note}\n\n${periodo}` : periodo;
    const r = await requestLead(property.id, property.title, kind, note, kind === "candidatura" && inicioDesejado ? inicioDesejado : undefined, kind === "candidatura" && enviarMotivo ? motivoEstadia : undefined, kind === "candidatura" ? pessoas : undefined, kind === "candidatura" && selecao.saida ? selecao.saida : undefined, kind === "candidatura" && enviarMotivo).catch(() => null);
    setPending(null);
    if (r?.needsAuth) {
      // Sem sessão: leva ao login e volta para este anúncio depois de entrar (a visita volta com a janela aberta).
      router.push(kind === "visita" ? urlLoginParaAbrir(property.id, "visita") : urlEntrada(kind === "candidatura" ? "candidatura" : "mensagem", `/imoveis/${property.id}`));
      return false;
    }
    if (r?.selfOwned) {
      setSelfNote(true);
      return false;
    }
    if (r?.exemplo) {
      setLeadErro(EXEMPLO_SEM_CONTATO);
      return false;
    }
    // Falha real (rede/servidor): NUNCA deixa o botão "morto" — mostra o erro.
    if (!r || !r.ok) {
      // E581: a razão do servidor aparece quando há (ex.: candidatura já respondida → falar pelo chat).
      setLeadErro(r?.error ?? "Não foi possível enviar agora. Verifique a conexão e tente novamente.");
      return false;
    }
    if (kind === "candidatura") {
      // Candidatura NÃO é fechamento (este nasce quando o PROPRIETÁRIO aceita):
      // confirma o envio e aponta o acompanhamento em Mensagens.
      setCandidatouSe(true);
      registrarEvento("enviar_candidatura", { imovelId: property.id, cidade: property.city });
      return true;
    }
    setSent((s) => ({ ...s, [kind]: true }));
    return true;
  }

  // "Enviar candidatura" nunca fica mudo: valida o que foi preenchido e abre o passo de confirmação.
  // E520: data digitada que não é real (o campo entrega vazio) vira erro no resumo, nunca "sem data" calado.
  const [datasInvalidas, setDatasInvalidas] = useState({ entrada: false, saida: false });
  // E562 (telas): o total da estadia em DIAS exatos (estadiaDoImovelEmDias) — a mesma regra da proposta; nada de meses
  // arredondados (43 dias = "1 mês + 13 dias", não 2 meses).
  const diasEscolhidos = diasDaSelecao(selecao);
  // E725: abaixo da estadia mínima a estadia é inválida: não se precifica (nem total no cartão, nem na barra, nem no resumo);
  // fica só o aviso "Estadia mínima de N dias".
  const abaixoDoMinimo = abaixoDaEstadiaMinima(diasEscolhidos, property.minPeriodDays);
  const diasSelecao = abaixoDoMinimo ? null : diasEscolhidos;
  const estadiaSelecao = diasSelecao ? estadiaDoImovelEmDias(property, diasSelecao) : null;
  const resumo = resumoSolicitacao({ monthlyPrice: property.monthlyPrice, inicioDesejado, fimDesejado: selecao.saida, motivoEstadia: enviarMotivo ? motivoEstadia : "", hoje: hojeBR(), limpezaEstadia: property.limpezaEstadia, totalMensal: calcularTotalMensal(property).total, ...parcelasDoResumo(calcularTotalMensal(property)), estadiaDias: estadiaSelecao, totalDaProposta: diasSelecao ? linhasDoTotalDaProposta(property, diasSelecao) : null, entradaInvalida: datasInvalidas.entrada, saidaInvalida: datasInvalidas.saida, janela: { availableFrom: property.availableFrom, availableUntil: property.availableUntil, minDias: property.minPeriodDays, maxDias: property.maxPeriodDays } });
  // E520: a confirmação mostra a mensagem como ela vai — telefone e e-mail já ocultados (a mesma máscara do envio).
  const previaMensagem = validarApresentacao(apresentacao);
  function abrirSolicitacao() {
    if (testeVisitante) return;
    if (aguardandoPerfil) return;
    setLeadErro(null);
    // E53: o erro de data é ao vivo (resumo.erro); aqui só zera o da mensagem.
    setSolicitacaoErro(null);
    setEtapa("revisar");
    setSolicitacaoAberta(true);
  }
  async function enviarSolicitacao() {
    if (resumo.erro) return;
    const msg = validarApresentacao(apresentacao);
    if (!msg.ok) {
      setSolicitacaoErro(msg.erro);
      setEtapa("mensagem");
      return;
    }
    // A confirmação aparece na própria janela (candidatouSe); o servidor mascara contato de novo.
    await handleLead("candidatura", msg.texto || undefined);
  }

  // E207: "← Voltar aos resultados" só quando este imóvel foi aberto pela /buscar (nesta aba).
  const [voltarBusca, setVoltarBusca] = useState<string | null>(null);
  useEffect(() => {
    try {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setVoltarBusca(destinoVoltarBusca(window.sessionStorage.getItem(CHAVE_VOLTAR_BUSCA), property.id));
    } catch {
      /* armazenamento bloqueado: sem o voltar */
    }
  }, [property.id]);

  // Confirmação da candidatura (não é fechamento): o proprietário recebeu o
  // perfil; o acompanhamento segue em Mensagens. Nudge de verificação — nunca
  // bloqueio (candidatar sem selo é permitido; o dono vê "verificação pendente").
  const confirmacaoCandidatura = (
    <div className="flex flex-col gap-3 rounded-xl border border-sage-200 bg-sage-100 p-4 text-center">
      <CheckCircle2 className="mx-auto h-8 w-8 text-forest" />
      <div>
        <p className="font-title font-semibold text-ink">Candidatura enviada</p>
        <p className="mt-1 text-sm text-muted">
          O proprietário recebeu seu perfil. O acompanhamento segue em Mensagens — se ele aceitar,
          vocês conversam e partem para o fechamento.
        </p>
      </div>
      <Link
        href="/dashboard/mensagens"
        className={buttonClasses({ size: "sm" })}
      >
        <MessageSquare className="h-4 w-4" /> Acompanhar em Mensagens
      </Link>
      <Link
        href="/dashboard/verificacao?como=inquilino"
        className="flex items-start gap-2 rounded-xl bg-blue-50 px-3 py-3 text-left text-xs text-blue-800 transition-colors hover:bg-blue-100"
      >
        <ShieldCheck className="mt-1 h-4 w-4 shrink-0 text-blue-600" />
        <span>
          <strong>Complete seu perfil</strong> — ajuda o proprietário a decidir. <ArrowRight className="inline h-3 w-3" />
        </span>
      </Link>
    </div>
  );

  // WhatsApp: SEMPRE o da Viva (com o código do imóvel) — o contato do dono nunca é exibido (E445: telefone e e-mail não são trocados, em nenhuma fase).
  const contatoViva = destinoContatoViva(property.id);

  // E53: entrada, saída e pessoas — os MESMOS campos na caixa ("candidatura-*") e no diálogo ("solicitacao-*"),
  // ligados à mesma seleção do calendário: mudar em um muda nos outros e o total recalcula.
  const camposPeriodo = (prefixo: "candidatura" | "solicitacao") => (
    <>
      {/* Um embaixo do outro, na largura do cartão (Q3: campo de data inteiro no iPhone, como o select do motivo). */}
      <label className="flex flex-col gap-1 text-xs font-medium text-ink">
        Quando quer entrar?
        <CampoData
          data-testid={`${prefixo}-inicio`}
          min={hojeBR()}
          value={selecao.entrada}
          onChange={(e) => setSelecao((s) => comEntrada(s, e.target.value))}
          aoInvalido={(inv) => setDatasInvalidas((d) => ({ ...d, entrada: inv }))}
          className="h-11 rounded-xl border border-line bg-white px-3 text-base text-ink"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-ink">
        Até quando?
        <CampoData
          data-testid={`${prefixo}-saida`}
          min={selecao.entrada || hojeBR()}
          value={selecao.saida}
          onChange={(e) => setSelecao((s) => comSaida(s, e.target.value))}
          aoInvalido={(inv) => setDatasInvalidas((d) => ({ ...d, saida: inv }))}
          className="h-11 rounded-xl border border-line bg-white px-3 text-base text-ink"
        />
      </label>
      <label className="flex flex-col gap-1 text-xs font-medium text-ink">
        Quantas pessoas vão morar?
        <select
          data-testid={`${prefixo}-pessoas`}
          value={pessoas}
          onChange={(e) => setSelecao((s) => comPessoas(s, Number(e.target.value)))}
          className="h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink"
        >
          {Array.from({ length: Math.max(1, Math.min(20, property.maxGuests ?? 10)) }, (_, i) => i + 1).map((n) => (
            <option key={n} value={n}>
              {n === 1 ? "1 pessoa" : `${n} pessoas`}
            </option>
          ))}
        </select>
      </label>
    </>
  );

  // Bloco de ações reutilizado dentro do card de preço.
  const actions = candidatouSe ? (
    confirmacaoCandidatura
  ) : (
    <div className="flex flex-col gap-2">
      {exemplo ? (
        <div data-testid="exemplo-sem-acoes" className="rounded-lg bg-sage-100 px-3 py-3 text-sm text-ink">
          <p>
            Este anúncio é de exemplo, para você ver como a Viva funciona. Por isso aqui não dá para pedir para morar, enviar mensagem, agendar visita ou fazer visita por vídeo:
            nada seria enviado a ninguém. Nos anúncios reais, esses botões ficam neste lugar.
          </p>
          {/* E1294: sem imóvel real publicado, "Ver imóveis reais" levaria aos mesmos exemplos — a saída só existe com um real. */}
          {haReal && (
            <ButtonLink href="/buscar" variant="secondary" size="sm" className="mt-3" data-testid="exemplo-ver-reais">
              Ver imóveis reais
            </ButtonLink>
          )}
        </div>
      ) : (
        <>
      {/* E713: os campos de reserva só existem no anúncio real; no exemplo a coluna é a explicação + "Ver imóveis reais" (E694). */}
      {camposPeriodo("candidatura")}
      <label className="flex flex-col gap-1 text-xs font-medium text-ink">
        Motivo da estadia (opcional)
        <select
          data-testid="candidatura-motivo"
          value={motivoEstadia}
          onChange={(e) => setMotivoEstadia(e.target.value)}
          className="h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink"
        >
          <option value="">Prefiro não informar</option>
          {MOTIVOS.map((m) => (
            <option key={m.key} value={m.key}>
              {m.label}
            </option>
          ))}
        </select>
      </label>
      {/* E1454 fatia 3 (adenda): o motivo só viaja com esta marca, neste pedido; começa desmarcada. Saúde chega ao dono só
          como "Saúde", com as categorias que importam. */}
      {motivoEstadia && (
        <label className="flex items-start gap-3 text-sm text-ink">
          <input
            type="checkbox"
            data-testid="candidatura-enviar-motivo"
            checked={enviarMotivo}
            onChange={(e) => setEnviarMotivo(e.target.checked)}
            className="mt-1 h-5 w-5 shrink-0 accent-forest"
          />
          <span>Enviar meu motivo ao proprietário neste pedido. Sem marcar, o pedido vai sem motivo.</span>
        </label>
      )}
      {/* UM primário por tela (Prompt 41): "Pedir para morar" (IMÓVEL-CTA; antes, "Solicitar") é a candidatura de sempre. No celular e
          no tablet (< lg) ele mora no rodapé fixo; aqui aparece só no computador. */}
      <Button
        variant="primary"
        size="lg"
        className={testeVisitante ? "hidden h-auto min-h-12 w-full whitespace-normal px-3 py-2 text-center leading-snug lg:inline-flex" : "hidden w-full lg:inline-flex"}
        onClick={abrirSolicitacao}
        disabled={pending !== null || testeVisitante || aguardandoPerfil}
        // E796: desativado no anúncio de teste, o botão aponta para a faixa que diz por quê (sem trava silenciosa).
        aria-describedby={testeVisitante ? ID_FAIXA_TESTE : undefined}
        data-testid="cartao-solicitar"
      >
        {!testeVisitante && <FileSignature className="h-4 w-4" />}
        {testeVisitante ? FAIXA_TESTE_VISITANTE : pending === "candidatura" ? "Enviando..." : ROTULO_CTA_IMOVEL}
      </Button>
      {/* IMÓVEL-CTA (adendo de 24/10): a frase de tranquilidade, em texto pequeno, logo sob o botão. */}
      {!testeVisitante && (
        <p className="hidden text-center text-xs leading-snug text-muted lg:block" data-testid="cta-frase">
          {FRASE_CTA_IMOVEL}
        </p>
      )}
      {/* A visita é opção, nunca trava a solicitação: texto terciário. */}
      <VisitaPresencial
        propertyId={property.id}
        exemplo={exemplo}
        haReal={haReal}
        estado={visitas.presencial}
        estados={visitas}
        carregando={carregandoVisitas}
        onPedido={aoPedirVisita}
        semLogin={semLogin}
        abrirInicial={abrirPresencial}
        abrirSinal={sinalVisita}
        variante="tertiary"
        onEntrar={() => irParaLogin("visita")}
      />
      <VisitaVideo
        propertyId={property.id}
        exemplo={exemplo}
        haReal={haReal}
        estado={visitas.video}
        estados={visitas}
        carregando={carregandoVisitas}
        onPedido={aoPedirVisita}
        semLogin={semLogin}
        abrirInicial={abrirVideo}
        abrirSinal={sinalVideo}
        onEntrar={() => irParaLogin("video")}
      />
      <Button
        variant="secondary"
        size="md"
        className="w-full"
        onClick={() => {
          setComposeText("");
          setComposeKind("duvida");
        }}
        disabled={pending !== null || sent.duvida}
      >
        {sent.duvida ? (
          <>
            <Check className="h-4 w-4" /> Mensagem enviada
          </>
        ) : (
          <>
            <MessageSquare className="h-4 w-4" />
            {pending === "duvida" ? "Enviando..." : "Enviar mensagem"}
          </>
        )}
      </Button>
        </>
      )}
      {/* Superfície 4 / V-A (L-384): no exemplo não há botão de mensagem — o aviso do cartão do proprietário explica. */}
      {!exemplo && (
        <>
          <a
            data-cta={marcaCta("secondary")}
            href={contatoViva.href}
            className={buttonClasses({ variant: "secondary", size: "md", className: "w-full" })}
          >
            <MessageCircle className="h-4 w-4" /> {contatoViva.rotulo}
          </a>
          <p className="text-center text-xs text-muted">
            {FRASE_CONVERSA_CHAT}
          </p>
        </>
      )}
      <AvisoPetCandidatura petsAllowed={property.petsAllowed} regras={property.petsRegras} exemplo={exemplo} />
      <AvisoAntigolpe />
      {sent.duvida && <p className="text-center text-xs text-sage">Mensagem enviada. O proprietário responde aqui na plataforma.</p>}
      {leadErro && <p className="text-center text-xs text-red-600">{leadErro}</p>}
      {selfNote && (
        <p className="text-center text-xs text-muted">
          Este é o seu anúncio. Os interessados aparecem em{" "}
          <Link href="/dashboard/leads" className="underline">
            Leads
          </Link>
          .
        </p>
      )}
    </div>
  );

  // Modal de composição da dúvida/visita — o morador escreve o que quer.
  const composer = composeKind && (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-night/40 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      onClick={() => setComposeKind(null)}
    >
      <div
        className="w-full max-w-md rounded-t-xl bg-white p-4 sm:rounded-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-title text-lg font-semibold text-ink">
          Tirar uma dúvida
        </h3>
        {/* E694: no exemplo o aviso vem ANTES da caixa de texto, e a caixa e o "Enviar" ficam desligados. */}
        {exemplo && (
          <p data-testid="mensagem-exemplo-aviso" className="mt-2 rounded-lg bg-sage-100 px-3 py-2 text-xs font-medium text-forest">
            Este anúncio é de exemplo: nenhuma mensagem é enviada. A caixa abaixo só mostra como é.
          </p>
        )}
        <p className="mt-1 text-sm text-muted">
          Escreva sua pergunta sobre o imóvel. O proprietário responde pela plataforma.
        </p>
        <textarea
          rows={4}
          disabled={exemplo}
          autoFocus
          value={composeText}
          onChange={(e) => setComposeText(e.target.value)}
          placeholder="Ex.: O condomínio tem academia? Aceita 2 pessoas?"
          className="mt-3 w-full rounded-xl border border-sage-200 px-4 py-3 text-sm outline-none focus:border-sage"
        />
        <p className="mt-1 flex items-center gap-1 text-xs text-muted">
          <ShieldCheck className="h-3.5 w-3.5 text-sage" /> Não compartilhe telefone ou e-mail —
          a conversa segue toda pela plataforma.
        </p>
        {leadErro && <p className="mt-2 text-sm text-red-600">{leadErro}</p>}
        <div className="mt-4 flex justify-end gap-2">
          <Button variant="ghost" size="sm" onClick={() => setComposeKind(null)} disabled={pending !== null}>
            {exemplo ? "Entendi" : "Cancelar"}
          </Button>
          <Button
            variant="primary"
            size="sm"
            disabled={exemplo || pending !== null || composeText.trim().length < 3}
            onClick={async () => {
              const ok = await handleLead(composeKind, composeText);
              if (ok) setComposeKind(null);
            }}
          >
            {pending !== null ? "Enviando..." : "Enviar"}
          </Button>
        </div>
      </div>
    </div>
  );

  // Candidatura em etapas (modal no celular e no computador): barra de progresso, Revisar → Mensagem → Confirmar.
  const fotoCapa = property.photos?.[0];
  const solicitacao = solicitacaoAberta && (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-night/40 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="solicitacao-titulo"
      data-testid="solicitacao-passo"
      onClick={() => !candidatouSe && setSolicitacaoAberta(false)}
    >
      <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-xl bg-white p-4 sm:rounded-xl" onClick={(e) => e.stopPropagation()}>
        {/* E518: o X de fechar em todos os passos (antes só havia "Voltar"/"Cancelar"). */}
        <button
          type="button"
          aria-label="Fechar"
          data-testid="solicitacao-fechar"
          disabled={pending !== null}
          onClick={() => setSolicitacaoAberta(false)}
          className="absolute right-2 top-2 grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-surface-2 hover:text-ink disabled:opacity-50"
        >
          <X className="h-5 w-5" aria-hidden />
        </button>
        {candidatouSe ? (
          <div data-testid="candidatura-confirmada" className="flex flex-col gap-3 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-forest" />
            <h3 id="solicitacao-titulo" className="font-title text-lg font-semibold text-ink">Candidatura enviada</h3>
            {fotoCapa && (
              // eslint-disable-next-line @next/next/no-img-element -- miniatura da capa; a foto já está carregada na galeria
              <img src={fotoCapa} alt={property.title} className="mx-auto h-28 w-full rounded-xl object-cover" />
            )}
            <p className="text-sm font-medium text-ink">{property.title}</p>
            <p className="text-sm text-muted">{resumo.linhas.find((l) => l.rotulo === "Entrada")?.rotulo}: {resumo.linhas.find((l) => l.rotulo === "Entrada")?.valor}</p>
            <div className="rounded-lg bg-surface-2 px-3 py-3 text-left text-sm text-muted">
              <p className="font-medium text-ink">O que acontece agora</p>
              <p className="mt-1">O proprietário recebeu seu perfil e responde pela plataforma. Se ele aceitar, vocês conversam e seguem para o fechamento. Você acompanha tudo em Mensagens.</p>
            </div>
            <Link href="/dashboard/mensagens" className={buttonClasses({ size: "sm" })}>
              <MessageSquare className="h-4 w-4" /> Acompanhar em Mensagens
            </Link>
            <Button variant="ghost" size="sm" onClick={() => setSolicitacaoAberta(false)}>Fechar</Button>
          </div>
        ) : (
          <>
            {!exemplo && (
            <div className="mb-3 pr-12" data-testid="candidatura-progresso">
              <div className="flex justify-between text-xs font-medium text-muted">
                {ETAPAS_CANDIDATURA.map((e, i) => (
                  <span key={e.chave} className={e.chave === etapa ? "text-forest" : undefined}>{i + 1}. {e.rotulo}</span>
                ))}
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-sage-100" role="progressbar" aria-valuenow={progressoEtapa(etapa)} aria-valuemin={0} aria-valuemax={100}>
                <div className="h-full w-full origin-left bg-forest motion-safe:transition-transform" style={escalaDaBarra(progressoEtapa(etapa))} />
              </div>
            </div>
            )}
            <h3 id="solicitacao-titulo" className="font-title text-lg font-semibold text-ink">
              {etapa === "revisar" ? "Revisar solicitação" : etapa === "mensagem" ? "Mensagem ao proprietário" : "Confirmar candidatura"}
            </h3>
            <p className="mt-1 text-sm text-muted">{property.title}</p>
            {/* E694: o caráter de exemplo se declara AQUI, antes de qualquer campo — nunca só no fim. */}
            {exemplo && (
              <p data-testid="solicitacao-demo" className="mt-3 rounded-lg bg-sage-100 px-3 py-2 text-center text-xs font-medium text-forest">
                Demonstração: este anúncio é de exemplo e a solicitação não é enviada.
              </p>
            )}
            {etapa === "mensagem" ? (
              <>
              {/* 61-B: a mensagem do dono para quem vai pedir, lida antes da apresentação (mascarada ao salvar e ao ler). */}
              {property.chegadaEPedido?.mensagemParaPedido && (
                <blockquote className="mt-3 rounded-lg bg-surface-2 px-3 py-3 text-sm text-ink" data-testid="mensagem-do-dono">
                  <span className="block text-xs font-medium text-muted">Recado do proprietário</span>
                  <span className="mt-1 block whitespace-pre-line">{property.chegadaEPedido.mensagemParaPedido}</span>
                </blockquote>
              )}
              <label className="mt-3 flex flex-col gap-1 text-sm font-medium text-ink">
                Apresente-se (opcional): conte o motivo da estadia e quem vai morar.
                <textarea
                  data-testid="candidatura-apresentacao"
                  value={apresentacao}
                  maxLength={LIMITE_APRESENTACAO}
                  rows={5}
                  onChange={(e) => setApresentacao(e.target.value)}
                  className="rounded-xl border border-line bg-white p-3 text-base font-normal text-ink"
                />
                <span className="text-xs font-normal text-muted">Telefone e e-mail não podem ser enviados: a conversa segue pela plataforma e eles são ocultados.</span>
              </label>
              </>
            ) : (
              <>
                {/* E53: no Revisar, entrada, saída e pessoas vêm da seleção da página e são editáveis aqui mesmo. */}
                {etapa === "revisar" && (
                  <div className="mt-3 flex flex-col gap-2" data-testid="solicitacao-periodo">
                    {camposPeriodo("solicitacao")}
                  </div>
                )}
                <dl className="mt-3 space-y-2 rounded-lg bg-surface-2 px-3 py-3 text-sm">
                  {(etapa === "revisar" ? resumo.linhas.filter((l) => l.revisar || LINHAS_REVISAR.has(l.rotulo) || l.rotulo.startsWith("Total da estadia (")) : resumo.linhas).map((l) => (
                    <div key={l.rotulo} className="flex items-baseline justify-between gap-3">
                      <dt className="text-muted">{l.rotulo}</dt>
                      <dd className="text-right font-medium text-ink">{l.valor}</dd>
                    </div>
                  ))}
                  {etapa !== "revisar" && (
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className="text-muted">Pessoas</dt>
                      <dd className="text-right font-medium text-ink">{pessoas === 1 ? "1 pessoa" : `${pessoas} pessoas`}</dd>
                    </div>
                  )}
                </dl>
                {etapa === "revisar" && (
                  <>
                    <button type="button" className="mt-2 text-sm font-medium text-forest underline" onClick={() => setSolicitacaoAberta(false)}>
                      Alterar o motivo
                    </button>
                    <details className="mt-3 rounded-lg border border-line px-3 py-2 text-sm" data-testid="candidatura-detalhes">
                      <summary className="cursor-pointer font-medium text-ink">Detalhes dos valores</summary>
                      <dl className="mt-2 space-y-2">
                        {resumo.linhas.filter((l) => !l.revisar && !LINHAS_REVISAR.has(l.rotulo) && l.rotulo !== "Entrada" && l.rotulo !== "Saída").map((l) => (
                          <div key={l.rotulo} className="flex items-baseline justify-between gap-3">
                            <dt className="text-muted">{l.rotulo}</dt>
                            <dd className="text-right text-ink">{l.valor}</dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  </>
                )}
                {etapa === "confirmar" && apresentacao.trim() && (
                  <p className="mt-3 rounded-lg border border-line px-3 py-2 text-sm text-muted">
                    <span className="font-medium text-ink">Sua mensagem: </span>{previaMensagem.ok ? previaMensagem.texto.slice(0, 200) : apresentacao.trim().slice(0, 200)}
                  </p>
                )}
                {etapa === "confirmar" && previaMensagem.ok && previaMensagem.mascarou && (
                  <p role="status" data-testid="candidatura-contato-ocultado" className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Telefone e e-mail foram ocultados: a conversa segue pela plataforma até o aceite.
                  </p>
                )}
                {etapa === "confirmar" && !exemplo && <ConviteFotoCandidatura />}
                {etapa === "confirmar" && <p className="mt-3 text-xs text-muted">{TERMOS_CANDIDATURA} <Link href="/termos" className="underline">Ler os termos</Link></p>}
              </>
            )}
            {(resumo.erro ?? solicitacaoErro) && (
              <p role="alert" data-testid="solicitacao-erro" className="mt-3 text-sm text-red-600">
                {resumo.erro ?? solicitacaoErro}
              </p>
            )}
            {!resumo.erro && !solicitacaoErro && leadErro && !exemplo && <p role="alert" className="mt-3 text-sm text-red-600">{leadErro}</p>}
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => (etapa === "revisar" ? setSolicitacaoAberta(false) : (setSolicitacaoErro(null), setEtapa(etapaAnterior(etapa))))}
                disabled={pending !== null}
              >
                {etapa === "revisar" ? (exemplo ? "Entendi" : "Cancelar") : "Voltar"}
              </Button>
              {etapa !== "confirmar" ? (
                !exemplo && (
                <Button variant="primary" size="sm" disabled={!!resumo.erro} onClick={() => setEtapa(proximaEtapa(etapa))}>
                  Continuar
                </Button>
                )
              ) : (
                !exemplo && (
                  <Button variant="primary" size="sm" disabled={pending !== null || !!resumo.erro} onClick={enviarSolicitacao}>
                    {pending === "candidatura" ? "Enviando..." : "Enviar candidatura"}
                  </Button>
                )
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );

  // Total pela duração (Prompt 41 + E920): o período que a pessoa escolheu nas datas (E53) ou, sem escolha, o período de
  // referência — a estadia mínima do imóvel, a mesma do cartão da busca. Nunca a duração guardada de uma busca antiga.
  const meses = mesesDoTotalDaPagina(selecao, property.minPeriodDays);
  // Linha-síntese (Prompt 41): pessoas · quartos · banheiros (as camas entram quando o anúncio tiver o dado).
  const sintese = [
    property.maxGuests != null ? `Até ${property.maxGuests} ${property.maxGuests === 1 ? "pessoa" : "pessoas"}` : null,
    quartosTexto(property.bedrooms),
    banheirosTexto(property.bathrooms),
    property.areaM2 ? `${property.areaM2} m²` : null,
    property.furnished ? "Mobiliado" : null,
    (property.parkingSpots ?? 0) > 0 ? `${property.parkingSpots} ${property.parkingSpots === 1 ? "vaga" : "vagas"}` : null,
  ].filter(Boolean) as string[];
  // Coração e compartilhar são ÍCONES (nunca botão com texto): sobre a foto no celular, ao lado do título no computador.
  const icones = (
    <>
      <FavoriteButton propertyId={property.id} />
      <ShareButton icone title={property.title} text={`${property.title} — Viva Nomads`} />
    </>
  );

  return (
    // Página PÚBLICA com fotos: "largura total" = a medida do container (1536 px, como o Furnished Finder), nunca a
    // tela inteira (ordem 4252e0d6, Daniel 16/10). Celular: a galeria vai de borda a borda (Prompt 41).
    // Ordem do Prompt 41: galeria → título → síntese → anfitrião → ("Onde você vai dormir" só quando as fotos
    // tiverem o cômodo marcado — o dado ainda não existe, então o bloco não aparece) → comodidades → regras →
    // disponibilidade → mapa aproximado → avaliações → proprietário; o rodapé fixo (celular) / cartão lateral
    // (computador) traz o valor e o "Solicitar".
    <div className="mx-auto w-full max-w-[1536px] px-4 py-8 pb-(--folga-rodape-imovel) sm:px-8 md:pr-(--faixa-flutuante) lg:px-(--faixa-flutuante) lg:pb-8" data-testid="imovel-largura-total">
      {modoTeste && !aguardandoPerfil && (
        <p
          role="note"
          id={ID_FAIXA_TESTE}
          data-testid="faixa-anuncio-teste"
          data-modo={modoTeste}
          // E786: UMA faixa, com o texto especificado e o mesmo desenho para a equipe e o visitante; quebra linha (sem
          // estouro horizontal). O que muda entre os dois é só o "Solicitar" (E93).
          className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-semibold text-ink break-words"
        >
          {FAIXA_TESTE}
        </p>
      )}
      {composer}
      {pergunta.aberta && (
        <PerguntaAoDono
          property={property}
          nomeDono={proprietario?.nome ?? property.ownerName ?? "o proprietário"}
          respostaLinha={resposta}
          selo={pergunta.selo}
          texto={pergunta.texto}
          onTexto={(texto) => setPergunta((p) => ({ ...p, texto }))}
          enviando={pergunta.enviando}
          recusa={pergunta.recusa}
          erro={pergunta.erro}
          onEnviar={enviarPergunta}
          onFechar={() => setPergunta((p) => ({ ...p, aberta: false }))}
        />
      )}
      {solicitacao}
      <BarraFixaCelular
        key={property.id}
        haReal={haReal}
        // Superfície 4 (H16, decisão do Gerente de 07/12): a barra fica só com o preço e o botão — a data mora no cartão do preço.
        barra={barraFixaImovel({ monthlyPrice: property.monthlyPrice, totalMensal: calcularTotalMensal(property).total, meses, textoDoTotal: totalDaPagina(property, meses, estadiaSelecao?.dias ?? null).texto, exemplo, candidatouSe })}
        pending={pending !== null}
        bloqueio={testeVisitante ? FAIXA_TESTE_VISITANTE : undefined}
        bloqueioMotivoId={ID_FAIXA_TESTE}
        aguardando={aguardandoPerfil}
        onSolicitar={abrirSolicitacao}
        onAgendarVisita={() => {
          if (semLogin) return irParaLogin("visita");
          if (carregandoVisitas) return;
          // E422: abre na modalidade livre (presencial, senão vídeo); as duas ocupadas → Visitas.
          const destino = destinoDoRodape(visitas);
          if (destino === "visitas") router.push("/dashboard/visitas");
          else if (destino === "video") setSinalVideo((n) => n + 1);
          else setSinalVisita((n) => n + 1);
        }}
      />
      {/* E207: sem migalhas visíveis (o BreadcrumbList segue nos dados estruturados, com a cidade). "← Voltar aos
          resultados" só para quem veio da /buscar, de volta à mesma busca com os filtros. */}
      {voltarBusca && (
        <Link href={voltarBusca} className="relative mb-8 inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-ink hover:text-forest md:mb-3" data-testid="voltar-resultados">
          <span aria-hidden>←</span> {ROTULO_VOLTAR_BUSCA}
        </Link>
      )}

      {/* Galeria: tela cheia no celular ("1/12", coração e compartilhar); mosaico de 5 no computador. */}
      <PropertyGallery
        photos={property.photos}
        title={property.title}
        readyToLive={property.readyToLiveBadge}
        videoUrl={video.tipo === "link" ? video.url : undefined}
        videoArquivoId={video.tipo === "arquivo" ? property.id : undefined}
        acoes={icones}
      />

      {/* Abas âncora presas ao rolar (ordem d943f893). */}
      <NavSecoes secoes={secoesDoImovel({ avaliacoes: exemplo ? avaliacoesExemplo.length : reviewsReais, temDono: !!(property.owner?.name ?? property.ownerName) })} />

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem] xl:grid-cols-[minmax(0,1fr)_26rem] xl:gap-12">
        {/* Conteúdo (seções roláveis) */}
        <div className="min-w-0 space-y-12">
          {/* Visão geral: título, síntese, anfitrião, sinais de confiança, vídeo e descrição. */}
          <div id="visao-geral" className="scroll-mt-36 space-y-12">
          <header>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm text-muted">
                <MapPin className="h-4 w-4" /> {linhaLocalizacao(property.neighborhood, property.city, property.state)}
              </div>
              <span className="flex items-center gap-2">
                {!exemplo && <ProblemaComIsto tipo="anuncio" id={property.id} />}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold text-ink lg:text-[28px]">{property.title}</h1>

            {/* Linha-síntese: pessoas · quartos · banheiros (+ m², mobiliado e vagas). */}
            <p className="mt-2 text-base tabular-nums text-ink" data-testid="imovel-sintese">
              {sintese.join(" · ")}
            </p>

            {/* "Ideal para" (QA do Prompt 40): saiu do cartão e mora aqui, logo depois da linha-síntese; regra em src/lib/ideal-para.ts ("Com pet" em 1º). */}
            <IdealPara property={property} className="mt-2 text-sm" />

            {/* E1358: a caixa "Comparar" saiu do cartão da busca; o /comparar entra por aqui. */}
            <CompararNoAnuncio propertyId={property.id} className="mt-2" />

            {/* Proprietário: foto, nome curto e selos (tempo de resposta e calendário em miúdo). */}
            <FaixaProprietario real={exemplo ? null : proprietario} exemplo={donoExemplo} hoje={hojeBR()} />

            {/* Sinais de confiança (só dado real): disponibilidade, resposta, tempo de casa, código. */}
            <ul data-testid="sinais-confianca" className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
              {/* Superfície 4 (H16): a data mora no cartão do preço — o topo já não a repete. */}
              {sinaisDeConfianca(property, hojeEmBrasilia())
                .filter((s) => s.tipo !== "disponibilidade")
                .filter((s) => !(temFaixa || exemplo) || (s.tipo !== "resposta" && s.tipo !== "desde"))
                .map((s) => (
                <li key={s.tipo} className={s.tipo === "codigo" ? "inline-flex items-center gap-2 text-xs text-muted" : "inline-flex items-center gap-2 text-ink"}>
                  <IconeSinal tipo={s.tipo} />
                  <span className={s.tipo === "disponibilidade" ? "font-semibold text-forest" : undefined}>{s.texto}</span>
                </li>
              ))}
            </ul>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {/* Anúncio de exemplo: selo honesto e visível. E926: o mesmo nome do cartão, pela constante única. */}
              {exemplo && (
                <span className="inline-flex items-center rounded-full bg-night px-3 py-1 text-xs font-semibold text-white" data-testid="selo-exemplo-topo">
                  {SELO_EXEMPLO}
                </span>
              )}
              {/* Fonte ÚNICA (A2): a contagem vem das avaliações REAIS (reviews),
                  igual à seção de avaliações. Sem review real → selo honesto. */}
              {/* E1345: a nota do imóvel numa fonte só (notaDoImovel) e num desenho só (NotaDoImovelTopo) — os mesmos do comparar. */}
              <NotaDoImovelTopo nota={nota} exemplo={exemplo} />
              {SELO_NF_UI && property.issuesInvoice && <InvoiceBadge />}
              {seloSeguroVisivel(property.acceptsInsurance) && <InsuranceBadge />}
            </div>
            {/* E626: a lista completa dos selos do cartão, com símbolo + texto. E924: a MESMA composição e ordem do cartão do
                anúncio (selosDaFoto): o nível abre a fileira, em pílula própria com a palavra; o nível é o do bloco "Nível"
                desta página (exibicao59). O bloco do nível segue como está. */}
            <div className="mt-3">
              <SelosAnuncio
                selos={selosDaFoto({
                  precoJusto: !!property.precoJusto,
                  pets: !!property.petsAllowed,
                  negocia: !!property.negociacao?.aceita,
                  nivel: exibicao59?.nivel?.nivel ?? null,
                })}
              />
            </div>
            {/* E1454 fatia 1 (mockup do celular): a composição de custos ABERTA logo depois das pílulas, com o tempo de resposta.
                No computador ela mora no cartão de preço da coluna da direita. */}
            <ComposicaoCustos property={property} resposta={resposta} className="mt-4 lg:hidden" />
            {/* E399-C pacote 3: com a chave ligada e o selo, a comparação com 30 noites no Airbnb (nunca o link). */}
            {property.precoJusto && property.comparacaoAirbnb && <ComparacaoAirbnbFicha comparacao={property.comparacaoAirbnb} />}

            <div className="mt-3">
              <PropertyTags property={property} />
            </div>

            <div className="mt-4">
              <DestaquesImovel property={property} />
            </div>
          </header>
          {/* E1454 fatia 4: ao 3.º anúncio aberto sem sessão, o cartão suave no fluxo da página (não é modal, não tapa o preço). */}
          {semLogin && cartaoSuave && (
            <div className="mt-6">
              <CartaoSuave href={urlEntrarVoltandoAqui(property.id)} onFechar={fecharCartaoSuave} />
            </div>
          )}

          {/* Vídeo enviado pelo dono: miniatura com play, só baixa no clique (ordem 8681ae95) */}
          {video.tipo === "arquivo" && (
            <section>
              <VideoArquivoPlayer imovelId={property.id} capa={property.photos[0]} title={property.title} />
              <p className="mt-2 text-xs text-muted">Vídeo gravado pelo proprietário.</p>
            </section>
          )}

          {/* Walk-through em vídeo: o link do YouTube/Vimeo só aparece sem arquivo enviado (65-B: uma fonte só). */}
          {video.tipo === "link" && (
            <section>
              <VideoWalkthrough url={video.url} title={property.title} />
              <p className="mt-2 text-xs text-muted">
                {isExemplo(property) ? "Vídeo ilustrativo." : "Tour em vídeo gravado pelo proprietário."}
              </p>
            </section>
          )}

          {/* Sobre o imóvel (~5 linhas + "Mostrar mais") */}
          {property.description && <SobreImovel descricao={property.description} />}
          </div>

          {/* Mapa aproximado (endereço exato só após o aceite). E1355 (ORDEM-DUET-2167): sobe para logo a seguir à Visão geral. */}
          <div id="localizacao" className="scroll-mt-36 space-y-12">
            <LocationNearby property={property} isca={semLogin ? { href: urlEntrarVoltandoAqui(property.id, "localizacao") } : null} />
            <GoogleProximities property={property} />
          </div>
          <div id="disponibilidade" className="scroll-mt-36">
            {avisoDataBusca && !selecao.entrada && (
              <p role="status" className="mb-3 rounded-xl border border-amber-200 bg-white px-4 py-3 text-sm text-amber-800" data-testid="aviso-data-busca">
                {avisoDataBusca}
              </p>
            )}
            {/* E1454 fatia 1: "Disponível a partir de 11 de dezembro." logo debaixo do título Disponibilidade (a mesma data do cartão de preço). */}
            <CaminhoReserva />
            <AvailabilityCalendar property={property} haReal={haReal} selecao={selecao} onSelecao={setSelecao} onDisponivelDesde={setDisponivelDesde} isca={semLogin ? { href: urlEntrarVoltandoAqui(property.id, "disponibilidade") } : null} aposTitulo={
              fraseDisponivel && (
                <p className="mt-2 text-base text-ink" data-testid="disponivel-a-partir">
                  {fraseDisponivel}
                </p>
              )
            } />
          </div>
          {/* Comodidades (grade par, ícone por item) + regras da casa + o que é bom saber. */}
          <div id="comodidades" className="scroll-mt-36 space-y-12">
            <AmenitiesGrid property={property} />
            <WorkspaceSection property={property} />
            <StayRules property={property} />
            <BomSaber property={property} />
            <NivelImovel dados={exibicao59?.nivel} comodidades={property.amenities} />
            <AvaliacaoFicha dados={exibicao59?.avaliacao} />
            <PadraoMinimoImovel confirmado={!!exibicao59?.confortoConfirmado} />
            <EstruturaInformada property={property} checklist={estrutura} />
            <PrivacidadeAcesso privacidade={property.privacidade} tipoEntrada={property.chegadaEPedido?.tipoEntrada} />
          </div>
          <div id="avaliacoes" className="scroll-mt-36">
            {avaliacoesExemplo.length > 0 ? <AvaliacoesExemplo avaliacoes={avaliacoesExemplo} /> : <Reviews property={property} isca={semLogin ? { href: urlEntrarVoltandoAqui(property.id, "avaliacoes") } : null} />}
          </div>
          <div id="proprietario" className="scroll-mt-36 empty:hidden">
            <OwnerCard
              property={property}
              proprietario={proprietario}
              taxaManutencao={exibicao59?.taxaManutencao ?? null}
              onPergunta={exemplo ? undefined : abrirPergunta}
            />
          </div>
          {!exemplo && (
            <div className="mt-6">
              <DenunciarAnuncio propertyId={property.id} notaDeclarada={property.emiteNotaDono === true} />
            </div>
          )}
        </div>

        {/* Cartão lateral: fixo no computador, empilhado no celular (o primário do celular é o do rodapé fixo). */}
        <aside>
          <PriceCard property={property} actions={actions} meses={meses} dias={diasSelecao} estadiaMinimaAviso={abaixoDoMinimo ? estadiaMinimaDias(property.minPeriodDays) : null} disponivelDesde={disponivelDesde} resposta={resposta} />
        </aside>
      </div>

      {/* Imóveis parecidos (Prompt 40): o mesmo cartão da busca, em grade par. */}
      <ImoveisParecidos imoveis={similar} titulo={tituloOutros} />
    </div>
  );
}

/** Anúncio de exemplo sem números e selos que não existem de verdade. */
function semSinaisInventados(p: Property): Property {
  return {
    ...p,
    rating: 0,
    reviews: [],
    acceptsInsurance: false,
    googlePlaces: [],
    owner: p.owner ? { name: p.owner.name, avatarUrl: p.owner.avatarUrl } : undefined,
  };
}

/** Ícone de cada sinal de confiança do topo. */
function IconeSinal({ tipo }: { tipo: SinalConfianca["tipo"] }) {
  const Icone = { disponibilidade: CalendarDays, resposta: Clock, desde: Handshake, codigo: Hash }[tipo];
  return tipo === "codigo" ? <Icone className="h-4 w-4" aria-hidden /> : <Icone className={CLASSE_ICONE_LISTA} strokeWidth={TRACO_ICONE_LISTA} aria-hidden />;
}
