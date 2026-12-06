"use client";

import { explicacaoPedidoAberto } from "@/lib/visitas/um-pedido-aberto";
import { confirmacaoNaTela, modalidadeInicial, opcoesDeModalidade, rotuloCampoBrasilia, type EstadosVisita } from "@/lib/visitas/escolha-modalidade";
import { useState } from "react";
import { createPortal } from "react-dom";
import { Video, Check, CalendarCheck, X } from "lucide-react";
import { IconButton } from "@/components/ui/icon-button";
import { Button, ButtonLink } from "@/components/ui/button";
import { CampoDataHora } from "@/components/ui/campo-data";
import { MOTIVOS } from "@/lib/pedidos/pedidos";
import { pedirVisita } from "@/lib/data/visitas-video-actions";
import { JANELA_DIAS, MAX_HORARIOS, MSG_HORARIOS, ROTULO_FUSO, campoBrasiliaParaIso, instanteParaCampoBrasilia, type EstadoVisitaAnuncio, type ModalidadeVisita } from "@/lib/visitas-video";
import { EXEMPLO_AVISO_DEMO } from "@/lib/demo-listing";

type PropsVisita = {
  propertyId: string;
  exemplo: boolean;
  /** E1294: há imóvel real publicado? Sem nenhum, a folha do exemplo explica sem oferecer "Ver imóveis reais". */
  haReal: boolean;
  /** Visitante sem login: o botão leva ao login (e volta com a janela aberta). */
  semLogin?: boolean;
  /** Voltou do login com ?abrir=video|visita: a janela abre sozinha. */
  abrirInicial?: boolean;
  onEntrar?: () => void;
  /** Prompt 41: a visita é opção — "Agendar visita" em texto terciário (padrão: secundário). */
  variante?: "secondary" | "tertiary";
  /** Prompt 41: cada aumento abre a janela (o "Agendar visita" do rodapé fixo do celular). */
  abrirSinal?: number;
  /**
   * E329 + varredura 01/11: o morador já tem visita em aberto desta modalidade neste imóvel — confirmada e por vir
   * ("Visita agendada"), pedida ("… pedida") ou confirmada já passada ("Ver minha visita"). O botão leva a Visitas.
   */
  estado?: EstadoVisitaAnuncio;
  /** E422: os estados das DUAS modalidades — o diálogo mostra qual está ocupada e por quê. */
  estados?: EstadosVisita;
  /** E423: logado e as visitas ainda não chegaram — nada de botão que depois troca de rótulo. */
  carregando?: boolean;
  /** E424: pedido enviado (ao fechar a confirmação) — o anúncio passa a mostrar "Visita pedida" com a explicação. */
  onPedido?: (modalidade: ModalidadeVisita) => void;
};

/** Botão "Visita por vídeo" ao lado de "Solicitar reserva": até 3 horários nos próximos 7 dias. */
export function VisitaVideo(p: PropsVisita) {
  return <PedidoVisita {...p} modalidade="video" />;
}

/**
 * "Agendar visita" PRESENCIAL (prompt 23): o mesmo fluxo da visita por vídeo, dentro da plataforma — o morador propõe
 * até 3 horários, o dono confirma, propõe outro ou recusa com motivo, e o endereço exato só aparece depois da
 * confirmação. Nada de WhatsApp nem contato direto.
 */
export function VisitaPresencial(p: PropsVisita) {
  return <PedidoVisita {...p} modalidade="presencial" />;
}

const TEXTOS = {
  video: {
    botao: "Visita por vídeo",
    feito: "Visita por vídeo pedida",
    titulo: "Visita por vídeo",
    prefixo: "visita-video",
    comoFunciona: "Num anúncio real, você propõe até 3 horários, o proprietário confirma um deles e envia o link da chamada. Você acompanha tudo em Visitas.",
  },
  presencial: {
    botao: "Agendar visita",
    feito: "Visita pedida",
    titulo: "Agendar uma visita",
    prefixo: "visita-presencial",
    comoFunciona: "Num anúncio real, você propõe até 3 horários e o proprietário confirma um deles aqui na plataforma. O endereço exato aparece depois da confirmação.",
  },
} as const;

/**
 * E320 (uso real, 31/10): no anúncio de exemplo o pedido não é enviado (por desenho), e a folha ficava só com o aviso e
 * o "Fechar" — beco sem saída. Agora ela explica como a visita funciona num anúncio real e leva aos imóveis reais.
 */
export function ExemploVisita({ prefixo, comoFunciona, haReal }: { prefixo: string; comoFunciona: string; haReal: boolean }) {
  return (
    <div data-testid={`${prefixo}-demo`} className="mt-3 rounded-lg bg-sage-100 px-3 py-3 text-sm text-ink">
      <p className="font-medium text-forest">{EXEMPLO_AVISO_DEMO}</p>
      <p className="mt-1" data-testid={`${prefixo}-como-funciona`}>
        {comoFunciona}
      </p>
      {/* E1294: a saída só existe com imóvel real publicado. */}
      {haReal && (
        <ButtonLink href="/buscar" variant="secondary" size="sm" className="mt-3" data-testid={`${prefixo}-ver-reais`}>
          Ver imóveis reais
        </ButtonLink>
      )}
    </div>
  );
}

/**
 * Pedido de visita (vídeo ou presencial). FUSO (prompt 23, P0): o horário escolhido é lido como horário de BRASÍLIA
 * (o fuso do imóvel), qualquer que seja o fuso do navegador — antes, um computador nos EUA gravava 15:00 de lá.
 */
function PedidoVisita({
  propertyId,
  exemplo,
  haReal,
  semLogin = false,
  abrirInicial = false,
  onEntrar,
  modalidade,
  variante = "secondary",
  abrirSinal = 0,
  estado,
  estados = {},
  carregando = false,
  onPedido,
}: PropsVisita & { modalidade: ModalidadeVisita }) {
  // E422: a modalidade é escolhida no diálogo; abre na do botão (ou na outra, se a do botão estiver ocupada).
  const [escolhaManual, setEscolha] = useState<ModalidadeVisita | null>(null);
  const escolhida: ModalidadeVisita = escolhaManual ?? modalidadeInicial(modalidade, estados) ?? modalidade;
  const ocupada = !!estados[escolhida] && !exemplo;
  const t = TEXTOS[escolhida];
  const tBotao = TEXTOS[modalidade];
  const [abertoManual, setAberto] = useState(false);
  const [fechadoManual, setFechado] = useState(false);
  // O sinal do rodapé abre sem efeito: fica aberto enquanto o sinal for maior que o do último fechamento.
  const [fechadoNoSinal, setFechadoNoSinal] = useState(0);
  const aberto = abertoManual || (abrirInicial && !fechadoManual) || abrirSinal > fechadoNoSinal;
  const fechar = () => {
    setAberto(false);
    setFechado(true);
    setFechadoNoSinal(abrirSinal);
    // E424: só depois de a pessoa ler a confirmação o anúncio troca o botão por "Visita pedida".
    if (enviado && !demo && !exemplo) onPedido?.(escolhida);
  };
  // Horários com CHAVE ESTÁVEL (complemento do prompt 23): o campo nunca é recriado nem zerado quando outro campo
  // (ex.: "Motivo da estadia") muda e a tela redesenha. O campo não recebe `value` controlado: um datetime-local meio
  // preenchido (só a data) vale "" para o React, e reaplicar "" apagava o que a pessoa já tinha escolhido.
  const [horarios, setHorarios] = useState<{ id: number; valor: string }[]>([{ id: 0, valor: "" }]);
  const [motivo, setMotivo] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [enviado, setEnviado] = useState(false);
  const [demo, setDemo] = useState(false);
  const [horariosEnviados, setHorariosEnviados] = useState<string[]>([]);

  // Limites calculados UMA vez (antes mudavam a cada redesenho, junto com o relógio).
  const [{ min, max }] = useState(() => {
    const agora = new Date();
    return { min: instanteParaCampoBrasilia(agora), max: instanteParaCampoBrasilia(new Date(agora.getTime() + JANELA_DIAS * 24 * 3600_000)) };
  });

  async function enviar() {
    setErro(null);
    const preenchidos = horarios.map((h) => h.valor).filter(Boolean).map((h) => campoBrasiliaParaIso(h));
    if (preenchidos.length === 0 || preenchidos.some((d) => !d)) {
      setErro(MSG_HORARIOS);
      return;
    }
    setEnviando(true);
    const r = await pedirVisita(propertyId, preenchidos as string[], motivo || undefined, escolhida).catch(() => null);
    setEnviando(false);
    if (!r) return setErro("Não foi possível enviar agora. Tente de novo.");
    if (r.needsAuth) {
      if (onEntrar) return onEntrar();
      return setErro(r.error ?? "Entre para pedir a visita.");
    }
    if (!r.ok) return setErro(r.error ?? "Não foi possível enviar.");
    setDemo(!!r.demo);
    setHorariosEnviados(horarios.map((h) => h.valor).filter(Boolean).map(rotuloCampoBrasilia));
    setEnviado(true);
  }

  // E329 (01/11) + varredura 01/11: com uma visita em aberto, o anúncio mostra o estado e leva a Visitas — não oferece
  // pedir outra igual (o banco aceita uma em aberto por morador, imóvel e modalidade; antes o pedido voltava recusado).
  // E423: logado e com as visitas ainda a caminho, um espaço reservado — antes o botão aparecia e logo trocava de
  // rótulo (ou sumia para "Visita agendada"), e o clique nesse intervalo abria um pedido que o banco recusaria.
  if (carregando && !exemplo && !semLogin) {
    return (
      <div
        aria-hidden
        data-testid={`${tBotao.prefixo}-carregando`}
        className={variante === "tertiary" ? "h-5 w-32 self-center animate-pulse rounded-lg bg-surface-2" : "h-11 w-full animate-pulse rounded-xl bg-surface-2"}
      />
    );
  }

  if (estado && !exemplo) {
    return (
      <div className={variante === "tertiary" ? "flex flex-col items-center gap-1" : "flex w-full flex-col gap-1"}>
        <ButtonLink
          href="/dashboard/visitas"
          variant={variante}
          size="md"
          className={variante === "tertiary" ? "self-center" : "w-full"}
          data-testid={`${tBotao.prefixo}-${estado}`}
        >
          <CalendarCheck className="h-4 w-4" /> {estado === "agendada" ? "Visita agendada" : estado === "pedida" ? tBotao.feito : "Ver minha visita"}
        </ButtonLink>
        {/* E411: por que não dá para pedir outra e como mudar os horários. */}
        {(estado === "pedida" || estado === "agendada" || estado === "ver") && (
          <p className="text-xs text-muted" data-testid={`${tBotao.prefixo}-${estado}-explica`}>
            {explicacaoPedidoAberto(modalidade, estado)}
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      <Button
        variant={variante}
        size="md"
        className={variante === "tertiary" ? "self-center" : "w-full"}
        data-testid={modalidade === "video" ? "visita-video-abrir" : "agendar-visita"}
        onClick={() => (semLogin && onEntrar ? onEntrar() : setAberto(true))}
      >
        {/* No anúncio de exemplo nada é enviado: o botão não diz "pedida" (varredura 01/11, achado do E320). */}
        {enviado && !demo && !exemplo ? (
          <>
            <Check className="h-4 w-4" /> {TEXTOS[escolhida].feito}
          </>
        ) : (
          <>
            {modalidade === "video" ? <Video className="h-4 w-4" /> : <CalendarCheck className="h-4 w-4" />} {tBotao.botao}
          </>
        )}
      </Button>
      {aberto && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-night/40 p-0 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${t.prefixo}-titulo`}
          data-testid={`${t.prefixo}-passo`}
          onClick={() => fechar()}
        >
          <div className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-t-xl bg-white p-4 sm:rounded-xl" onClick={(e) => e.stopPropagation()}>
            {/* E347 (01/11): o X de fechar, no mesmo padrão do lightbox da galeria (IconButton "Fechar"); "Voltar" e o
                clique fora continuam fechando. */}
            <div className="flex items-start justify-between gap-2">
              <h3 id={`${t.prefixo}-titulo`} className="font-title text-lg font-semibold text-ink">
                {t.titulo}
              </h3>
              <IconButton onClick={fechar} label="Fechar" icon={X} iconClassName="h-6 w-6" className="-mr-2 -mt-2 h-10 w-10 shrink-0 text-ink hover:bg-sage-100" data-testid={`${t.prefixo}-fechar`} />
            </div>
            {enviado ? (
              <>
                {demo || exemplo ? (
                  <ExemploVisita prefixo={t.prefixo} comoFunciona={t.comoFunciona} haReal={haReal} />
                ) : (
                  <div data-testid={`${t.prefixo}-ok`} className="mt-3 rounded-lg bg-sage-100 px-3 py-3 text-sm text-forest">
                    <p role="status">{confirmacaoNaTela(escolhida, horariosEnviados)}</p>
                    <ButtonLink href="/dashboard/visitas" variant="secondary" size="sm" className="mt-3" data-testid={`${t.prefixo}-ver-visitas`}>
                      Ver em Visitas
                    </ButtonLink>
                  </div>
                )}
                <div className="mt-4 flex justify-end">
                  <Button variant="ghost" size="sm" onClick={() => fechar()}>
                    Fechar
                  </Button>
                </div>
              </>
            ) : (
              <>
                {/* E422: presencial ou por vídeo, no próprio diálogo; a ocupada diz por quê e leva a Visitas. */}
                <div role="radiogroup" aria-label="Tipo de visita" className="mt-3 grid grid-cols-2 gap-2" data-testid="visita-modalidade">
                  {opcoesDeModalidade(exemplo ? {} : estados).map((o) => (
                    <button
                      key={o.modalidade}
                      type="button"
                      role="radio"
                      aria-checked={escolhida === o.modalidade}
                      disabled={enviando}
                      onClick={() => setEscolha(o.modalidade)}
                      data-testid={`visita-modalidade-${o.modalidade}`}
                      data-livre={o.livre ? "sim" : "nao"}
                      className={`h-11 rounded-xl border px-3 text-sm font-medium ${escolhida === o.modalidade ? "border-forest bg-sage-100 text-forest" : "border-line bg-white text-ink"}`}
                    >
                      {o.modalidade === "video" ? <Video className="mr-1 inline h-4 w-4" aria-hidden /> : <CalendarCheck className="mr-1 inline h-4 w-4" aria-hidden />}
                      {o.rotulo}
                    </button>
                  ))}
                </div>
                {ocupada ? (
                  <div className="mt-3 rounded-lg bg-surface-2 px-3 py-3 text-sm text-ink" data-testid={`visita-modalidade-ocupada-${escolhida}`}>
                    <p>{opcoesDeModalidade(estados).find((o) => o.modalidade === escolhida)?.motivo}</p>
                    <ButtonLink href="/dashboard/visitas" variant="secondary" size="sm" className="mt-3">
                      Ver em Visitas
                    </ButtonLink>
                  </div>
                ) : (
                <>
                <p className="mt-3 text-sm text-muted">
                  Escolha até {MAX_HORARIOS} horários nos próximos {JANELA_DIAS} dias, no <strong>{ROTULO_FUSO}</strong>. O proprietário
                  confirma um deles aqui na plataforma.
                </p>
                <div className="mt-3 flex flex-col gap-2">
                  {horarios.map((h, i) => (
                    <CampoDataHora
                      key={h.id}
                      rotulo={`Horário ${i + 1} (${ROTULO_FUSO})`}
                      testid={`${t.prefixo}-horario-${i}`}
                      min={min}
                      max={max}
                      value={h.valor}
                      aoMudar={(valor) => setHorarios((l) => l.map((x) => (x.id === h.id ? { ...x, valor } : x)))}
                      className="h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink"
                    />
                  ))}
                  {horarios.length < MAX_HORARIOS && (
                    <button type="button" className="self-start text-sm font-medium text-forest hover:underline" onClick={() => setHorarios((l) => [...l, { id: Math.max(...l.map((x) => x.id)) + 1, valor: "" }])}>
                      + Outro horário
                    </button>
                  )}
                </div>
                <label className="mt-3 flex flex-col gap-1 text-xs font-medium text-ink">
                  Motivo da estadia (opcional)
                  <select
                    data-testid={`${t.prefixo}-motivo`}
                    value={motivo}
                    onChange={(e) => setMotivo(e.target.value)}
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
                <p className="mt-3 text-xs text-muted">Seu nome e contato não aparecem para o proprietário antes do aceite.</p>
                {exemplo && <ExemploVisita prefixo={t.prefixo} comoFunciona={t.comoFunciona} haReal={haReal} />}
                {erro && (
                  <p role="alert" data-testid={`${t.prefixo}-erro`} className="mt-3 text-sm text-red-600">
                    {erro}
                  </p>
                )}
                <div className="mt-4 flex justify-end gap-2">
                  <Button variant="ghost" size="sm" onClick={() => fechar()} disabled={enviando}>
                    Voltar
                  </Button>
                  <Button variant="primary" size="sm" onClick={enviar} disabled={enviando} data-testid={`${t.prefixo}-enviar`}>
                    {enviando ? "Enviando..." : escolhida === "video" ? "Pedir visita por vídeo" : "Pedir visita presencial"}
                  </Button>
                </div>
                </>
                )}
              </>
            )}
          </div>
        </div>,
        document.body,
      )}
    </>
  );
}
