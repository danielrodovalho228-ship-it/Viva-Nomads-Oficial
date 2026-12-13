"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useHoje } from "@/lib/use-client-state";
import Link from "next/link";
import { CalendarDays, Check, Loader2, CircleAlert } from "lucide-react";
import type { Property } from "@/lib/types";
import {
  inicioEfetivo,
  estadoDiaCalendario,
  estadiaLabel,
  validarReserva,
  expandirBloqueios,
  type Bloqueio,
  type MesRef,
} from "@/lib/availability";
import { MESES_A_VISTA, mesesDaEpoca } from "@/lib/anuncio/abre-fecha";
import { BarreiraLogin } from "@/components/ui/barreira-login";
import { TEXTOS_ISCA } from "@/lib/anuncio/isca";
import { AbreFecha } from "@/components/ui/abre-fecha";
import { solicitarReserva } from "@/lib/data/reservas-actions";
import { getDatasIndisponiveis } from "@/lib/data/blocks-actions";
import { useAuthStore } from "@/lib/store";
import { cn } from "@/lib/utils";

/**
 * E527 (D13): cor do dia no calendário — a MESMA na grade e na legenda. Antes, Disponível (sage-100) e Indisponível
 * (sage-200/60) eram dois verdes-pálidos quase iguais. Indisponível passa ao cinza da linha (outra cor, não outro tom).
 */
export const COR_DIA = {
  disponivel: "bg-sage-100",
  /** Ocupado: já reservado (contrato ou agenda importada) — cinza cheio. */
  ocupado: "bg-line",
  /** Bloqueado pelo dono: mesmo cinza, mas listrado — outra forma, não só outro tom. */
  bloqueado: "bg-[repeating-linear-gradient(135deg,var(--color-line)_0_3px,transparent_3px_7px)] ring-1 ring-inset ring-line",
} as const;

/**
 * E666: "Indisponível" sozinho não dizia SE era estadia em andamento ou data fechada pelo proprietário — para quem pede dá no
 * mesmo (não dá para pedir), então a legenda diz as duas causas e o que fazer com as outras datas.
 */
export const ROTULO_OCUPADO = "Ocupado (já reservado)";
export const ROTULO_BLOQUEADO = "Bloqueado pelo proprietário";
export const NOTA_DATAS_LIVRES = "Dias na cor clara estão livres para pedir. Os demais, ocupados ou bloqueados, não estão disponíveis; para outras datas, pergunte ao proprietário antes de pedir.";
import { clicarDia as proximaSelecao, semDatas, textoDaSelecao, type SelecaoEstadia } from "@/lib/imovel/selecao-estadia";
import { buttonClasses } from "@/components/ui/button";
import { semQuedaDeRede } from "@/lib/erro-de-rede";
import { primeiraEntradaPossivel } from "@/lib/imovel/disponivel-a-partir";

const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];
const DIAS = ["D", "S", "T", "Q", "Q", "S", "S"];

function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}
function brDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

/**
 * Calendário de disponibilidade INTERATIVO (estilo FurnishedFinder). Mostra a
 * janela livre e deixa o inquilino escolher entrada/saída (2 cliques), valida
 * contra a janela + estadia mín/máx + dias bloqueados, e solicita a reserva
 * (abre a conversa com o proprietário). Derivado dos campos do imóvel — leitura
 * + uma ação best-effort. Bloqueios do proprietário chegam via `property.blocks`
 * quando existirem (hoje []).
 * E53: a entrada/saída NÃO mora aqui — vem da página (a mesma seleção da caixa de reserva e do "Solicitar").
 */
export function AvailabilityCalendar({
  property,
  selecao,
  onSelecao,
  onDisponivelDesde,
  haReal,
  aposTitulo,
  isca = null,
}: {
  property: Property;
  selecao: SelecaoEstadia;
  onSelecao: (s: SelecaoEstadia) => void;
  /** E673: avisa a página da primeira entrada possível (o cartão de preço diz a mesma data). */
  onDisponivelDesde?: (iso: string | null) => void;
  /** E1294: há imóvel real publicado? Sem nenhum, o exemplo explica sem oferecer "Ver imóveis reais". */
  haReal: boolean;
  /** E1454 fatia 1: o que a página põe logo debaixo do título (a frase "Disponível a partir de …"). */
  aposTitulo?: ReactNode;
  /** E1454 fatia 4: sem login, os dias livres e ocupados ficam desfocados atrás de "Entrar para ver as datas". O preço total fica sempre à vista (no cartão do preço). */
  isca?: { href: string } | null;
}) {
  const user = useAuthStore((s) => s.user);
  const today = useHoje();
  const [blockDays, setBlockDays] = useState<string[]>([]);
  // E666: dos dias indisponíveis, os que são "ocupado" (reserva/contrato); o resto (fechado pelo dono, fora do período) é "bloqueado".
  const [ocupadoDias, setOcupadoDias] = useState<string[]>([]);
  // Achado 48: a leitura das datas ocupadas falhou → o calendário avisa (antes ficava todo livre, em silêncio).
  const [datasFalharam, setDatasFalharam] = useState(false);
  const [tentativaDatas, setTentativaDatas] = useState(0);
  const [datasCarregadas, setDatasCarregadas] = useState(false);
  useEffect(() => {
    // Dias fechados pelo proprietário e períodos com contrato (só as datas). [] sem backend.
    let vivo = true;
    getDatasIndisponiveis(property.id)
      .then((r) => {
        if (!vivo) return;
        setBlockDays(expandirBloqueios(r as Bloqueio[]));
        setOcupadoDias(expandirBloqueios(r.filter((x) => x.tipo === "ocupado") as Bloqueio[]));
        setDatasFalharam(false);
        setDatasCarregadas(true);
      })
      .catch(() => vivo && setDatasFalharam(true));
    return () => {
      vivo = false;
    };
  }, [property.id, tentativaDatas]);

  const checkIn = selecao.entrada || null;
  const checkOut = selecao.saida || null;
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);

  const from = property.availableFrom?.slice(0, 10) || null;
  const until = property.availableUntil?.slice(0, 10) || null;
  const bloqueados = blockDays;
  // E673: "Disponível a partir de" = a primeira entrada em que cabe a estadia mínima, olhando os períodos ocupados (contratos e
  // bloqueios, aditivos incluídos) — não só a data escolhida no cadastro. Enquanto as datas não carregam (ou se falharam), a do cadastro.
  const desde = useMemo(
    () => (datasCarregadas && !datasFalharam ? primeiraEntradaPossivel({ from, until, minDias: property.minPeriodDays, hoje: today, ocupados: bloqueados }) : null),
    [datasCarregadas, datasFalharam, from, until, property.minPeriodDays, today, bloqueados],
  );
  // Superfície 4 (H16): a data efetiva sobe para o cartão do preço (onDisponivelDesde), onde mora a única linha da data.
  useEffect(() => {
    onDisponivelDesde?.(desde);
  }, [desde, onDisponivelDesde]);

  // Anúncio de exemplo (id não-UUID, ex.: ube-001): não é reservável.
  const isDemo = !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(property.id);
  // O próprio dono não pode reservar o imóvel dele.
  const isOwner = !!user && !!property.ownerId && property.ownerId === user.id;

  // O calendário nunca começa no passado: âncora = o MAIOR entre o início do
  // anúncio e hoje. (Um `availableFrom` já vencido mostrava meses passados.)
  const anchorStr = from && today ? (from > today ? from : today) : from || today;
  // E1454 fatia 2: a época toda (até o "disponível até" ou a estadia máxima); dois meses à vista, o resto no botão.
  const meses = useMemo(
    () => (anchorStr ? mesesDaEpoca(anchorStr, { ate: property.availableUntil, maxDias: property.maxPeriodDays }) : []),
    [anchorStr, property.availableUntil, property.maxPeriodDays]
  );

  if (!anchorStr) return null;

  const fromEff = inicioEfetivo(from, today ?? anchorStr);
  const bloqSet = new Set(bloqueados);
  const ocupSet = new Set(ocupadoDias);

  // Um dia é SELECIONÁVEL se está na janela, não é passado e não está bloqueado.
  const estadoDia = (iso: string) =>
    estadoDiaCalendario(iso, { fromISO: fromEff, untilISO: until, bloqueados: bloqSet, hojeISO: today });
  const selecionavel = (iso: string) => estadoDia(iso) === "disponivel";

  function clicarDia(iso: string) {
    setErroEnvio(null);
    setEnviado(false);
    // 1º clique (ou reinício) = entrada; 2º = saída se for depois, senão vira a nova entrada (regra em selecao-estadia).
    onSelecao(proximaSelecao(selecao, iso));
  }

  const reserva =
    checkIn && checkOut
      ? validarReserva({
          checkIn,
          checkOut,
          fromISO: fromEff,
          untilISO: until,
          minDias: property.minPeriodDays,
          maxDias: property.maxPeriodDays,
          bloqueados,
        })
      : null;

  async function reservar() {
    if (!checkIn || !checkOut || !reserva?.ok) return;
    setEnviando(true);
    setErroEnvio(null);
    const r = await semQuedaDeRede(solicitarReserva(property.id, checkIn, checkOut));
    setEnviando(false);
    if (r.ok) setEnviado(true);
    else setErroEnvio(r.error ?? "Não foi possível enviar as datas.");
  }

  // E1454 fatia 2: um mês do calendário (os dois à vista e os da época toda usam o mesmo desenho).
  const desenharMes = (mes: MesRef) => {
      const y = mes.year;
      const m = mes.month;
      const primeiroDiaSemana = new Date(y, m, 1).getDay();
      const diasNoMes = new Date(y, m + 1, 0).getDate();
      const celulas: (number | null)[] = [
        ...Array(primeiroDiaSemana).fill(null),
        ...Array.from({ length: diasNoMes }, (_, i) => i + 1),
      ];
      return (
        <div key={`${y}-${m}`} className="rounded-xl border border-sage-200 p-3">
          {/* E310: mês minúsculo, como se escreve em português ("novembro de 2026"). */}
          <p className="mb-2 text-center text-sm font-semibold text-ink">
            {MESES[m]} de {y}
          </p>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-muted">
            {DIAS.map((d, i) => (
              <span key={i}>{d}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {celulas.map((dia, i) => {
              if (dia === null) return <span key={i} />;
              const iso = ymd(new Date(y, m, dia));
              const estado = estadoDia(iso);
              const podeSelecionar = estado === "disponivel";
              const isHoje = today === iso;
              const isIn = checkIn === iso;
              const isOut = checkOut === iso;
              const noIntervalo =
                checkIn && checkOut && iso > checkIn && iso < checkOut;
              return (
                <button
                  key={i}
                  type="button"
                  disabled={!podeSelecionar}
                  onClick={() => clicarDia(iso)}
                  aria-label={`${dia} de ${MESES[m]}${estado === "indisponivel" ? (ocupSet.has(iso) ? " (ocupado: já reservado)" : " (bloqueado pelo proprietário)") : ""}`}
                  data-estado-dia={estado}
                  data-tipo-dia={estado === "indisponivel" ? (ocupSet.has(iso) ? "ocupado" : "bloqueado") : undefined}
                  data-dia={iso}
                  className={cn(
                    "grid aspect-square place-items-center rounded-lg text-xs transition-colors",
                    estado === "passado" && "cursor-not-allowed text-muted/40",
                    estado === "indisponivel" && cn("cursor-not-allowed text-muted line-through", ocupSet.has(iso) ? COR_DIA.ocupado : COR_DIA.bloqueado),
                    podeSelecionar && "text-forest hover:bg-sage-200",
                    podeSelecionar && !isIn && !isOut && !noIntervalo && cn(COR_DIA.disponivel, "font-medium"),
                    noIntervalo && "bg-sage-200 font-medium",
                    (isIn || isOut) && "bg-forest font-semibold text-white",
                    isHoje && !isIn && !isOut && "ring-2 ring-champagne"
                  )}
                >
                  {dia}
                </button>
              );
            })}
          </div>
        </div>
      );
  };

  return (
    <section aria-labelledby="disp-title">
      <h2 id="disp-title" className="flex items-center gap-2 font-title text-2xl font-semibold text-ink">
        <CalendarDays className="h-6 w-6 text-forest" /> Disponibilidade
      </h2>
      {aposTitulo}
      <p className="mt-2 text-ink/90">
        {from ? (
          <>
            {/* Superfície 4 (H16, decisão de 07/12): a data de entrada mora no cartão do preço — aqui não se repete. */}
            {until && (
              <>
                Livre até <strong>{brDate(until)}</strong>.{" "}
              </>
            )}
            Estadia de{" "}
            <strong>{estadiaLabel(property.minPeriodDays, property.maxPeriodDays)}</strong>.
          </>
        ) : (
          <>
            Disponível — escolha as datas abaixo. Estadia de{" "}
            <strong>{estadiaLabel(property.minPeriodDays, property.maxPeriodDays)}</strong>.
          </>
        )}
      </p>
      <p className="mt-1 text-sm text-muted">
        Toque na <strong>entrada</strong> e depois na <strong>saída</strong> para escolher o
        período e enviá-lo ao proprietário.
      </p>

      {datasFalharam && (
        <div role="alert" className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-ink" data-testid="calendario-datas-falha">
          Não foi possível conferir as datas já ocupadas agora. O proprietário confirma as datas antes de aceitar.{" "}
          <button type="button" className="font-semibold text-forest underline underline-offset-2" onClick={() => setTentativaDatas((n) => n + 1)} data-testid="calendario-datas-tentar">
            Tentar de novo
          </button>
        </div>
      )}

      {/* E1454 fatia 2 (mockup aprovado): dois meses à vista; "Ver mais meses" abre a época toda ali mesmo. */}
      {isca ? (
        <BarreiraLogin
          href={isca.href}
          titulo="Entrar para ver as datas"
          resumo={TEXTOS_ISCA.calendario}
          testid="barreira-calendario"
        >
          <div className="mt-4 grid gap-4 sm:grid-cols-2">{meses.slice(0, MESES_A_VISTA).map(desenharMes)}</div>
        </BarreiraLogin>
      ) : (
        <div className="mt-4 grid gap-4 sm:grid-cols-2">{meses.slice(0, MESES_A_VISTA).map(desenharMes)}</div>
      )}
      {!isca && meses.length > MESES_A_VISTA && (
        <AbreFecha
          className="mt-2"
          titulo="Ver mais meses"
          resumo="O calendário abre a época toda. Dois meses ficam à vista."
          testidBotao="calendario-mais-meses"
        >
          <div className="grid gap-4 sm:grid-cols-2">{meses.slice(MESES_A_VISTA).map(desenharMes)}</div>
        </AbreFecha>
      )}

      {/* E527 (D13): amostras com a cor dos dias (COR_DIA) e sem risco na palavra "Indisponível". */}
      <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-muted" data-testid="calendario-legenda">
        <span className="inline-flex items-center gap-2">
          <span className={cn("h-3 w-3 rounded-lg ring-1 ring-sage-200", COR_DIA.disponivel)} aria-hidden /> Disponível
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-lg bg-forest" /> Selecionado
        </span>
        <span className="inline-flex items-center gap-2">
          <span className={cn("h-3 w-3 rounded-lg", COR_DIA.ocupado)} aria-hidden /> {ROTULO_OCUPADO}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className={cn("h-3 w-3 rounded-lg", COR_DIA.bloqueado)} aria-hidden /> {ROTULO_BLOQUEADO}
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="h-3 w-3 rounded-lg ring-2 ring-champagne" /> Hoje
        </span>
      </div>
      {/* E666: a pergunta "as datas estão livres?" aparecia mesmo com o calendário à vista — a legenda agora responde. */}
      <p className="mt-2 text-xs text-muted" data-testid="calendario-resposta-livres">
        {NOTA_DATAS_LIVRES}
      </p>

      {/* Resumo da seleção + solicitar reserva */}
      {checkIn && (
        <div className="mt-4 rounded-xl border border-sage-200 bg-surface-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-sm">
              <p className="font-medium text-ink" data-testid="calendario-selecao">
                {checkOut ? (
                  <>
                    {brDate(checkIn)} → {brDate(checkOut)}
                    {reserva && (
                      <span className="ml-2 text-muted">
                        · {reserva.dias} {reserva.dias === 1 ? "dia" : "dias"}
                      </span>
                    )}
                  </>
                ) : (
                  // E816: o estado inicial não simula escolha — a entrada que veio da busca diz de onde veio.
                  <>{textoDaSelecao(selecao)}</>
                )}
              </p>
              {!checkOut && selecao.entradaDaBusca && (
                <button type="button" className="mt-1 text-xs font-semibold text-forest underline underline-offset-2" onClick={() => onSelecao(semDatas(selecao))} data-testid="calendario-limpar-data-busca">
                  Limpar a data
                </button>
              )}
              {reserva && !reserva.ok && (
                <p className="mt-1 flex items-center gap-2 text-xs text-amber-700">
                  <CircleAlert className="h-3.5 w-3.5" /> {reserva.motivo}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                onSelecao({ ...selecao, entrada: "", saida: "" });
                setEnviado(false);
                setErroEnvio(null);
              }}
              className="text-xs font-medium text-muted underline hover:text-ink"
            >
              Limpar
            </button>
          </div>

          {enviado ? (
            <p className="mt-3 flex items-center gap-2 rounded-lg bg-sage-100 px-3 py-2 text-sm text-forest">
              <Check className="h-4 w-4" /> Solicitação enviada! Continue a conversa em{" "}
              <Link href="/dashboard/mensagens" className="font-medium underline">
                Mensagens
              </Link>
              .
            </p>
          ) : isDemo ? (
            // E713: sem aviso morto — as datas servem só para simular o valor; a saída é a mesma do cartão de preço (E694).
            <div className="mt-3 rounded-lg bg-sage-100 px-3 py-3 text-sm text-ink" data-testid="calendario-exemplo">
              <p className="flex items-start gap-2 text-forest">
                <CircleAlert className="mt-1 h-4 w-4 shrink-0" /> Anúncio de exemplo: as datas servem só para simular o valor; aqui não dá para pedir.
              </p>
              {/* E1294: a saída só existe com imóvel real publicado. */}
              {haReal && (
                <Link href="/buscar" className={buttonClasses({ variant: "secondary", size: "sm", className: "mt-3" })} data-testid="calendario-exemplo-ver-reais">
                  Ver imóveis reais
                </Link>
              )}
            </div>
          ) : isOwner ? (
            <p className="mt-3 flex flex-wrap items-center gap-2 rounded-lg bg-sage-100 px-3 py-2 text-sm text-forest">
              <CircleAlert className="h-4 w-4 shrink-0" /> Este é o seu imóvel — você não pode
              solicitá-lo.
              <Link href="/dashboard/imoveis" className="font-medium underline">
                Gerenciar em Meus imóveis
              </Link>
            </p>
          ) : (
            <div className="mt-3">
              {!user ? (
                <Link
                  href={`/auth?redirect=/imoveis/${property.id}`}
                  className={buttonClasses({ variant: "secondary", size: "sm" })}
                >
                  Entrar para enviar as datas
                </Link>
              ) : (
                <button
                  type="button"
                  onClick={reservar}
                  disabled={!reserva?.ok || enviando}
                  // Prompt 41: o primário da página é o "Solicitar"; enviar as datas é ação de apoio (secundário).
                  className={buttonClasses({ variant: "secondary", size: "sm" })}
                >
                  {enviando ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" /> : null}
                  Enviar as datas ao proprietário
                </button>
              )}
              {erroEnvio && <p className="mt-2 text-sm text-red-600">{erroEnvio}</p>}
              <p className="mt-2 text-xs text-muted">
                O envio abre a conversa com o proprietário — o pagamento é combinado
                direto com ele. A plataforma não retém valores.
              </p>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
