"use client";

import { useEffect, useMemo, useState } from "react";
import { useHoje } from "@/lib/use-client-state";
import Link from "@/components/ui/link";
import { CalendarDays, Loader2, Trash2, Ban } from "lucide-react";
import { Avatar } from "@/components/ui/avatar";
import { segmentosDaPilula, rotuloPilula } from "@/lib/calendario-estadias";
import type { EstadiaCalendario } from "@/lib/data/estadias-calendario";
// E611: leituras por GET — fora da fila das Server Actions (o calendário não espera o autosave).
import { lerBlocos, lerEstadias } from "@/lib/calendario/leitura-cliente";
import {
  mesesCalendario,
  expandirBloqueios,
  type Bloqueio,
} from "@/lib/availability";
import { addBlock, removeBlock, type BlocoDatas } from "@/lib/data/blocks-actions";
import { cn } from "@/lib/utils";
import { SkeletonLinhas } from "@/components/ui/skeleton";
import { CalendarioMes, LegendaCalendario } from "@/components/calendario/calendario-mes";
import { diasDoIntervalo, type MarcaDia } from "@/lib/calendario/grade";
import { ImportarCalendario } from "@/components/property/importar-calendario";
import { ExportarCalendario } from "@/components/property/exportar-calendario";
import { ConfirmarNaPagina } from "@/components/ui/confirmar-na-pagina";
import { semQuedaDeRede } from "@/lib/erro-de-rede";

function brDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  return d && m && y ? `${d}/${m}/${y}` : iso;
}

/**
 * Editor de DATAS BLOQUEADAS (lado do proprietário). O dono seleciona um período
 * (2 cliques) e bloqueia; os dias já bloqueados ficam marcados. Os bloqueios são
 * lidos pelo calendário público (dias indisponíveis) e pela validação de reserva.
 */
/** E666: no calendário do dono "Estadia" é "Ocupado" e "Bloqueado" diz de quem é (as mesmas palavras da página pública). */
const ROTULOS_DONO = { periodo: "Ocupado (estadia com contrato)", bloqueado: "Bloqueado por você ou de outro site" } as const;

export function BlockCalendar({ propertyId }: { propertyId: string }) {
  const today = useHoje();
  const [blocks, setBlocks] = useState<BlocoDatas[]>([]);
  // Estadias com contrato (pílulas com o morador). Falha aqui não derruba o calendário: fica só com os bloqueios.
  const [estadias, setEstadias] = useState<EstadiaCalendario[]>([]);
  const [sel, setSel] = useState<{ ini: string | null; fim: string | null }>({
    ini: null,
    fim: null,
  });
  const [busy, setBusy] = useState(false);
  // E138: tocar num dia bloqueado abre as opções DESTE bloqueio (desbloquear), em vez de começar uma seleção.
  const [diaBloqueado, setDiaBloqueado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  // Carregamento das datas: o indicador SEMPRE some (sucesso ou falha); falha vira aviso com "Tentar de novo".
  const [carregando, setCarregando] = useState(true);
  const [falhou, setFalhou] = useState(false);
  // Achado nº 20: falha ao ler as estadias não vira "sem estadias" (dias ocupados apareceriam livres).
  const [estadiasFalhou, setEstadiasFalhou] = useState(false);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let vivo = true;
    lerBlocos(propertyId)
      .then((b) => {
        if (vivo) setBlocks(b);
      })
      .catch(() => {
        if (vivo) setFalhou(true);
      })
      .finally(() => {
        if (vivo) setCarregando(false);
      });
    lerEstadias(propertyId)
      .then((e) => {
        if (vivo) setEstadias(e);
      })
      .catch(() => {
        if (vivo) setEstadiasFalhou(true);
      });
    return () => {
      vivo = false;
    };
  }, [propertyId, tentativa]);

  function recarregar() {
    setFalhou(false);
    setEstadiasFalhou(false);
    setCarregando(true);
    setTentativa((n) => n + 1);
  }

  const anchor = today;
  const meses = useMemo(() => (anchor ? mesesCalendario(anchor, 3) : []), [anchor]);
  const diasBloqueados = useMemo(
    () => new Set(expandirBloqueios(blocks as Bloqueio[])),
    [blocks]
  );

  // Marcas da grade única (Prompt 43): bloqueio, período selecionado (início e fim em destaque).
  const marcasDoMes: Record<string, MarcaDia[]> = {};
  for (const d of diasBloqueados) marcasDoMes[d] = ["bloqueado"];
  // E666: cada dia de estadia com contrato é "Ocupado" (verde-pálido), distinto do "Bloqueado" (vermelho) que o dono fechou.
  for (const e of estadias) for (const d of diasDoIntervalo(e.inicio.slice(0, 10), e.fim.slice(0, 10))) marcasDoMes[d] = [...(marcasDoMes[d] ?? []), "periodo"];
  // E138: o período escolhido (ainda não bloqueado) é "Selecionado" — "periodo" é a marca da ESTADIA (verde-pálido).
  if (sel.ini && sel.fim) for (const d of diasDoIntervalo(sel.ini, sel.fim)) marcasDoMes[d] = ["selecionado", ...(marcasDoMes[d] ?? [])];
  for (const d of [sel.ini, sel.fim]) if (d) marcasDoMes[d] = ["selecionado", ...(marcasDoMes[d] ?? [])];

  if (!anchor) return null;

  function clicar(iso: string) {
    setErro(null);
    if (diasBloqueados.has(iso)) {
      setSel({ ini: null, fim: null });
      setDiaBloqueado(iso);
      return;
    }
    setDiaBloqueado(null);
    if (!sel.ini || sel.fim) {
      setSel({ ini: iso, fim: null });
    } else if (iso >= sel.ini) {
      setSel({ ini: sel.ini, fim: iso });
    } else {
      setSel({ ini: iso, fim: null });
    }
  }

  async function bloquear() {
    if (!sel.ini) return;
    const fim = sel.fim ?? sel.ini;
    setBusy(true);
    setErro(null);
    const r = await semQuedaDeRede(addBlock(propertyId, sel.ini, fim));
    if (r.ok) {
      // Atualiza otimista (demo) ou recarrega (real).
      // O bloqueio já foi gravado; sem conexão na releitura, fica a atualização otimista.
      const novo = await lerBlocos(propertyId).catch(() => []);
      setBlocks(
        novo.length
          ? novo
          : [...blocks, { id: r.id ?? `tmp-${sel.ini}-${fim}`, inicio: sel.ini, fim }]
      );
      setSel({ ini: null, fim: null });
    } else {
      setErro(r.error ?? "Não foi possível bloquear.");
    }
    setBusy(false);
  }

  async function remover(id: string) {
    setBusy(true);
    const r = await semQuedaDeRede(removeBlock(id));
    if (r.ok) {
      setBlocks((b) => b.filter((x) => x.id !== id));
      setDiaBloqueado(null);
    }
    else setErro(r.error ?? "Não foi possível remover.");
    setBusy(false);
  }

  return (
    <div>
      {/* E154: parágrafo único (o flex quebrava o texto em colunas entrelaçadas no celular). */}
      <p className="mb-3 text-sm text-muted" data-testid="calendario-instrucao">
        <CalendarDays className="mr-1 inline h-4 w-4 align-[-3px] text-sage" aria-hidden />
        Toque no início e no fim de um período para <strong>bloquear</strong>. O imóvel fica indisponível nessas datas na busca
        e nos pedidos. Toque num dia bloqueado para desbloquear.
      </p>

      {carregando && (
        <div className="mb-3">
          <SkeletonLinhas linhas={2} testid="bloqueios-carregando" />
        </div>
      )}
      {falhou && !carregando && (
        <p role="alert" data-testid="bloqueios-erro" className="mb-3 text-sm text-red-600">
          Não foi possível carregar as datas bloqueadas.{" "}
          <button type="button" onClick={recarregar} className="font-medium underline">
            Tentar de novo
          </button>
        </p>
      )}

      {estadiasFalhou && !carregando && (
        <p role="alert" data-testid="estadias-calendario-erro" className="mb-3 text-sm text-red-600">
          Não foi possível carregar as estadias deste imóvel: os dias ocupados podem não aparecer.{" "}
          <button type="button" onClick={recarregar} className="font-medium underline">
            Tentar de novo
          </button>
        </p>
      )}

      {estadias.length > 0 && (
        <p className="mb-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
          <span className="inline-flex items-center gap-2">
            <span className="h-2.5 w-4 rounded-full bg-forest/90" aria-hidden /> Barra verde: estadia com contrato (toque para abrir)
          </span>
        </p>
      )}

      <LegendaCalendario marcas={["periodo", "bloqueado", "selecionado", "hoje"]} rotulos={ROTULOS_DONO} />
      {/* E666: o que o visitante vê como "Ocupado" e como "Bloqueado pelo proprietário" na página pública. */}
      <p className="-mt-1 mb-3 text-xs text-muted" data-testid="calendario-legenda-explicacao">
        Ocupado: estadia com contrato. Bloqueado: dia que você fechou (ou que veio do calendário de outro site).
      </p>
      {diaBloqueado &&
        (() => {
          const b = blocks.find((x) => x.inicio.slice(0, 10) <= diaBloqueado && x.fim.slice(0, 10) >= diaBloqueado);
          if (!b) return null;
          return (
            <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-red-300 bg-white p-3 text-sm" data-testid="dia-bloqueado-opcoes">
              <span className="text-ink">
                <strong>Bloqueado</strong> {b.fim !== b.inicio ? `de ${brDate(b.inicio)} a ${brDate(b.fim)}` : `em ${brDate(b.inicio)}`}
              </span>
              {b.origem === "importado" ? (
                <span className="text-xs text-muted">Veio do calendário de outro site (sai daqui quando sair de lá).</span>
              ) : (
                <ConfirmarNaPagina
                  aviso={b.fim !== b.inicio ? `Desbloquear de ${brDate(b.inicio)} a ${brDate(b.fim)}?` : `Desbloquear ${brDate(b.inicio)}?`}
                  confirmar="Desbloquear"
                  onConfirmar={() => remover(b.id)}
                  size="sm"
                  testid="calendario-desbloquear"
                >
                  Desbloquear
                </ConfirmarNaPagina>
              )}
              <button type="button" onClick={() => setDiaBloqueado(null)} className="min-h-11 text-xs font-medium text-muted underline">
                Fechar
              </button>
            </div>
          );
        })()}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" data-testid="calendario-dono-grade">
        {meses.map(({ year: y, month: m }) => (
          <CalendarioMes
            key={`${y}-${m}`}
            tipo="disponibilidade"
            ano={y}
            mes={m}
            hoje={today}
            marcas={marcasDoMes}
            rotulos={ROTULOS_DONO}
            desabilitado={(iso) => (today ? iso < today : false)}
            onDia={clicar}
            sobreposicao={estadias.flatMap((e) =>
              segmentosDaPilula(e.inicio, e.fim, y, m).map((seg) => (
                <Link
                  key={`${e.contratoId}-${seg.semana}`}
                  href="/dashboard/contratos"
                  data-testid="pilula-estadia"
                  aria-label={rotuloPilula(e.nome, e.inicio, e.fim)}
                  style={{
                    gridRow: seg.semana + 1,
                    gridColumn: `${seg.colIni + 1} / ${seg.colFim + 2}`,
                  }}
                  className={cn(
                    "z-10 flex min-w-0 items-center gap-1 self-end overflow-hidden bg-forest/90 px-1 py-1 text-xs font-semibold text-white",
                    seg.continuaAntes ? "rounded-l-none" : "rounded-l-full",
                    seg.continuaDepois ? "rounded-r-none" : "rounded-r-full"
                  )}
                >
                  {seg.abreAqui && <Avatar name={e.nome} size={16} photoUrl={e.fotoUrl ?? undefined} />}
                  {seg.abreAqui && <span className="min-w-0 truncate">{e.nome}</span>}
                </Link>
              ))
            )}
          />
        ))}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-3">
        {sel.ini && (
          <span className="text-sm text-ink">
            Período: <strong>{brDate(sel.ini)}</strong>
            {sel.fim && (
              <>
                {" "}→ <strong>{brDate(sel.fim)}</strong>
              </>
            )}
          </span>
        )}
        <button
          type="button"
          onClick={bloquear}
          disabled={!sel.ini || busy}
          className={cn(
            "inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
            sel.ini && !busy
              ? "bg-ink text-white hover:bg-ink/90"
              : "cursor-not-allowed bg-surface-2 text-muted"
          )}
        >
          {busy ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" /> : <Ban className="h-4 w-4" />}
          Bloquear período
        </button>
        {sel.ini && (
          <button
            type="button"
            onClick={() => setSel({ ini: null, fim: null })}
            className="text-xs font-medium text-muted underline hover:text-ink"
          >
            Cancelar
          </button>
        )}
      </div>
      {erro && <p className="mt-2 text-sm text-red-600">{erro}</p>}

      <ImportarCalendario propertyId={propertyId} onMudou={recarregar} />
      {/* E44: o par da importação — o link .ics para o Airbnb/Booking bloquear as datas daqui. */}
      <ExportarCalendario propertyId={propertyId} />
      {/* AGENDA-A: do calendário do imóvel para a Agenda (estadias, visitas e bloqueios de todos os imóveis). */}
      <Link href={`/dashboard/agenda?imovel=${propertyId}`} className="mt-2 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline" data-testid="calendario-ver-agenda">
        Ver na Agenda
      </Link>

      {/* Lista dos bloqueios */}
      {blocks.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-sm font-medium text-ink">Datas bloqueadas</p>
          <ul className="space-y-2">
            {/* E137: o mesmo período nunca aparece duas vezes (bloqueios antigos duplicados são mostrados uma vez). */}
            {blocks.filter((b, i, todos) => todos.findIndex((x) => x.inicio === b.inicio && x.fim === b.fim && (x.origem ?? "manual") === (b.origem ?? "manual")) === i).map((b) => (
              <li
                key={b.id}
                className="flex items-center justify-between rounded-lg border border-sage-200 px-3 py-2 text-sm"
                data-testid="bloqueio-item"
                data-origem={b.origem ?? "manual"}
                data-inicio={b.inicio}
              >
                <span className="inline-flex items-center gap-2 text-ink">
                  <Ban className="h-4 w-4 text-red-500" />
                  {brDate(b.inicio)}
                  {b.fim !== b.inicio && <> → {brDate(b.fim)}</>}
                </span>
                {b.origem === "importado" ? (
                  // Prompt 53: vem do calendário de outro site; sai daqui quando sair de lá (ou ao remover o link).
                  <span className="text-xs text-muted" data-testid="bloqueio-importado">Importado</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => remover(b.id)}
                    disabled={busy}
                    className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" /> Remover
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
