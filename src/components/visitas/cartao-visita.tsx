"use client";

import { useRef, useState } from "react";
import Link from "@/components/ui/link";
import { useRouter } from "next/navigation";
import { MapPin, Video } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CampoDataHora } from "@/components/ui/campo-data";
import { responderVisita, type AcaoVisita } from "@/lib/data/visitas-video-actions";
import {
  AVISO_VISITA_CONFIRMADA,
  AJUDA_LINK_CHAMADA,
  MSG_LINK_OBRIGATORIO,
  MODALIDADE_ROTULO,
  ROTULO_FUSO,
  STATUS_VISITA_ROTULO,
  campoBrasiliaParaIso,
  formatarHorario,
  formatarHorarioBrasilia,
  instanteParaCampoBrasilia,
  statusAposAcao,
  textoPedidaEm,
  CONFIRMAR_ATE_DIAS,
  TEXTO_CANCELAMENTO_MAX,
  motivosDoCancelamento,
  type ModalidadeVisita,
  type StatusVisita,
} from "@/lib/visitas-video";
import { cn } from "@/lib/utils";
import { ROTULO_EXPIRADA, horariosAindaValidos, visitaExpirada, visitaJaPassou } from "@/lib/visitas/endereco-visita";
import { MOTIVO_EXPIROU } from "@/lib/notifications/emails-e205b";

const TOM: Record<StatusVisita, string> = {
  pedido: "bg-blue-50 text-blue-700",
  confirmado: "bg-emerald-100 text-emerald-700",
  remarcar: "bg-amber-100 text-amber-800",
  feito: "bg-slate-100 text-muted",
  cancelado: "bg-slate-100 text-muted",
};

/** E184: a etiqueta da visita confirmada cujo horário já passou. */
export const HORARIO_PASSOU = "Horário passou";

export interface VisitaNaTela {
  id: string;
  imovel: string;
  modalidade: ModalidadeVisita;
  horarios: string[];
  motivo: string;
  status: StatusVisita;
  horarioConfirmado: string | null;
  horarioProposto: string | null;
  motivoRecusa: string | null;
  linkChamada: string | null;
  /** Presencial confirmada e ainda não passada (endereco-visita.ts): para o morador e, E211, para o dono. */
  endereco?: string | null;
  enderecoMapa?: string | null;
  /** E211: bairro · cidade (o que se mostra fora da janela do endereço exato). */
  regiao?: string | null;
  /** E211 + E427: o nome da outra parte depois do aceite (nome completo, o mesmo das outras telas). */
  pessoa?: string | null;
  /** E409: a foto da outra parte, quando a regra do avatar libera. */
  fotoPessoa?: string | null;
  /** E318: quando a visita foi pedida (a cancelada mostra, para diferenciar pedidos parecidos). */
  criadoEm?: string | null;
}

/**
 * Cartão da visita (prompt 23) — o MESMO no painel Visitas e no topo da conversa: modalidade, status (Pedida →
 * Confirmada / Remarcar / Cancelada), horários sempre no horário de Brasília, endereço exato só para o morador e só
 * depois da confirmação (presencial), link da chamada (vídeo) e as ações de cada lado.
 */
export function CartaoVisita({
  v,
  papel,
  compacto = false,
  hrefDetalhe,
  onMudou,
}: {
  v: VisitaNaTela;
  papel: "dono" | "morador";
  compacto?: boolean;
  /** E211: "Ver detalhes da visita" (lista e conversa abrem o detalhe /dashboard/visitas/<id>). */
  hrefDetalhe?: string;
  /** Na conversa, o cartão é buscado no cliente: avisa para buscar de novo depois de uma resposta. */
  onMudou?: () => void;
}) {
  const Icone = v.modalidade === "presencial" ? MapPin : Video;
  // A etiqueta muda na hora depois de uma resposta aceita (t168, #842); se o servidor trouxer outro status, vale o dele.
  const [alterado, setAlterado] = useState<{ de: StatusVisita; para: StatusVisita } | null>(null);
  const status = alterado && alterado.de === v.status ? alterado.para : v.status;
  const onStatus = (para: StatusVisita) => setAlterado({ de: v.status, para });
  // E184: confirmada com o horário já passado — não é mais "Confirmada" e não se cancela o que já passou.
  const [agora] = useState(() => new Date());
  const passou = status === "confirmado" && visitaJaPassou(v, agora);
  // Pedida com todos os horários já passados: "Expirada". E205-B: o cron (ou a abertura da lista) grava "cancelado" com
  // o motivo "expirou" — o cartão continua dizendo "Expirada", sem a linha "Motivo".
  const expiradaGravada = status === "cancelado" && v.motivoRecusa === MOTIVO_EXPIROU;
  const expirada = (status === "pedido" && visitaExpirada(v, agora)) || expiradaGravada;
  return (
    <div id={`visita-${v.id}`} data-testid="cartao-visita" data-status={v.status} data-modalidade={v.modalidade} className={cn(compacto && "text-sm")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-xs font-semibold uppercase text-forest">
            <Icone className="h-3.5 w-3.5" aria-hidden /> Visita {MODALIDADE_ROTULO[v.modalidade].toLowerCase()}
          </p>
          {!compacto && <h3 className="line-clamp-2 font-title text-base font-semibold text-ink">{v.imovel}</h3>}
          {v.motivo && <p className="text-xs text-muted">Motivo da estadia: {v.motivo}</p>}
          {papel === "dono" && v.pessoa !== undefined && (
            <p className="flex items-center gap-2 text-xs text-muted" data-testid="visita-pessoa">
              {v.pessoa && v.fotoPessoa && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={v.fotoPessoa} alt="" width={24} height={24} className="h-6 w-6 rounded-full object-cover" data-testid="visita-pessoa-foto" />
              )}
              Quem vem: {v.pessoa ?? "Interessado(a)"}
            </p>
          )}
          {/* E328: a partir da confirmação, o morador vê o 1º nome de quem recebe (a promessa "depois do aceite"). */}
          {papel !== "dono" && v.pessoa && (
            <p className="flex items-center gap-2 text-xs text-muted" data-testid="visita-pessoa-dono">
              {v.fotoPessoa && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={v.fotoPessoa} alt="" width={24} height={24} className="h-6 w-6 rounded-full object-cover" data-testid="visita-pessoa-dono-foto" />
              )}
              Quem recebe: {v.pessoa}
            </p>
          )}
          {/* E318: a cancelada diz quando foi pedida (dois pedidos para o mesmo horário não ficam idênticos). */}
          {textoPedidaEm({ status, criadoEm: v.criadoEm }) && (
            <p className="text-xs text-muted" data-testid="visita-pedida-em">
              {textoPedidaEm({ status, criadoEm: v.criadoEm })}
            </p>
          )}
        </div>
        <span data-testid="visita-status" data-passou={passou ? "1" : undefined} data-expirada={expirada ? "1" : undefined} className={`rounded-full px-3 py-1 text-xs font-semibold ${passou || expirada ? TOM.feito : TOM[status]}`}>
          {passou ? HORARIO_PASSOU : expirada ? ROTULO_EXPIRADA : status === "cancelado" && v.status === "cancelado" && v.motivoRecusa ? `${STATUS_VISITA_ROTULO.cancelado} · ${v.motivoRecusa}` : STATUS_VISITA_ROTULO[status]}
        </span>
      </div>

      {v.status === "confirmado" && v.horarioConfirmado ? (
        <div className="mt-3 text-sm text-ink">
          <p data-testid="visita-horario-confirmado">
            <strong>{formatarHorarioBrasilia(v.horarioConfirmado)}</strong>
          </p>
          {/* E184: visita que já passou não tem mais chamada para entrar. */}
          {v.modalidade === "video" && v.linkChamada && !passou && (
            <a href={v.linkChamada} target="_blank" rel="noopener noreferrer" data-testid="visita-link-chamada" className="mt-1 inline-block break-all font-medium text-forest underline">
              Entrar na chamada
            </a>
          )}
        </div>
      ) : v.status === "remarcar" && v.horarioProposto ? (
        <p className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="visita-horario-proposto">
          {papel === "dono" ? "Você propôs: " : "O proprietário propôs: "}
          <strong>{formatarHorarioBrasilia(v.horarioProposto)}</strong>
          {papel === "dono" && " — aguardando o interessado aceitar."}
        </p>
      ) : (
        <>
          <ul className="mt-3 flex flex-wrap gap-2 text-sm text-ink" data-testid="visita-horarios">
            {v.horarios.map((h) => (
              <li key={h} className="rounded-lg bg-surface-2 px-3 py-2">
                {formatarHorario(h)}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-muted">Horários em {ROTULO_FUSO}.</p>
          {expirada && (
            <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900" data-testid="visita-expirada-aviso">
              {expiradaGravada
                ? papel === "dono"
                  ? "O pedido expirou sem resposta."
                  : "O pedido expirou sem resposta. Peça outros horários."
                : papel === "dono"
                  ? "Os horários pedidos já passaram. Proponha outro horário ou recuse."
                  : "Os horários pedidos já passaram. Espere o proprietário propor outro ou cancele o pedido."}
            </p>
          )}
        </>
      )}

      {/* E269-B: o motivo do cancelamento (ou da recusa) aparece no próprio status: "Cancelada · motivo". */}
      {/* E211: o endereço da presencial nas duas pontas (o dono vê o do próprio imóvel), pela mesma regra. */}
      {v.modalidade === "presencial" && !passou && !expirada && (v.status === "pedido" || v.status === "remarcar" || v.status === "confirmado") && (
        v.status === "confirmado" && v.endereco ? (
          <div className="mt-2 rounded-lg bg-sage-100 px-3 py-2 text-sm text-ink" data-testid="visita-endereco">
            <p className="flex items-start gap-2">
              <MapPin className="mt-1 h-4 w-4 shrink-0 text-forest" aria-hidden /> {v.endereco}
            </p>
            {v.enderecoMapa && (
              <a href={v.enderecoMapa} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-medium text-forest underline" data-testid="visita-abrir-mapa">
                Abrir no mapa
              </a>
            )}
          </div>
        ) : v.status === "confirmado" ? (
          // E184: confirmada, mas o anúncio ainda não tem a rua e o número gravados — nada de prometer o que não vem.
          <p className="mt-2 text-xs text-muted" data-testid="visita-endereco-pendente">
            {papel === "dono"
              ? "Seu anúncio ainda não tem rua e número. Complete o endereço no anúncio para o morador ver onde ir."
              : "O proprietário ainda não informou o endereço exato. Peça pelas mensagens antes de sair."}
          </p>
        ) : (
          <p className="mt-2 text-xs text-muted" data-testid="visita-endereco-oculto">
            {v.regiao ? `${v.regiao}. ` : ""}
            {papel === "dono" ? "O endereço exato aparece para o morador quando a visita for confirmada." : "O endereço exato aparece aqui quando a visita for confirmada."}
          </p>
        )
      )}
      {/* Fora da janela do endereço exato (a visita passou), só a região. */}
      {v.modalidade === "presencial" && passou && v.regiao && (
        <p className="mt-2 flex items-start gap-2 text-xs text-muted" data-testid="visita-regiao">
          <MapPin className="mt-1 h-3.5 w-3.5 shrink-0" aria-hidden /> {v.regiao}
        </p>
      )}

      {hrefDetalhe && (
        <Link href={hrefDetalhe} className="mt-2 inline-flex min-h-11 items-center text-sm font-medium text-forest underline" data-testid="visita-ver-detalhes">
          Ver detalhes da visita
        </Link>
      )}

      {papel === "dono" ? <AcoesDono v={v} passou={passou} onMudou={onMudou} onStatus={onStatus} /> : passou ? null : <AcoesMorador v={v} onMudou={onMudou} onStatus={onStatus} />}
    </div>
  );
}

function useResposta(onMudou?: () => void, onStatus?: (s: StatusVisita) => void) {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [respondido, setRespondido] = useState(false);
  const [feita, setFeita] = useState<AcaoVisita["acao"] | null>(null);
  async function rodar(acao: AcaoVisita) {
    setMsg(null);
    setOcupado(true);
    const r = await responderVisita(acao).catch(() => null);
    setOcupado(false);
    if (!r?.ok) return setMsg(r?.error ?? "Não foi possível agora. Tente de novo.");
    // Os botões somem na hora e a lista é recarregada, sem depender só da revalidação da ação (t168).
    setRespondido(true);
    setFeita(acao.acao);
    onStatus?.(statusAposAcao(acao.acao));
    router.refresh();
    onMudou?.();
  }
  return { msg, ocupado, respondido, feita, rodar };
}

function Erro({ msg }: { msg: string | null }) {
  return msg ? (
    <p role="alert" data-testid="visita-erro" className="mt-2 text-sm text-red-600">
      {msg}
    </p>
  ) : null;
}

/**
 * E269-B — cancelar a visita com motivo OPCIONAL: opções de um toque do lado de quem cancela e um texto de até 140
 * caracteres. "Cancelar a visita" funciona sem escolher nada. O motivo vai só à outra parte.
 */
function FolhaCancelamento({ quem, ocupado, onCancelar, onVoltar }: { quem: "dono" | "morador"; ocupado: boolean; onCancelar: (opcao: string | undefined, texto: string) => void; onVoltar: () => void }) {
  const [opcao, setOpcao] = useState<string | undefined>(undefined);
  const [texto, setTexto] = useState("");
  return (
    <div className="mt-3 flex flex-col gap-3 rounded-xl border border-line bg-surface-2 p-3" data-testid="visita-folha-cancelar">
      <p className="text-sm font-semibold text-ink">Quer contar o motivo? (opcional)</p>
      <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Motivo do cancelamento">
        {motivosDoCancelamento(quem).map((m) => (
          <button
            key={m.id}
            type="button"
            role="radio"
            aria-checked={opcao === m.id}
            data-testid={`visita-cancelar-opcao-${m.id}`}
            onClick={() => setOpcao(opcao === m.id ? undefined : m.id)}
            className={cn(
              "min-h-11 rounded-full border px-4 text-sm font-medium",
              opcao === m.id ? "border-forest bg-forest text-white" : "border-line bg-white text-ink",
            )}
          >
            {m.rotulo}
          </button>
        ))}
      </div>
      <label className="flex flex-col gap-1 text-xs font-medium text-ink">
        Quer acrescentar algo? (opcional, a outra parte vê)
        <textarea
          value={texto}
          maxLength={TEXTO_CANCELAMENTO_MAX}
          rows={2}
          onChange={(e) => setTexto(e.target.value)}
          data-testid="visita-cancelar-texto"
          className="w-full rounded-xl border border-line bg-white px-3 py-2 text-base text-ink"
        />
        <span className="text-muted">
          {texto.length}/{TEXTO_CANCELAMENTO_MAX}
        </span>
      </label>
      <div className="flex flex-wrap gap-2">
        <Button variant="destructive" size="sm" disabled={ocupado} data-testid="visita-cancelar-confirmar" onClick={() => onCancelar(opcao, texto)}>
          Cancelar a visita
        </Button>
        <Button variant="ghost" size="sm" disabled={ocupado} data-testid="visita-cancelar-voltar" onClick={onVoltar}>
          Voltar
        </Button>
      </div>
    </div>
  );
}

/** Ações do PROPRIETÁRIO: confirmar um horário (vídeo: com o link), propor outro (Remarcar), recusar com motivo, concluir. */
function AcoesDono({ v, passou = false, onMudou, onStatus }: { v: VisitaNaTela; passou?: boolean; onMudou?: () => void; onStatus?: (s: StatusVisita) => void }) {
  const { msg, ocupado, respondido, feita, rodar } = useResposta(onMudou, onStatus);
  const [cancelando, setCancelando] = useState(false);
  // Só os horários que ainda não passaram podem ser confirmados (o servidor recusa os passados).
  const [validos] = useState(() => horariosAindaValidos(v.horarios, new Date()));
  const [horario, setHorario] = useState(validos[0] ?? "");
  const [outro, setOutro] = useState("");
  const [link, setLink] = useState("");
  const [erroLink, setErroLink] = useState<string | null>(null);
  const campoLink = useRef<HTMLInputElement>(null);
  const [recusando, setRecusando] = useState(false);
  const [motivo, setMotivo] = useState("");
  // Limites calculados uma vez (complemento do prompt 23): não mudam a cada redesenho.
  const [{ min, max }] = useState(() => {
    const agora = new Date();
    return { min: instanteParaCampoBrasilia(agora), max: instanteParaCampoBrasilia(new Date(agora.getTime() + CONFIRMAR_ATE_DIAS * 24 * 3600_000)) };
  });
  // E329 (01/11): confirmar tem um momento de sucesso — o aviso fica no cartão depois que a lista recarrega.
  if (respondido && feita === "confirmar") {
    return (
      <p role="status" data-testid="visita-confirmada-aviso" className="mt-3 rounded-lg bg-sage-100 px-3 py-2 text-sm text-forest">
        {AVISO_VISITA_CONFIRMADA}
      </p>
    );
  }
  if (v.status === "feito" || v.status === "cancelado" || respondido) return null;
  const outroIso = outro ? campoBrasiliaParaIso(outro) : null;
  const video = v.modalidade === "video";
  /** E327 (01/11): na visita por vídeo, confirmar (ou propor outro horário) exige o link — pedido aqui, antes do envio. */
  const linkOk = () => {
    if (!video || link.trim()) return true;
    setErroLink(MSG_LINK_OBRIGATORIO);
    campoLink.current?.focus();
    return false;
  };

  const recusa = recusando ? (
    <div className="flex flex-col gap-2" data-testid="visita-recusa">
      <label className="flex flex-col gap-1 text-xs font-medium text-ink">
        Motivo da recusa (o interessado vê)
        <input
          value={motivo}
          maxLength={200}
          onChange={(e) => setMotivo(e.target.value)}
          data-testid="visita-motivo-recusa"
          placeholder="Ex.: imóvel já alugado nessas datas"
          className="h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink"
        />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button variant="destructive" size="sm" disabled={ocupado} data-testid="visita-recusar-enviar" onClick={() => rodar({ acao: "cancelar", id: v.id, motivo })}>
          Recusar pedido
        </Button>
        <Button variant="ghost" size="sm" disabled={ocupado} onClick={() => setRecusando(false)}>
          Voltar
        </Button>
      </div>
    </div>
  ) : null;

  return (
    <div className="mt-4 border-t border-sage-200 pt-4" data-testid="visita-acoes">
      {v.status === "pedido" && !recusando && (
        <div className="flex flex-col gap-3">
          <fieldset className="flex flex-col gap-2">
            <legend className="text-xs font-medium text-ink">Horário ({ROTULO_FUSO})</legend>
            {validos.map((h) => (
              <label key={h} className="flex min-h-11 items-center gap-2 text-sm text-ink">
                <input type="radio" name={`h-${v.id}`} checked={horario === h && !outro} onChange={() => { setHorario(h); setOutro(""); }} />
                {formatarHorario(h)}
              </label>
            ))}
            <label className="flex flex-col gap-1 text-xs font-medium text-ink">
              {validos.length ? `Ou proponha outro horário (${ROTULO_FUSO})` : `Proponha outro horário (${ROTULO_FUSO})`}
              <CampoDataHora
                testid="visita-outro-horario"
                min={min}
                max={max}
                value={outro}
                aoMudar={setOutro}
                className="h-11 w-full rounded-xl border border-line bg-white px-3 text-base text-ink"
              />
            </label>
          </fieldset>
          {video && (
            <label className="flex flex-col gap-1 text-xs font-medium text-ink">
              <span>
                Link da chamada (Meet, Zoom, Teams ou chamada do WhatsApp){" "}
                <span className="text-red-700" data-testid="visita-link-obrigatorio">
                  (obrigatório)
                </span>
              </span>
              <input
                ref={campoLink}
                type="url"
                inputMode="url"
                required
                aria-required="true"
                aria-invalid={erroLink ? true : undefined}
                aria-describedby={`link-ajuda-${v.id}`}
                data-testid="visita-link"
                value={link}
                onChange={(e) => {
                  setLink(e.target.value);
                  if (erroLink) setErroLink(null);
                }}
                placeholder="https://meet.google.com/..."
                className={cn("h-11 w-full rounded-xl border bg-white px-3 text-base text-ink", erroLink ? "border-red-600" : "border-line")}
              />
              <span id={`link-ajuda-${v.id}`} className="font-normal text-muted" data-testid="visita-link-ajuda">
                {AJUDA_LINK_CHAMADA}
              </span>
              {erroLink && (
                <span role="alert" className="font-normal text-red-600" data-testid="visita-link-erro">
                  {erroLink}
                </span>
              )}
            </label>
          )}
          <div className="flex flex-wrap gap-2">
            {outro ? (
              <Button
                variant="primary"
                size="sm"
                disabled={ocupado || !outroIso}
                data-testid="visita-propor"
                onClick={() => outroIso && linkOk() && rodar({ acao: "remarcar", id: v.id, horario: outroIso, link: video ? link : undefined })}
              >
                Propor este horário
              </Button>
            ) : validos.length === 0 ? null : (
              <Button variant="secondary" size="sm" disabled={ocupado} data-testid="visita-confirmar" onClick={() => linkOk() && rodar({ acao: "confirmar", id: v.id, horario, link: video ? link : undefined })}>
                Confirmar horário
              </Button>
            )}
            <Button variant="ghost" size="sm" disabled={ocupado} data-testid="visita-recusar" onClick={() => setRecusando(true)}>
              Recusar
            </Button>
          </div>
        </div>
      )}
      {v.status === "remarcar" && !recusando && (
        <Button variant="ghost" size="sm" disabled={ocupado} data-testid="visita-recusar" onClick={() => setRecusando(true)}>
          Cancelar a proposta
        </Button>
      )}
      {v.status === "confirmado" && (
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" disabled={ocupado} data-testid="visita-concluir" onClick={() => rodar({ acao: "concluir", id: v.id })}>
            Marcar como feita
          </Button>
          {!passou && !cancelando && (
            <Button variant="ghost" size="sm" disabled={ocupado} data-testid="visita-cancelar" onClick={() => setCancelando(true)}>
              Cancelar
            </Button>
          )}
        </div>
      )}
      {v.status === "confirmado" && !passou && cancelando && (
        <FolhaCancelamento quem="dono" ocupado={ocupado} onVoltar={() => setCancelando(false)} onCancelar={(opcao, texto) => rodar({ acao: "cancelar", id: v.id, opcao, motivo: texto })} />
      )}
      {recusa}
      <Erro msg={msg} />
    </div>
  );
}

/** Ações do MORADOR: aceitar o horário proposto (Remarcar) e cancelar o próprio pedido. */
function AcoesMorador({ v, onMudou, onStatus }: { v: VisitaNaTela; onMudou?: () => void; onStatus?: (s: StatusVisita) => void }) {
  const { msg, ocupado, respondido, rodar } = useResposta(onMudou, onStatus);
  const [cancelando, setCancelando] = useState(false);
  if (respondido || !(v.status === "pedido" || v.status === "confirmado" || v.status === "remarcar")) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {v.status === "remarcar" && (
        <Button variant="secondary" size="sm" disabled={ocupado} data-testid="visita-aceitar-remarcacao" onClick={() => rodar({ acao: "aceitar_remarcacao", id: v.id })}>
          Aceitar o novo horário
        </Button>
      )}
      {!cancelando && (
        <Button variant="ghost" size="sm" disabled={ocupado} data-testid="visita-cancelar-morador" onClick={() => setCancelando(true)}>
          Cancelar pedido
        </Button>
      )}
      {cancelando && (
        <div className="w-full">
          <FolhaCancelamento quem="morador" ocupado={ocupado} onVoltar={() => setCancelando(false)} onCancelar={(opcao, texto) => rodar({ acao: "cancelar", id: v.id, opcao, motivo: texto })} />
        </div>
      )}
      <Erro msg={msg} />
    </div>
  );
}
