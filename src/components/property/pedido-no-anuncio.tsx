"use client";

/*
  O pedido no anúncio (candidatura em etapas, dúvida e o período escolhido), numa peça só: a página de hoje
  (property-detail.tsx) e a página nova (components/anuncio-novo) usam a MESMA lógica e a mesma janela. Tirado tal e
  qual da property-detail.tsx (fatia 2 da página nova, 17/12); o comportamento não muda.
*/
import { ETAPAS_CANDIDATURA, TERMOS_CANDIDATURA, LIMITE_APRESENTACAO, etapaAnterior, proximaEtapa, progressoEtapa, validarApresentacao, type EtapaCandidatura } from "@/lib/candidatura-etapas";
import { hojeBR } from "@/lib/utils";
import Link from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CheckCircle2, MessageSquare, ShieldCheck, X } from "lucide-react";
import type { Property } from "@/lib/types";
import { Button, buttonClasses } from "@/components/ui/button";
import { ConviteFotoCandidatura } from "@/components/account/convite-foto-candidatura";
import { urlLoginParaAbrir } from "@/lib/imovel/abrir-apos-login";
import { urlEntrada } from "@/lib/auth/entrada";
import { requestLead } from "@/lib/data/actions";
import { getMeusDados } from "@/lib/data/perfil-actions";
import { isMotivo } from "@/lib/pedidos/pedidos";
import { CHAVE_ULTIMA_BUSCA, ultimaBuscaParaPedido } from "@/lib/marcas/regra";
import type { LeadKind } from "@/lib/leads";
import { calcularTotalMensal, estadiaDoImovelEmDias } from "@/lib/precos";
import { linhasDoTotalDaProposta } from "@/lib/cartao-modelo";
import { abaixoDaEstadiaMinima } from "@/lib/availability";
import { escalaDaBarra } from "@/lib/estilo/barra-progresso";
import { CampoData } from "@/components/ui/campo-data";
import { isExemplo, EXEMPLO_SEM_CONTATO, EXEMPLO_AVISO_DEMO } from "@/lib/demo-listing";
import { parcelasDoResumo, resumoSolicitacao } from "@/lib/reserva-imovel";
import { SELECAO_VAZIA, comEntrada, comEntradaDaBusca, entradaDaBusca, comPessoas, comSaida, linhaPeriodoNaMensagem, diasDaSelecao, type SelecaoEstadia } from "@/lib/imovel/selecao-estadia";
import { registrarEvento } from "@/lib/eventos/registrar";

/** E53: linhas do resumo à vista no passo Revisar (o resto fica em "Detalhes dos valores"). */
const LINHAS_REVISAR = new Set(["Motivo da estadia", "Mensal", "Total por mês (com contas)", "Total do contrato", "Conta do total"]);

export function usePedidoNoAnuncio(property: Property, { testeVisitante, aguardandoPerfil }: { testeVisitante: boolean; aguardandoPerfil: boolean }) {
  const router = useRouter();
  const exemplo = isExemplo(property);
  const [pending, setPending] = useState<LeadKind | null>(null);
  const [sent, setSent] = useState<{ duvida?: boolean; visita?: boolean }>({});
  const [selfNote, setSelfNote] = useState(false);
  const [leadErro, setLeadErro] = useState<string | null>(null);
  const [candidatouSe, setCandidatouSe] = useState(false);
  // F37: quando a pessoa quer entrar (opcional); o Fechamento do dono abre com essa data.
  // E53: entrada, saída e pessoas são UMA seleção — o calendário de Disponibilidade, a caixa de reserva e o diálogo do
  // "Solicitar" leem e escrevem a mesma (regras em selecao-estadia).
  const [selecao, setSelecao] = useState<SelecaoEstadia>(SELECAO_VAZIA);
  const inicioDesejado = selecao.entrada;
  // Motivo da estadia (lista única MOTIVOS): vem do perfil, editável; o servidor revalida.
  const [motivoEstadia, setMotivoEstadia] = useState("");
  // E1454 fatia 3 (adenda): o motivo só vai ao proprietário com esta marca, pedido a pedido — começa DESMARCADA.
  const [enviarMotivo, setEnviarMotivo] = useState(false);
  // Prompt 8: quantas pessoas vão morar (vai na candidatura; o servidor confere com a capacidade).
  const pessoas = selecao.pessoas;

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

  const [avisoDataBusca, setAvisoDataBusca] = useState<string | null>(null);
  useEffect(() => {
    try {
      const { inicio } = ultimaBuscaParaPedido(window.localStorage.getItem(CHAVE_ULTIMA_BUSCA), hojeBR());
      // E517: a data da busca só pré-seleciona se couber neste anúncio (disponibilidade e mínimo); senão, aviso.
      const daBusca = entradaDaBusca(inicio, { availableFrom: property.availableFrom, availableUntil: property.availableUntil, minDias: property.minPeriodDays, hoje: hojeBR() });
      // E816: a entrada que vem da busca fica MARCADA como tal (a tela diz "da sua última busca" e deixa limpar).
      // eslint-disable-next-line react-hooks/set-state-in-effect -- lê o localStorage só no navegador (SSR não tem)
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

  // Composer de dúvida: o morador escreve a mensagem de verdade. A visita presencial (prompt 23) tem o próprio pedido,
  // com até 3 horários em horário de Brasília, como a visita por vídeo.
  const [composeKind, setComposeKind] = useState<"duvida" | null>(null);
  const [composeText, setComposeText] = useState("");
  // "Fazer uma pergunta" (o cartão do proprietário) e "Enviar mensagem": a mesma janela, nas duas páginas.
  const abrirPergunta = () => {
    setComposeText("");
    setComposeKind("duvida");
  };

  // Modal de composição da dúvida/visita — o morador escreve o que quer.
  const pergunta = composeKind && (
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

  return { pending, sent, setSent, selfNote, leadErro, setLeadErro, candidatouSe, selecao, setSelecao, inicioDesejado, motivoEstadia, setMotivoEstadia, enviarMotivo, setEnviarMotivo, pessoas, solicitacaoAberta, setSolicitacaoAberta, avisoDataBusca, setAvisoDataBusca, handleLead, diasEscolhidos, abaixoDoMinimo, diasSelecao, estadiaSelecao, resumo, abrirSolicitacao, camposPeriodo, solicitacao, abrirPergunta, pergunta };
}
