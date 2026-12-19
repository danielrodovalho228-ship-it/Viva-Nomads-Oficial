"use client";

import { marcarConversaAberta } from "@/lib/data/conversa-aberta-actions";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import { FichaPetCandidatura } from "@/components/pets/ficha-pet-candidatura";
import { SeloLinkedin } from "@/components/confianca/selo-linkedin";
import { SeloVinculo } from "@/components/confianca/selo-vinculo";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { VISTA_DIVIDIDA, conversaNaTela } from "@/lib/mensagens/conversa-na-tela";
import { Send, ArrowLeft, House } from "lucide-react";
import { PageTitle } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import Link from "@/components/ui/link";
import { AvisoAntigolpe } from "@/components/seguranca/aviso-antigolpe";
import { AVISO_ANTIGOLPE_ALERTA, pareceDadoBancario } from "@/lib/seguranca/antigolpe";
import { FileiraRolavel } from "@/components/ui/fileira-rolavel";
import { DenunciarConversa } from "@/components/mensagens/denunciar-conversa";
import { Avatar } from "@/components/ui/avatar";
import { sendMessage } from "@/lib/data/actions";
import { enviarMensagemDoPedido } from "@/lib/parceiros/pedido-actions";
import { fotosDasConversas } from "@/lib/data/avatar-actions";
import type { Conversation } from "@/lib/data/messages";
import { EmergenciaChegada } from "@/components/estadia/emergencia-chegada";
import { GUARD_NOTICE, DOCUMENTO_BLOQUEADO, AVISO_DOCUMENTOS } from "@/lib/messages/contact-guard";
import { avisoAntesDeEnviar, previaAoDigitar, recusaDoEnvio } from "@/lib/messages/aviso-envio";
import { ROTA_ENVIAR_ANEXO, podeAnexar, tipoNaTela, validarAnexoNaTela } from "@/lib/messages/anexo-tela";
import { AnexoNaMensagem, BotaoAnexar, PreviaAnexo, semLocalizacao } from "@/components/mensagens/anexo-conversa";
import { useDemoMode, DemoBadge } from "@/lib/demo/demo-mode";
import { useExemplos } from "@/lib/demo/usar-exemplos";
import { useViewMode } from "@/lib/roles";
import { ACOES_MENSAGENS_VAZIO } from "@/lib/painel/textos-por-modo";
import { useModoDoTexto } from "@/components/painel/texto-do-modo";
import { useAuthStore } from "@/lib/store";
import { salvarModo } from "@/lib/salvar-modo";
import { rotuloDoPapelDoItem, trocaAoAbrir } from "@/lib/menu-unico/modo-do-item";
import { filtrosVisiveis, PRAZOS_ADIAR, adiarAte, contarPorFiltro, filtrarConversas, separarAdiadas, estaAdiada, type Filtro, type PrazoAdiar } from "@/lib/mensagens-filtros";
import { adiarConversa, retomarConversa } from "@/lib/data/conversa-adiar-actions";
import { cn } from "@/lib/utils";
import { CartaoVisita } from "@/components/visitas/cartao-visita";
import { visitaDaConversa } from "@/lib/data/visitas-video-actions";
import { dadosAoAbrirConversa, type LoteDaConversa } from "@/lib/data/abrir-conversa-actions";
import { leSozinho, parteDoLote, valorDoCartao, type Inicial, type Parte } from "@/lib/mensagens/lote-da-conversa";
import { AvaliacaoNaConversaCartao } from "@/components/vistoria/avaliacao-na-conversa";
import { RespostasRapidasConversa } from "@/components/mensagens/respostas-rapidas-conversa";
import { MSG_CONTATO_BLOQUEADO, temContato } from "@/lib/respostas/regras";
import { NOTA_RODAPE_LISTA, NOTA_VAZIO_EQUIPE_VIVA, TITULO_MENSAGENS_VAZIO } from "@/lib/mensagens-vazio";
import { useParceiroAprovado } from "@/lib/use-papel-barra";
import { TEXTO_CONVERSA_NAO_ENCONTRADA, TEXTO_CONVERSA_NOVA, conversaInicial } from "@/lib/mensagens/conversa-pedida";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { horaDaBolha, horaDaLista } from "@/lib/mensagens/hora-da-bolha";
import { miniaturaDoItem } from "@/lib/mensagens/miniatura-do-item";
import { EVENTO_CONTADORES } from "@/lib/painel/contadores";
import { CartaoPropostaConversa, FichaSobreConversa, PedidoFixoCartao, useCartoesDaConversa } from "@/components/mensagens/cartoes-conversa";
import { montarCartaoProposta, montarFicha, montarPedidoFixo } from "@/lib/mensagens/cartoes-conversa";
import { retirarContraproposta } from "@/lib/data/retirar-contraproposta-actions";

/**
 * Modo demonstração (admin): troca a fonte pelo seed e REMONTA o inner via
 * `key` (o estado interno nasce da prop). Em demo, o envio não persiste nada.
 */
export function MessagesClient({ initial, abrir }: { initial: Conversation[]; /** Conversa a abrir (ex.: "Mensagem" da página da estadia). */ abrir?: string }) {
  const { on: demoOn } = useDemoMode();
  // E980: os exemplos chegam sob demanda; o inner remonta quando chegam (o estado dele nasce da prop).
  const exemplos = useExemplos(demoOn);
  return (
    <MessagesInner
      key={demoOn ? (exemplos ? "demo" : "demo-carregando") : "real"}
      initial={demoOn ? (exemplos?.DEMO_CONVERSATIONS ?? []) : initial}
      demo={demoOn}
      abrir={demoOn ? undefined : abrir}
    />
  );
}

function MessagesInner({ initial, demo, abrir }: { initial: Conversation[]; demo: boolean; abrir?: string }) {
  const [conversations, setConversations] = useState<Conversation[]>(initial);
  // A conversa aberta mora também na URL (?conversa=): se a tela remontar (o painel remonta o conteúdo quando o modo
  // é acertado pelo perfil logo depois de carregar), ela volta na mesma conversa — nunca cai na primeira da lista com o
  // cartão de outra (QA 21/10, "cartão residual nas Conversas").
  const pedida = (typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("conversa") : null) ?? abrir;
  const existe = !!pedida && initial.some((c) => c.id === pedida);
  // E200: conversa pedida que não está na lista não abre nenhuma — nunca a primeira da lista (de outra pessoa).
  const [activeId, setActiveId] = useState<string>(conversaInicial(pedida, initial.map((c) => c.id)) ?? "");
  const [naoEncontrada, setNaoEncontrada] = useState(!demo && !!pedida && !existe);
  // E445 (item 3): aviso de termo ofensivo — a pessoa revisa ou envia mesmo assim (vai para a fila de moderação).
  const [ofensaPendente, setOfensaPendente] = useState<{ envio: Parameters<typeof sendMessage>[0]; aviso: string } | null>(null);
  const [draft, setDraft] = useState("");
  // Prompt 55-E2: o texto do campo veio de uma resposta rápida? Então contato direto BLOQUEIA (não mascara).
  const [deRapida, setDeRapida] = useState(false);
  const [rapidaBloqueada, setRapidaBloqueada] = useState(false);
  const [filtro, setFiltro] = useState<Filtro | "adiadas">("todas");
  // E721: o menu "Adiar" da conversa aberta e o erro da ação.
  const [menuAdiar, setMenuAdiar] = useState(false);
  const [erroAdiar, setErroAdiar] = useState<string | null>(null);
  // Fotos das conversas (map conversationId → URL). O SERVIDOR decide: foto do
  // proprietário é pública; foto do morador só vem se a relação foi aceita.
  // Sem direito / demo → null → o Avatar cai para iniciais. Nunca em demo.
  const [avatars, setAvatars] = useState<Record<string, string | null>>({});
  useEffect(() => {
    if (demo) return;
    let alive = true;
    (async () => {
      // §28: uma ação para a lista toda (as ações do servidor andam em fila: uma por conversa eram N idas seguidas).
      // Sem conexão, fica sem foto (a inicial aparece).
      const fotos = await fotosDasConversas(
        conversations
          .filter((c) => c.otherId)
          .map((c) => ({ chave: c.id, targetId: c.otherId as string, propertyId: c.propertyId })),
      ).catch(() => ({}) as Record<string, string | null>);
      if (alive) setAvatars(fotos);
    })().catch(() => {});
    return () => {
      alive = false;
    };
    // Recarrega quando o conjunto de conversas muda (ids).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demo, conversations.map((c) => c.id).join(",")]);
  // Aviso de contato protegido (aparece quando algo foi mascarado no envio).
  const [guardNotice, setGuardNotice] = useState(false);
  // Prompt 32: CPF/RG não vai pelo chat; a mensagem fica no campo e o aviso leva aos Ocupantes da estadia.
  const [docBloqueado, setDocBloqueado] = useState(false);
  // E1059 (resto): o envio que o servidor recusou mostra o aviso dele (antes ficava o eco, como se tivesse ido).
  const [recusaEnvio, setRecusaEnvio] = useState<string | null>(null);
  // E445 item 2 + E585: com contato/link no texto, o aviso e a prévia mascarada aparecem AO DIGITAR (como na proposta),
  // antes de qualquer envio. "Editar" recolhe o aviso para aquele rascunho; mexer no texto (ou tentar enviar) reabre.
  const [avisoFechadoPara, setAvisoFechadoPara] = useState<string | null>(null);
  const previaContato = previaAoDigitar(draft, { deRapida });
  const avisoAberto = previaContato !== null && avisoFechadoPara !== draft;
  const campoRef = useRef<HTMLInputElement>(null);
  // E445 item 5: foto ou PDF escolhido, com a prévia antes de enviar.
  const [anexo, setAnexo] = useState<{ arquivo: File; previaUrl: string | null } | null>(null);
  const [enviandoAnexo, setEnviandoAnexo] = useState(false);
  const [erroAnexo, setErroAnexo] = useState<string | null>(null);
  // No mobile, alterna entre lista e conversa (master-detail). No desktop, ambos.
  const [mobileView, setMobileView] = useState<"list" | "chat">(existe ? "chat" : "list");

  // E721: conversa adiada sai de "Todas" e dos chips de papel e fica em "Adiadas" (até o prazo ou até a outra parte escrever).
  const { ativas, adiadas } = separarAdiadas(conversations);
  const contagem = contarPorFiltro(ativas);
  // E1391 (D12): no modo morador, sem conversa de proprietário, o chip "Como proprietário" não aparece.
  const { mode: modoDaCaixa, isOwner: contaDona } = useViewMode();
  // Mensagens, fatia 1 (resposta 5): o chip "Como avaliador" só para a conta com esse papel (o parceiro aprovado).
  const contaAvaliadora = useParceiroAprovado();
  // A foto que não carregou cai no bloco de cor com a casa (nunca a imagem partida).
  const [fotoPartida, setFotoPartida] = useState<Record<string, true>>({});
  // Frente (c), PR 2 / §60 B: o texto das Mensagens vazias segue o papel ativo (Morador, Proprietário ou Avaliador).
  const modoDoTextoVazio = useModoDoTexto();
  const visiveis = filtro === "adiadas" ? adiadas : filtrarConversas(ativas, filtro);
  // A conversa aberta acompanha o chip: se ela saiu do filtro, abre a primeira que sobrou. E168: filtro sem conversa =
  // painel da direita vazio (nunca a conversa de outro filtro).
  const active = naoEncontrada ? undefined : (visiveis.find((c) => c.id === activeId) ?? visiveis[0]);

  // E481 no celular (DUET-0605): só a conversa que está NA TELA conta como lida. No celular a lista não mostra conteúdo;
  // carregar a lista não marca leitura, abrir a conversa sim. No computador (vista dividida) a conversa aberta aparece.
  const vistaDividida = useSyncExternalStore(
    (avisar) => {
      const mq = window.matchMedia(VISTA_DIVIDIDA);
      mq.addEventListener("change", avisar);
      return () => mq.removeEventListener("change", avisar);
    },
    () => window.matchMedia(VISTA_DIVIDIDA).matches,
    () => false,
  );
  // Prompt 44: com a conversa aberta (e a aba visível), a próxima mensagem dela não vira push no celular. Renova a cada
  // 5 min enquanto ela fica na tela (a regra do push olha os últimos 10 min).
  const conversaAbertaId = conversaNaTela({ ativaId: active?.id, vistaDividida, vistaCelular: mobileView });
  useEffect(() => {
    if (demo || !conversaAbertaId) return;
    const marcar = () => {
      if (document.visibilityState !== "visible") return;
      // E481: lida a conversa, a contagem dela zera na lista e o sino relê na hora (não no ciclo de 1 minuto).
      setConversations((cs) => cs.map((c) => (c.id === conversaAbertaId && c.naoLidas ? { ...c, naoLidas: 0 } : c)));
      marcarConversaAberta(conversaAbertaId)
        .then(() => {
          window.dispatchEvent(new Event(EVENTO_CONTADORES));
        })
        .catch(() => {});
    };
    marcar();
    const t = setInterval(marcar, 5 * 60_000);
    document.addEventListener("visibilitychange", marcar);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", marcar);
    };
  }, [demo, conversaAbertaId]);

  // E721: adiar/retomar a conversa aberta. O estado muda na hora na tela; se o servidor recusar, volta e mostra o erro.
  async function adiar(id: string, prazo: PrazoAdiar) {
    setErroAdiar(null);
    setMenuAdiar(false);
    const antes = conversations;
    const ate = adiarAte(prazo);
    const agora = new Date().toISOString();
    setConversations((cs) => cs.map((c) => (c.id === id ? { ...c, adiadaEm: agora, adiadaAte: ate } : c)));
    if (demo) return;
    const r = await adiarConversa(id, prazo).catch(() => ({ ok: false as const, erro: "Sem conexão. Tente de novo." }));
    if (!r.ok) {
      setConversations(antes);
      setErroAdiar(r.erro);
    }
  }
  async function retomar(id: string) {
    setErroAdiar(null);
    const antes = conversations;
    setConversations((cs) => cs.map((c) => (c.id === id ? { ...c, adiadaEm: null, adiadaAte: null } : c)));
    if (demo) return;
    const r = await retomarConversa(id).catch(() => ({ ok: false as const, erro: "Sem conexão. Tente de novo." }));
    if (!r.ok) {
      setConversations(antes);
      setErroAdiar(r.erro);
    }
  }

  function openConversation(id: string) {
    setMenuAdiar(false);
    setErroAdiar(null);
    setNaoEncontrada(false);
    setAvisoFechadoPara(null);
    setRecusaEnvio(null);
    limparAnexo();
    setErroAnexo(null);
    setActiveId(id);
    setMobileView("chat");
    if (!demo) {
      const url = new URL(window.location.href);
      url.searchParams.set("conversa", id);
      window.history.replaceState(window.history.state, "", url);
      // E1487, emenda variante A (ponto 6): a conversa abre no modo do papel da pessoa nela (morador ou proprietário) — a
      // barra, a faixa e o menu trocam junto, sem recarregar; o modo fica gravado no perfil. Suporte e parceiros: nada muda.
      const alvo = trocaAoAbrir({ papel: conversations.find((c) => c.id === id)?.papel, modoAtual: modoDaCaixa, isOwner: contaDona });
      if (alvo) {
        useAuthStore.getState().setActiveMode(alvo);
        useAuthStore.setState({ papelConhecido: true });
        void salvarModo(alvo).catch(() => false);
      }
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || !active) return;
    setRapidaBloqueada(false);
    if (deRapida && temContato(draft)) return setRapidaBloqueada(true);
    // Mesma máscara do servidor: o eco otimista mostra exatamente o que será
    // gravado (telefones/e-mails sempre protegidos — a conversa fica na plataforma).
    const aviso = avisoAntesDeEnviar(draft);
    setDocBloqueado(aviso.tipo === "documento");
    if (aviso.tipo === "documento") return;
    // E445 item 2: primeiro o aviso com a prévia; só o botão "Enviar mesmo assim" envia (Enter de novo não confirma).
    // E585: Enter ou o botão redondo nunca enviam contato — reabrem o aviso; só "Enviar mesmo assim" envia (mascarado).
    if (aviso.tipo === "confirmar") return setAvisoFechadoPara(null);
    await enviar(aviso.texto, false);
  }

  function limparAnexo() {
    setAnexo((a) => {
      if (a?.previaUrl) URL.revokeObjectURL(a.previaUrl);
      return null;
    });
  }

  async function escolherAnexo(f: File) {
    setErroAnexo(null);
    limparAnexo();
    const erro = validarAnexoNaTela(f);
    if (erro) return setErroAnexo(erro);
    try {
      const arquivo = await semLocalizacao(f);
      setAnexo({ arquivo, previaUrl: arquivo.type === "application/pdf" ? null : URL.createObjectURL(arquivo) });
    } catch {
      setErroAnexo("Não foi possível ler esta foto. Tente outra.");
    }
  }

  async function enviarAnexo() {
    if (!anexo || !active?.otherId) return;
    setEnviandoAnexo(true);
    setErroAnexo(null);
    const dados = new FormData();
    dados.set("receiverId", active.otherId);
    if (active.propertyId) dados.set("propertyId", active.propertyId);
    dados.set("file", anexo.arquivo);
    // Rede travada não deixa a prévia em "Enviando…" para sempre: 60 s e o aviso de tentar de novo.
    const r = await fetch(ROTA_ENVIAR_ANEXO, { method: "POST", body: dados, credentials: "same-origin", signal: AbortSignal.timeout(60_000) }).catch(() => null);
    const j = (await r?.json().catch(() => null)) as { ok?: boolean; error?: string; anexoId?: string; messageId?: string; mime?: string } | null;
    setEnviandoAnexo(false);
    const tipo = j?.mime ? tipoNaTela(j.mime) : null;
    if (!r?.ok || !j?.ok || !j.anexoId || !j.messageId || !tipo) return setErroAnexo(j?.error ?? "Não foi possível enviar o anexo agora. Tente de novo.");
    const texto = tipo === "pdf" ? "Anexo: PDF enviado" : "Anexo: foto enviada";
    const conversa = active.id;
    setConversations((prev) =>
      prev.map((c) => (c.id === conversa ? { ...c, preview: texto, messages: [...c.messages, { id: j.messageId!, from: "me", text: texto, anexo: { id: j.anexoId!, tipo }, enviadaEm: new Date().toISOString() }] } : c))
    );
    limparAnexo();
  }

  async function enviar(text: string, masked: boolean) {
    if (!active) return;
    setAvisoFechadoPara(null);
    setRecusaEnvio(null);
    setGuardNotice(masked);
    setDraft("");
    const tirarEco = (t: string) =>
      setConversations((prev) => prev.map((c) => (c.id === active.id ? { ...c, messages: c.messages.filter((m) => !String(m.id).startsWith("tmp-") || m.text !== t) } : c)));
    const usouRapida = deRapida;
    setDeRapida(false);
    // Atualização otimista
    setConversations((prev) =>
      prev.map((c) =>
        c.id === active.id
          ? { ...c, preview: text, messages: [...c.messages, { id: `tmp-${Date.now()}`, from: "me", text, enviadaEm: new Date().toISOString() }] }
          : c
      )
    );
    // Persiste (Supabase quando configurado). Em modo demonstração NUNCA
    // grava: a conversa é fictícia e o envio fica só na tela.
    if (!demo) {
      // Conversa de pedido de serviço (Prompt 31b): o servidor confere a parte do pedido e grava na conversa dele.
      if (active.pedidoParceiroId) {
        const r = await semQuedaDeRede(enviarMensagemDoPedido(active.pedidoParceiroId, text));
        const recusa = recusaDoEnvio(r);
        if (recusa) {
          tirarEco(text);
          setDraft(text);
          setRecusaEnvio(recusa);
        }
      } else {
        const envio = { conversationId: active.id, receiverId: active.otherId, propertyId: active.propertyId, body: text, respostaRapida: usouRapida };
        const r = await semQuedaDeRede(sendMessage(envio));
        // E445 (item 3): termo ofensivo — o servidor avisa ANTES de gravar; só envia com a confirmação da pessoa.
        if (r && typeof r === "object" && "ofensa" in r && r.ofensa) {
          // Não gravou: tira o eco otimista, devolve o texto ao campo e mostra o aviso com "Enviar mesmo assim".
          tirarEco(text);
          setDraft(text);
          setOfensaPendente({ envio, aviso: r.error ?? "" });
        } else {
          // E1059 (resto): a recusa do servidor (CPF/RG, falha ao gravar) não fica muda — mesmo tratamento, com o aviso dele.
          const recusa = recusaDoEnvio(r);
          if (recusa) {
            tirarEco(text);
            setDraft(text);
            setRecusaEnvio(recusa);
          }
        }
      }
    }
  }

  // E445: a última mensagem minha que o destinatário já leu (o "Visto" aparece só nela).
  const ultimaMinhaVista = active ? [...active.messages].reverse().find((m) => m.from === "me" && m.visto)?.id : undefined;

  // Mensagens, fatia 1 (mockups aprovados, 12/12): os cartões da conversa entre o dono e a moradora — o pedido fixo no
  // topo, a proposta (com a contraproposta dentro) na última mensagem dessa proposta e a ficha "Sobre esta conversa".
  // §28/§29: abrir a conversa custa UMA ação do servidor (o lote: visita, visita de avaliação, ficha do pet e cartões,
  // lidos em paralelo). As ações andam em fila no cliente: eram quatro idas e voltas seguidas. Ver lote-da-conversa.ts.
  const chaveLote = !demo && active?.propertyId && active?.otherId ? `${active.propertyId}:${active.otherId}` : null;
  const comAvaliacaoLote = !!active?.contratoId;
  const comCartoesLote = !demo && !!active && (active.papel === "proprietario" || active.papel === "inquilino");
  const [lote, setLote] = useState<Parte<LoteDaConversa> | null>(null);
  useEffect(() => {
    if (!chaveLote || !active?.propertyId || !active?.otherId) return;
    let vivo = true;
    dadosAoAbrirConversa({ propertyId: active.propertyId, outroId: active.otherId, comAvaliacao: comAvaliacaoLote, comCartoes: comCartoesLote })
      .catch((): LoteDaConversa => ({ visita: null, avaliacao: null, pets: null, cartoes: null }))
      .then((valor) => {
        if (vivo) setLote({ chave: chaveLote, valor });
      });
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chaveLote, comAvaliacaoLote, comCartoesLote]);
  const loteDaConversa = lote && lote.chave === chaveLote ? lote.valor : null;
  const [cartoes, recarregarCartoes] = useCartoesDaConversa(active?.propertyId, active?.otherId, comCartoesLote, parteDoLote(lote, chaveLote, "cartoes"));
  const pedidoFixo = cartoes?.pedido ? montarPedidoFixo(cartoes.pedido, cartoes.lado) : null;
  const cartaoProposta = cartoes?.proposta && active ? montarCartaoProposta(cartoes.proposta, cartoes.lado, active.name) : null;
  const ultimaDaProposta = cartaoProposta && active ? [...active.messages].reverse().find((m) => m.propostaId === cartaoProposta.id)?.id : undefined;
  // A ficha aberta é a desta conversa (trocar de conversa volta ao fio).
  const [fichaDe, setFichaDe] = useState<string | null>(null);
  // Tela 12: retirar a contraproposta. O servidor volta a proposta à rodada anterior e tira o cartão dela da conversa;
  // aqui os cartões são relidos e o cartão sai do fio, aos dois lados na próxima leitura. Nenhum aviso novo.
  async function retirarContra(id: string): Promise<string | null> {
    const r = await semQuedaDeRede(retirarContraproposta(id));
    if (!r.ok) return r.error;
    recarregarCartoes();
    setConversations((prev) => prev.map((c) => ({ ...c, messages: c.messages.filter((m) => !r.mensagensApagadas.includes(String(m.id))) })));
    return null;
  }
  const ficha = cartoes && active && fichaDe === active.id ? montarFicha(cartoes, { nomeOutro: active.name, contratoFechado: !!active.contratoFechado }) : null;

  if (conversations.length === 0) {
    // Frente (c), PR 2: o próximo passo é o do modo aberto (o morador busca; o dono vê os pedidos de moradia).
    const acoesVazio = ACOES_MENSAGENS_VAZIO[modoDoTextoVazio];
    return (
      <>
        <PageTitle title="Mensagens" />
        {/* Prompt 48: diz como a conversa funciona e o próximo passo. E1374 fornada 6 (10/12): com o desenho da família da
            Viva em cima e tudo ao centro, como o EmptyState com `ilustracao`. */}
        <div className="flex flex-col items-center rounded-xl border border-line bg-white p-6 text-center sm:p-8" data-testid="mensagens-vazio">
          <IlustracaoViva nome="conversa" className="h-24 w-32" />
          <h2 className="mt-4 font-title text-lg font-semibold text-ink">{TITULO_MENSAGENS_VAZIO}</h2>
          <p className="mt-2 max-w-md text-sm text-muted" data-testid="mensagens-vazio-texto">
            {acoesVazio.corpo}
          </p>
          {/* §60 B: no Avaliador não há botão nem "Como funciona" (sem destino no mapa): nada de botão sem destino. */}
          {(acoesVazio.botao || acoesVazio.comoFunciona) && (
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              {acoesVazio.botao && (
                <ButtonLink href={acoesVazio.botao.href} variant="primary" size="sm" data-testid="mensagens-vazio-botao">
                  {acoesVazio.botao.rotulo}
                </ButtonLink>
              )}
              {acoesVazio.comoFunciona && (
                <Link href={acoesVazio.comoFunciona} className="inline-flex min-h-11 items-center text-sm font-semibold text-ink underline underline-offset-4 hover:text-forest">
                  Como funciona a conversa
                </Link>
              )}
            </div>
          )}
          {/* Tela 2: a conversa com a equipe da Viva também vem para esta lista. */}
          <p className="mt-4 max-w-md text-xs text-muted" data-testid="mensagens-vazio-nota">
            {NOTA_VAZIO_EQUIPE_VIVA}
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <PageTitle title="Mensagens" action={demo ? <DemoBadge /> : undefined} />
      <AvisoAntigolpe className="mb-3" />
      {naoEncontrada && (
        <p role="status" className="mb-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="mensagens-conversa-nao-encontrada">
          {TEXTO_CONVERSA_NAO_ENCONTRADA}
        </p>
      )}
      {/* E243/E244: no celular a grade tem UMA coluna do tamanho da tela (minmax(0,1fr)); sem ela, a coluna implícita
          crescia até o texto mais longo (nome do imóvel em uma linha) — o cartão ia a ~534 px e a conversa saía da tela. */}
      <div className="grid h-[75vh] grid-cols-[minmax(0,1fr)] overflow-hidden rounded-xl border border-sage-200 bg-white md:h-[70vh] md:grid-cols-[360px_minmax(0,1fr)]">
        {/* Lista — no mobile some quando uma conversa está aberta */}
        <aside
          className={cn(
            "flex min-w-0 flex-col border-r border-sage-200 md:flex",
            mobileView === "chat" && "hidden"
          )}
        >
          {/* Fatia 1 (desktop do mockup de 17/12): os chips ficam dentro da coluna da lista. E248: os filtros que não cabem no celular ("Como mor…") ganham o "›" na borda — dá para ver que há mais. */}
          <FileiraRolavel role="group" aria-label="Filtrar conversas" classeExterna="shrink-0 border-b border-sage-200 px-3 pt-3" className="flex gap-2 pb-3">
            {filtrosVisiveis(modoDaCaixa, contagem, filtro, { avaliador: contaAvaliadora }).map((f) => (
              <button
                key={f.id}
                type="button"
                data-testid={`mensagens-filtro-${f.id}`}
                aria-pressed={filtro === f.id}
                onClick={() => {
                  setFiltro(f.id);
                  setMobileView("list");
                }}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
                  filtro === f.id ? "border-forest bg-forest text-white" : "border-sage-200 bg-white text-ink hover:bg-surface-2"
                )}
              >
                {f.rotulo}
                <span className={cn("text-xs", filtro === f.id ? "text-white/80" : "text-muted")}>{contagem[f.id]}</span>
              </button>
            ))}
            {/* E721: as conversas adiadas ficam aqui (o chip aparece quando há alguma). */}
            {(adiadas.length > 0 || filtro === "adiadas") && (
              <button
                type="button"
                data-testid="mensagens-filtro-adiadas"
                aria-pressed={filtro === "adiadas"}
                onClick={() => {
                  setFiltro("adiadas");
                  setMobileView("list");
                }}
                className={cn(
                  "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors",
                  filtro === "adiadas" ? "border-forest bg-forest text-white" : "border-sage-200 bg-white text-ink hover:bg-surface-2"
                )}
              >
                Adiadas
                <span className={cn("text-xs", filtro === "adiadas" ? "text-white/80" : "text-muted")}>{adiadas.length}</span>
              </button>
            )}
          </FileiraRolavel>
          <div className="min-h-0 flex-1 overflow-y-auto">
          {visiveis.length === 0 && (
            <p data-testid="mensagens-filtro-vazio" className="p-6 text-center text-sm text-muted">
              {filtro === "adiadas" ? "Nenhuma conversa adiada." : "Nenhuma conversa neste filtro."}
            </p>
          )}
          {visiveis.map((c) => {
            const miniatura = miniaturaDoItem(c, !!fotoPartida[c.id]);
            return (
            <button
              key={c.id}
              data-testid="mensagens-conversa"
              data-conversa={c.id}
              data-nao-lidas={c.naoLidas ?? 0}
              onClick={() => openConversation(c.id)}
              className={cn(
                "flex w-full items-center gap-3 border-b border-sage-200 px-4 py-3 text-left transition-colors",
                active?.id === c.id ? "bg-blue-50 md:bg-blue-50" : "hover:bg-surface-2"
              )}
            >
              {miniatura === "foto" ? (
                // Foto do imóvel (capa); a pessoa fica no nome ao lado.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={c.foto!}
                  alt=""
                  loading="lazy"
                  onError={() => setFotoPartida((f) => ({ ...f, [c.id]: true }))}
                  className="h-12 w-12 shrink-0 rounded-lg object-cover"
                />
              ) : miniatura === "casa" ? (
                // Telas 1 e 8: sem foto, o bloco de cor com a casa.
                <span data-testid="mensagens-sem-foto" aria-hidden="true" className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg bg-sage-100 text-forest">
                  <House className="h-5 w-5" />
                </span>
              ) : (
                <Avatar name={c.name} size={48} photoUrl={avatars[c.id] ?? undefined} />
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="flex min-w-0 items-center gap-2">
                  {/* E481: não lida em destaque (nome em negrito e a contagem); o acabamento visual fica com a Pista A. */}
                  <span className={cn("truncate text-ink", c.naoLidas ? "font-semibold" : "font-medium")}>{c.name}</span>
                </span>
                {(c.property || c.periodo) && (
                  <span className="truncate text-xs text-muted">{[c.property, c.periodo].filter(Boolean).join(" · ")}</span>
                )}
                <span className="line-clamp-1 text-sm text-muted">{c.preview}</span>
                {/* E1487 variante A (ponto 6): todas as conversas, cada uma com o papel da pessoa nela. */}
                {rotuloDoPapelDoItem(c.papel) && (
                  <span className="text-xs font-semibold text-forest" data-testid="mensagens-papel-do-item" data-papel={c.papel}>
                    {rotuloDoPapelDoItem(c.papel)}
                  </span>
                )}
              </span>
              {/* Telas 1 e 8 e desktop: a hora da última mensagem e, ao lado dela, na mesma linha, o contador das não lidas. */}
              <span className="flex shrink-0 flex-row items-center gap-2 self-start" data-testid="mensagens-hora-e-contador">
                <span className="text-xs text-muted" data-testid="mensagens-hora">
                  {horaDaLista(c.messages.at(-1)?.enviadaEm)}
                </span>
                {!!c.naoLidas && (
                  <span className="rounded-full bg-forest px-2 text-xs font-semibold text-white" data-testid="mensagens-nao-lidas" aria-label={`${c.naoLidas} não lidas`}>
                    {c.naoLidas}
                  </span>
                )}
              </span>
            </button>
            );
          })}
          {visiveis.length > 0 && (
            <p className="px-4 py-4 text-center text-xs text-muted" data-testid="mensagens-nota-rodape">
              {NOTA_RODAPE_LISTA}
            </p>
          )}
          </div>
        </aside>

        {/* Chat — no mobile some quando se está vendo a lista */}
        {!active ? (
          <section className="hidden flex-col items-center justify-center gap-2 p-8 text-center md:flex" data-testid="mensagens-detalhe-vazio">
            <p className="font-semibold text-ink">Nenhuma conversa aberta</p>
            <p className="max-w-sm text-sm text-muted">
              {naoEncontrada ? "Escolha uma conversa da lista." : "Não há conversa neste filtro. Escolha outro filtro para ver as suas conversas."}
            </p>
          </section>
        ) : (
        <section
          className={cn(
            "flex min-w-0 flex-col md:flex",
            mobileView === "list" && "hidden"
          )}
        >
          <header className="flex items-center gap-2 border-b border-sage-200 px-4 py-3 md:px-4">
            <button
              type="button"
              onClick={() => setMobileView("list")}
              aria-label="Voltar para a lista"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-full hover:bg-surface-2 md:hidden"
            >
              <ArrowLeft className="h-5 w-5 text-ink" />
            </button>
            <span className="shrink-0" data-testid="conversa-avatar">
              <Avatar name={active.name} size={36} photoUrl={avatars[active.id] ?? undefined} />
            </span>
            <div className="min-w-0">
              <p className="truncate font-medium text-ink" data-testid="conversa-nome">{active.name}</p>
              {active.linkedinConectado && <SeloLinkedin />}
              {active.vinculoDominio && <SeloVinculo dominio={active.vinculoDominio} />}
              {active.property && (
                <p className="truncate text-xs text-muted">Sobre: {active.property}</p>
              )}
              {active.pedidoParceiroId && (
                <Link href={`/dashboard/servicos/pedidos/${active.pedidoParceiroId}`} className="text-xs font-semibold text-forest underline" data-testid="conversa-abrir-pedido">
                  Abrir o pedido
                </Link>
              )}
              {active.contratoId && (
                <Link href={`/dashboard/estadia/${active.contratoId}`} className="inline-flex min-h-11 items-center text-xs font-semibold text-forest underline" data-testid="conversa-abrir-estadia">
                  Abrir a página da estadia
                </Link>
              )}
            </div>
            {/* E721: "Adiar" sempre à vista no cabeçalho da conversa; adiada, vira "Retomar" com o prazo. */}
            <div className="relative ml-auto shrink-0">
              {estaAdiada(active) ? (
                <button
                  type="button"
                  data-testid="conversa-retomar"
                  onClick={() => void retomar(active.id)}
                  className="inline-flex min-h-11 items-center rounded-lg border border-sage-200 bg-white px-3 text-sm font-semibold text-ink hover:bg-surface-2"
                >
                  Retomar
                </button>
              ) : (
                <button
                  type="button"
                  data-testid="conversa-adiar"
                  aria-expanded={menuAdiar}
                  onClick={() => setMenuAdiar((v) => !v)}
                  className="inline-flex min-h-11 items-center rounded-lg border border-sage-200 bg-white px-3 text-sm font-semibold text-ink hover:bg-surface-2"
                >
                  Adiar
                </button>
              )}
              {menuAdiar && !estaAdiada(active) && (
                <div role="menu" data-testid="conversa-adiar-menu" className="absolute right-0 z-10 mt-1 w-44 rounded-lg border border-sage-200 bg-white p-1">
                  {PRAZOS_ADIAR.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      role="menuitem"
                      data-testid={`conversa-adiar-${p.id}`}
                      onClick={() => void adiar(active.id, p.id)}
                      className="flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm text-ink hover:bg-surface-2"
                    >
                      Adiar por {p.rotulo}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </header>
          {estaAdiada(active) && (
            <p role="status" data-testid="conversa-adiada-aviso" className="border-b border-line bg-surface-2 px-4 py-2 text-xs text-muted">
              Adiada até {new Date(active.adiadaAte as string).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}. Se a outra parte escrever, ela volta para a lista. Só você vê isso.
            </p>
          )}
          {erroAdiar && (
            <p role="alert" data-testid="conversa-adiar-erro" className="border-b border-line bg-amber-50 px-4 py-2 text-xs text-amber-900">
              {erroAdiar}
            </p>
          )}
          {/* Prompt 43, item 5: o contexto da conversa no topo — estadia, pedido ou imóvel, com foto e datas. */}
          {(active.property || active.pedidoParceiroId) && (
            <div className="flex items-center gap-3 border-b border-line bg-white px-4 py-3 md:px-4" data-testid="conversa-contexto">
              {active.foto && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={active.foto} alt="" loading="lazy" className="h-16 w-20 shrink-0 rounded-lg object-cover" data-testid="conversa-contexto-foto" />
              )}
              <div className="min-w-0">
                <p className="text-xs text-muted" data-testid="conversa-contexto-tipo">
                  {active.contratoId ? "Estadia" : active.pedidoParceiroId ? "Pedido de serviço" : "Imóvel"}
                </p>
                {/* Conformidade fina (01/11, mockup morador-mensagens): o imóvel da conversa em destaque (foto maior, título um passo acima). */}
                {active.property && <p className="truncate font-title text-base font-semibold text-ink">{active.property}</p>}
                {active.periodo && (
                  <p className="text-xs text-muted" data-testid="conversa-contexto-datas">
                    {active.periodo}
                  </p>
                )}
              </div>
              {/* Fatia 1, tela 13: a ficha "Sobre esta conversa" (a mesma para os dois lados). Fica aqui, e não no
                  cabeçalho, para o nome da outra pessoa não ser esmagado a 390. */}
              {cartoes && (
                <button
                  type="button"
                  data-testid="conversa-sobre"
                  aria-pressed={!!ficha}
                  onClick={() => setFichaDe(ficha ? null : active.id)}
                  className="ml-auto inline-flex min-h-11 shrink-0 items-center text-sm font-semibold text-forest underline"
                >
                  Sobre esta conversa
                </button>
              )}
            </div>
          )}
          {/* Fatia 1, tela 5: o pedido fixo no topo da conversa. */}
          {pedidoFixo && !ficha && <PedidoFixoCartao pedido={pedidoFixo} />}
          {/* E664: no dia da entrada, o morador aciona um aviso urgente ao proprietário (a Viva intermedia; sem contato). */}
          {!demo && active.emergenciaChegadaContratoId && <EmergenciaChegada key={`emerg-${active.id}`} contratoId={active.emergenciaChegadaContratoId} />}
          {!demo && active.propertyId && active.otherId && (
            <VisitaNaConversa propertyId={active.propertyId} outroId={active.otherId} inicial={parteDoLote(lote, chaveLote, "visita")} />
          )}
          {/* Prompt 62-A: a visita de avaliação do imóvel ocupado, para o morador concordar ou pedir outro horário. */}
          {!demo && active.contratoId && active.propertyId && (
            <AvaliacaoNaConversaCartao propertyId={active.propertyId} inicial={parteDoLote(lote, chaveLote, "avaliacao", active.propertyId)} onPreferirOutro={() => setDraft("Prefiro outro horário para a visita de avaliação do imóvel. Posso em: ")} />
          )}
          {/* Ficha do pet da candidatura: só aparece para o DONO daquela candidatura (o servidor confere). */}
          {/* §28: monta quando o lote desta conversa chegou (a ficha lê o resumo uma vez, ao montar; o lote já o trouxe). */}
          {!demo && active.propertyId && active.otherId && loteDaConversa && (
            <FichaPetCandidatura
              key={`pet-${active.id}`}
              alvo={loteDaConversa.pets ? { leadId: loteDaConversa.pets.leadId } : { propertyId: active.propertyId, tenantId: active.otherId }}
              resumo={loteDaConversa.pets?.resumo ?? null}
              className="border-b border-line bg-white px-4 py-3"
            />
          )}
          {ficha ? (
            <FichaSobreConversa ficha={ficha} onVoltar={() => setFichaDe(null)} />
          ) : (
          <div className="flex-1 space-y-3 overflow-y-auto bg-surface-2 p-4">
            {active.messages.length === 0 && (
              <p className="py-6 text-center text-sm text-muted" data-testid="conversa-nova-vazia">
                {TEXTO_CONVERSA_NOVA}
              </p>
            )}
            {active.messages.map((m) => (
              <div key={m.id} className={cn("flex flex-col gap-1", m.from === "me" ? "items-end" : "items-start")}>
                <span
                  className={cn(
                    "max-w-[75%] rounded-xl px-4 py-2 text-sm",
                    m.from === "me"
                      ? "rounded-br-lg bg-forest text-white"
                      : "rounded-bl-lg bg-white text-ink"
                  )}
                >
                  {m.anexo ? <AnexoNaMensagem anexo={m.anexo} minha={m.from === "me"} /> : m.text}
                  {m.propostaId && !(cartaoProposta && m.id === ultimaDaProposta) && (
                    <Link
                      href={`/dashboard/propostas/${m.propostaId}`}
                      className={cn("mt-2 block rounded-lg px-3 py-2 text-center text-xs font-semibold", m.from === "me" ? "bg-white/15 text-white" : "bg-sage-100 text-forest")}
                      data-testid="cartao-proposta"
                    >
                      Ver proposta
                    </Link>
                  )}
                </span>
                {/* Fatia 1, telas 6 e 12: o cartão da proposta (com a contraproposta dentro), na última mensagem dela. */}
                {cartaoProposta && m.id === ultimaDaProposta && <CartaoPropostaConversa cartao={cartaoProposta} onRetirar={retirarContra} />}
                {/* E484: a hora de envio de cada mensagem (fuso de Brasília). */}
                {horaDaBolha(m.enviadaEm) && (
                  <span className="text-[11px] text-muted" data-testid="mensagem-hora" suppressHydrationWarning>
                    {horaDaBolha(m.enviadaEm)}
                  </span>
                )}
                {m.from !== "me" && !active.contratoFechado && pareceDadoBancario(m.text) && (
                  <span data-testid="alerta-antigolpe-mensagem" role="alert" className="max-w-[75%] rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    {AVISO_ANTIGOLPE_ALERTA}{" "}
                    <Link href="/seguranca" className="font-semibold underline">Ver dicas</Link>
                  </span>
                )}
                {/* E445 (item 4): "Visto" só na última mensagem minha já lida pelo destinatário. */}
                {m.from === "me" && m.visto && m.id === ultimaMinhaVista && (
                  <span className="text-[11px] text-muted" data-testid="mensagem-vista">
                    Visto
                  </span>
                )}
              </div>
            ))}
          </div>
          )}
          {ofensaPendente && (
            <div role="alert" data-testid="aviso-ofensa" className="flex flex-wrap items-center gap-2 border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
              <span className="flex-1">{ofensaPendente.aviso}</span>
              <button type="button" className="min-h-11 font-semibold underline" onClick={() => setOfensaPendente(null)}>
                Revisar a mensagem
              </button>
              <button
                type="button"
                className="min-h-11 font-semibold underline"
                onClick={async () => {
                  const envio = ofensaPendente.envio;
                  setOfensaPendente(null);
                  setDraft("");
                  const r = await semQuedaDeRede(sendMessage({ ...envio, enviarMesmoAssim: true }));
                  if (r.ok) setConversations((prev) => prev.map((c) => (c.id === envio.conversationId ? { ...c, preview: envio.body, messages: [...c.messages, { id: `tmp-${Date.now()}`, from: "me", text: envio.body, enviadaEm: new Date().toISOString() }] } : c)));
                }}
              >
                Enviar mesmo assim
              </button>
            </div>
          )}
          {guardNotice && (
            <p className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800">
              {GUARD_NOTICE}
            </p>
          )}
          {docBloqueado && (
            <p role="alert" className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800" data-testid="mensagens-documento-bloqueado">
              {DOCUMENTO_BLOQUEADO}
              {active.contratoId ? (
                <>
                  {": "}
                  <Link href={`/dashboard/estadia/${active.contratoId}/ocupantes`} className="font-semibold underline">
                    abrir Ocupantes
                  </Link>
                </>
              ) : (
                "."
              )}
            </p>
          )}
          {recusaEnvio && (
            <p role="alert" className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800" data-testid="mensagens-envio-recusado">
              {recusaEnvio}
            </p>
          )}
          {/* Conversa com imóvel = entre pessoas; "Suporte" é a equipe, não há o que denunciar. */}
          {/* E245: chave PRÓPRIA (antes key={active.id}, a mesma das Respostas rápidas logo abaixo — irmãos com a mesma
              chave fazem o React duplicar nós a cada nova renderização: "Denunciar" aparecia 2, 3, 4 vezes). */}
          {active.papel !== "suporte" && <DenunciarConversa key={`denuncia-${active.id}`} conversationId={active.id} demo={demo} />}
          {/* Prompt 58: aviso fixo — documento não circula pelo chat. */}
          <p className="border-t border-sage-200 px-4 pt-2 text-xs text-muted" data-testid="mensagens-aviso-documentos">
            {AVISO_DOCUMENTOS}
          </p>
          {rapidaBloqueada && (
            <p role="alert" className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-800" data-testid="resposta-rapida-bloqueada">
              {MSG_CONTATO_BLOQUEADO}
            </p>
          )}
          {!demo && active.papel === "proprietario" && active.propertyId && (
            <RespostasRapidasConversa
              key={`rapidas-${active.id}`}
              propertyId={active.propertyId}
              onEscolher={(r) => {
                setDraft(r.texto);
                setDeRapida(true);
                setRapidaBloqueada(false);
              }}
            />
          )}
          {avisoAberto && (
            <div role="alert" className="border-t border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900" data-testid="aviso-antes-de-enviar">
              <p>{GUARD_NOTICE}</p>
              <p className="mt-2 font-semibold">Vai assim:</p>
              <p className="mt-1 rounded-lg border border-amber-200 bg-white px-3 py-2 text-sm text-ink [overflow-wrap:anywhere]" data-testid="aviso-previa">
                {previaContato}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAvisoFechadoPara(draft);
                    campoRef.current?.focus();
                  }}
                  className="min-h-11 rounded-full border border-sage-200 bg-white px-4 text-sm font-semibold text-ink hover:border-forest"
                >
                  Editar
                </button>
                <button
                  type="button"
                  onClick={() => previaContato && void enviar(previaContato, true)}
                  className="min-h-11 rounded-full border border-forest bg-white px-4 text-sm font-semibold text-forest hover:bg-sage-100"
                >
                  Enviar mesmo assim
                </button>
              </div>
            </div>
          )}
          {erroAnexo && (
            <p role="alert" className="border-t border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900" data-testid="anexo-erro">
              {erroAnexo}
            </p>
          )}
          {anexo && <PreviaAnexo arquivo={anexo.arquivo} previaUrl={anexo.previaUrl} enviando={enviandoAnexo} onEnviar={() => void enviarAnexo()} onCancelar={limparAnexo} />}
          <form onSubmit={submit} className={cn("flex items-center gap-2 border-t border-sage-200 p-3", ficha && "hidden")}>
            {podeAnexar(active, demo) && <BotaoAnexar onEscolher={(f) => void escolherAnexo(f)} desligado={enviandoAnexo} />}
            <input
              value={draft}
              ref={campoRef}
              onChange={(e) => {
                setDraft(e.target.value);
                if (!e.target.value) setDeRapida(false);
              }}
              data-testid="mensagem-campo"
              placeholder="Escreva uma mensagem..."
              className="flex-1 rounded-full border border-sage-200 px-4 py-3 text-sm outline-none focus:border-sage"
            />
            <button
              type="submit"
              // E585: com contato no rascunho o botão muda (âmbar) e não envia direto: abre o aviso com a prévia.
              data-contato={previaContato ? "1" : undefined}
              title={previaContato ? "Telefone, e-mail ou link serão ocultados — revise o aviso" : undefined}
              className={cn("grid h-11 w-11 place-items-center rounded-full text-white", previaContato ? "bg-amber-600 hover:bg-amber-700" : "bg-forest hover:bg-forest-700")}
              aria-label="Enviar"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </section>
        )}
      </div>
    </>
  );
}

/**
 * Prompt 23: a visita (vídeo ou presencial) em aberto entre as duas pessoas aparece no topo da conversa, com as mesmas
 * ações do painel Visitas (confirmar, propor outro horário, recusar com motivo; o morador aceita o novo horário).
 */
type VisitaDaConversa = Awaited<ReturnType<typeof visitaDaConversa>>;

function VisitaNaConversa({ propertyId, outroId, inicial }: { propertyId: string; outroId: string; inicial?: Inicial<VisitaDaConversa> }) {
  // O cartão guarda de qual conversa (imóvel + pessoa) ele é: trocar de conversa nunca mostra o da anterior,
  // nem enquanto a resposta nova não chega (QA 21/10, "cartão residual nas Conversas").
  const chave = `${propertyId}:${outroId}`;
  const [carregada, setCarregada] = useState<Parte<VisitaDaConversa> | null>(null);
  const [versao, setVersao] = useState(0);
  const sozinho = leSozinho(inicial, versao);
  useEffect(() => {
    // §28: a 1ª leitura vem no lote da conversa; o cartão só lê sozinho na releitura (depois de uma ação nele).
    if (!leSozinho(inicial, versao)) return;
    let alive = true;
    visitaDaConversa(propertyId, outroId)
      .then((v) => {
        if (alive) setCarregada({ chave: `${propertyId}:${outroId}`, valor: v });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [propertyId, outroId, versao, sozinho]);
  const visita = valorDoCartao(carregada, inicial, chave);
  const { papel, ...v } = visita ?? { papel: "morador" as const };
  // A caixa fica SEMPRE montada (sem chave por conversa): trocar de conversa só troca o conteúdo dela. O lab mostrou
  // que, remontando o cartão por conversa, o React apagava o componente da anterior mas o nó dele ficava na seção (t270).
  return (
    <div data-conversa-visita-caixa={chave} hidden={!visita}>
      {visita && (
        <div className="border-b border-line bg-white px-4 py-3" data-testid="conversa-visita" data-imovel={propertyId} data-visita={visita.id}>
          <CartaoVisita key={`${chave}-${visita.id}-${visita.status}`} v={v as Omit<NonNullable<typeof visita>, "papel">} papel={papel} compacto hrefDetalhe={`/dashboard/visitas/${visita.id}`} onMudou={() => setVersao((n) => n + 1)} />
        </div>
      )}
    </div>
  );
}
