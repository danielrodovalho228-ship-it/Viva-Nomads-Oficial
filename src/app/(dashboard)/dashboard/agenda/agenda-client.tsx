"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { AVISO_LINK_NA_AGENDA, estaSemana, precisaDeDecisao } from "@/lib/ferramentas/dia-a-dia";
import { BedDouble, CalendarDays, ChevronLeft, ChevronRight, List, LogIn, LogOut, Lock, MapPin, Video } from "lucide-react";
import { Panel } from "@/components/dashboard/primitives";
import { Avatar } from "@/components/ui/avatar";
import { ExportarCalendario } from "@/components/property/exportar-calendario";
import {
  ROTULO_TIPO_AGENDA,
  textoDiaSemAgenda,
  agruparPorDia,
  diaBrasilia,
  diasEmEstadia,
  filtrarPorImovel,
  gradeDoMes,
  horaBrasilia,
  moverMes,
  type ItemAgenda,
} from "@/lib/agenda";
import { STATUS_VISITA_ROTULO, type StatusVisita } from "@/lib/visitas-video";
import { ROTULO_VISITA_NA_AGENDA } from "@/lib/vistoria/visitas-confirmadas";
import { cn } from "@/lib/utils";

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEMANA = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
const ocupado = "border-blue-200 bg-blue-50";
const PONTO: Record<ItemAgenda["tipo"], string> = { visita: "bg-emerald-500", entrada: "bg-blue-500", saida: "bg-amber-500", bloqueio: "bg-slate-400" };

// Pista 4, ronda 7 (tela 6 do mockup): verde nas visitas e vistorias, azul nos dias ocupados (a estadia, da entrada à
// saída) e um ponto vermelho no que precisa da decisão do proprietário (a visita pedida).
const TOM: Record<ItemAgenda["tipo"], string> = {
  visita: "bg-emerald-100 text-emerald-800",
  entrada: "bg-blue-100 text-blue-800",
  saida: "bg-amber-100 text-amber-900",
  bloqueio: "bg-slate-200 text-muted",
};

function Icone({ i }: { i: ItemAgenda }) {
  const C = i.tipo === "visita" ? (i.modalidade === "presencial" ? MapPin : Video) : i.tipo === "entrada" ? LogIn : i.tipo === "saida" ? LogOut : Lock;
  return <C className="h-3.5 w-3.5 shrink-0" aria-hidden />;
}

function rotulo(i: ItemAgenda): string {
  if (i.tipo !== "visita") return ROTULO_TIPO_AGENDA[i.tipo];
  // E1174: a visita de avaliação tem o rótulo que o avaliador lê na Agenda dele.
  if (i.avaliacao) return ROTULO_VISITA_NA_AGENDA;
  const st = i.status && i.status in STATUS_VISITA_ROTULO ? STATUS_VISITA_ROTULO[i.status as StatusVisita] : "";
  return `Visita ${i.modalidade === "presencial" ? "presencial" : "por vídeo"}${st ? ` · ${st}` : ""}`;
}

function dataLonga(dia: string): string {
  const [a, m, d] = dia.split("-").map(Number);
  const sem = SEMANA[new Date(Date.UTC(a, m - 1, d)).getUTCDay()];
  return `${sem}, ${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`;
}

function Linha({ i }: { i: ItemAgenda }) {
  const hora = horaBrasilia(i.quando);
  const conteudo = (
    <div className="flex min-w-0 items-center gap-3">
      {i.pessoa ? (
        <Avatar name={i.pessoa.nome} size={32} photoUrl={i.pessoa.fotoUrl ?? undefined} />
      ) : (
        <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-full", TOM[i.tipo])}>
          <Icone i={i} />
        </span>
      )}
      <div className="min-w-0">
        <p className="truncate text-sm font-medium text-ink">
          {hora && <span className="mr-2 tabular-nums">{hora}</span>}
          {rotulo(i)}
        </p>
        <p className="truncate text-xs text-muted">
          {i.imovel}
          {i.tipo !== "bloqueio" && !i.avaliacao && (
            <>
              {" · "}
              <span data-testid="agenda-item-pessoa">{i.pessoa ? i.pessoa.nome : "Interessado(a)"}</span>
            </>
          )}
          {i.tipo === "bloqueio" && i.ate && i.ate !== i.quando && ` · até ${i.ate.slice(8, 10)}/${i.ate.slice(5, 7)}`}
        </p>
      </div>
    </div>
  );
  return (
    <li data-testid="agenda-item" data-tipo={i.tipo} data-id={i.id} data-avaliacao={i.avaliacao ? "1" : undefined}>
      {i.href ? (
        <Link href={i.href} className="block rounded-lg px-2 py-2 hover:bg-surface-2">
          {conteudo}
        </Link>
      ) : (
        <div className="px-2 py-2">{conteudo}</div>
      )}
    </li>
  );
}

export function AgendaClient({ itens, imoveis, hojeISO, imovelInicial = "" }: { itens: ItemAgenda[]; imoveis: { id: string; titulo: string }[]; hojeISO: string; imovelInicial?: string }) {
  const hoje = diaBrasilia(hojeISO) ?? hojeISO.slice(0, 10);
  const [vista, setVista] = useState<"mes" | "lista">("mes");
  // E1471, fatia 3: com um imóvel só, ele já vem escolhido — o cartão do calendário (e o aviso do link novo) aparece direto.
  const [imovel, setImovel] = useState<string>(imoveis.some((p) => p.id === imovelInicial) ? imovelInicial : imoveis.length === 1 ? imoveis[0].id : "");
  const [cursor, setCursor] = useState({ ano: Number(hoje.slice(0, 4)), mes: Number(hoje.slice(5, 7)) });
  const [diaAberto, setDiaAberto] = useState<string>(hoje);

  const porDia = useMemo(() => agruparPorDia(filtrarPorImovel(itens, imovel || null)), [itens, imovel]);
  // AGENDA-A: a estadia pinta TODOS os dias do período (entrada → saída), não só as pontas.
  const emEstadia = useMemo(() => diasEmEstadia(filtrarPorImovel(itens, imovel || null)), [itens, imovel]);
  const semanas = gradeDoMes(cursor.ano, cursor.mes);
  const prefixoMes = `${cursor.ano}-${String(cursor.mes).padStart(2, "0")}`;
  const proximos = [...porDia.entries()].filter(([d]) => d >= hoje);
  const semana = useMemo(() => estaSemana(filtrarPorImovel(itens, imovel || null), hoje), [itens, imovel, hoje]);

  return (
    <div className="space-y-4" data-testid="agenda">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-sage-200 bg-white p-1" role="tablist" aria-label="Vista da agenda">
          <button
            type="button"
            role="tab"
            aria-selected={vista === "mes"}
            onClick={() => setVista("mes")}
            data-testid="agenda-vista-mes"
            className={cn("inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm", vista === "mes" ? "bg-forest text-white" : "text-ink")}
          >
            <CalendarDays className="h-4 w-4" /> Mês
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={vista === "lista"}
            onClick={() => setVista("lista")}
            data-testid="agenda-vista-lista"
            className={cn("inline-flex items-center gap-2 rounded-full px-3 py-2 text-sm", vista === "lista" ? "bg-forest text-white" : "text-ink")}
          >
            <List className="h-4 w-4" /> Lista
          </button>
        </div>
        <label className="flex min-w-0 items-center gap-2 text-sm text-muted">
          Imóvel
          <select
            value={imovel}
            onChange={(e) => setImovel(e.target.value)}
            data-testid="agenda-filtro-imovel"
            className="min-w-0 max-w-[14rem] rounded-lg border border-sage-200 bg-white px-2 py-2 text-sm text-ink"
          >
            <option value="">Todos os imóveis</option>
            {imoveis.map((p) => (
              <option key={p.id} value={p.id}>
                {p.titulo}
              </option>
            ))}
          </select>
        </label>
      </div>

      {vista === "mes" ? (
        <Panel>
          <div className="mb-3 flex items-center justify-between">
            <button type="button" aria-label="Mês anterior" data-testid="agenda-anterior" onClick={() => setCursor(moverMes(cursor.ano, cursor.mes, -1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface-2">
              <ChevronLeft className="h-5 w-5" />
            </button>
            {/* E310 (devolução 01/11): em português o mês é minúsculo ("novembro de 2026") — sem maiúscula de CSS. */}
            <h2 className="font-title text-base font-semibold text-ink" data-testid="agenda-mes-titulo">
              {MESES[cursor.mes - 1]} de {cursor.ano}
            </h2>
            <button type="button" aria-label="Próximo mês" data-testid="agenda-proximo" onClick={() => setCursor(moverMes(cursor.ano, cursor.mes, 1))} className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface-2">
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
          <ul className="mb-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" data-testid="agenda-legenda">
            <li className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" aria-hidden /> Visitas e vistorias
            </li>
            <li className="flex items-center gap-2">
              <span className="h-2.5 w-2.5 rounded-lg border border-blue-200 bg-blue-50" aria-hidden /> Dias ocupados
            </li>
            <li className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-red-500" aria-hidden /> Precisa da sua decisão
            </li>
          </ul>
          <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-muted">
            {SEMANA.map((s) => (
              <span key={s}>{s}</span>
            ))}
          </div>
          <div className="mt-1 grid grid-cols-7 gap-1">
            {semanas.flat().map(({ dia, doMes }) => {
              const doDia = porDia.get(dia) ?? [];
              const estadia = emEstadia.get(dia) ?? [];
              return (
                <button
                  key={dia}
                  type="button"
                  onClick={() => setDiaAberto(dia)}
                  data-testid={`agenda-dia-${dia}`}
                  data-qtd={doDia.length}
                  data-estadia={estadia.length || undefined}
                  aria-label={`${dataLonga(dia)}: ${doDia.length} ${doDia.length === 1 ? "item" : "itens"}${estadia.length ? " · em estadia" : ""}${doDia.some(precisaDeDecisao) ? " · precisa da sua decisão" : ""}`}
                  className={cn(
                    "min-h-14 min-w-0 rounded-lg border p-1 text-left align-top sm:min-h-24",
                    doMes ? (estadia.length ? ocupado : "border-sage-200 bg-white") : "border-transparent bg-surface-2 text-muted",
                    dia === diaAberto && "ring-2 ring-forest",
                  )}
                >
                  <span className="flex items-center justify-between gap-1">
                    <span className={cn("block text-xs font-semibold", dia === hoje && "text-forest underline")}>{Number(dia.slice(8, 10))}</span>
                    {doDia.some(precisaDeDecisao) && <span className="h-2 w-2 shrink-0 rounded-full bg-red-500" data-testid="agenda-dia-decisao" aria-hidden />}
                  </span>
                  {/* Celular: pontos coloridos; computador: até 3 linhas curtas. */}
                  <span className="mt-1 flex flex-wrap gap-1 sm:hidden">
                    {doDia.slice(0, 4).map((i) => (
                      <span key={i.id} className={cn("h-1.5 w-1.5 rounded-full", PONTO[i.tipo])} />
                    ))}
                  </span>
                  <span className="mt-1 hidden space-y-1 sm:block">
                    {doDia.slice(0, 3).map((i) => (
                      <span key={i.id} className={cn("flex min-w-0 items-center gap-1 truncate rounded-lg px-1 py-1 text-[11px]", TOM[i.tipo])}>
                        <Icone i={i} />
                        <span className="truncate">{horaBrasilia(i.quando) ?? ROTULO_TIPO_AGENDA[i.tipo]}</span>
                      </span>
                    ))}
                    {doDia.length > 3 && <span className="block text-[11px] text-muted">+{doDia.length - 3}</span>}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="mt-4 border-t border-sage-200 pt-3" data-testid="agenda-dia-aberto">
            <h3 className="text-sm font-semibold text-ink">{dataLonga(diaAberto)}</h3>
            {/* AGENDA-A: nos dias do meio da estadia (sem entrada nem saída), a estadia aparece por nome. */}
            {(emEstadia.get(diaAberto) ?? [])
              .filter((e) => !e.ponta)
              .map((e) => (
                <p key={e.contrato} className="mt-1 flex items-center gap-2 text-sm text-ink" data-testid="agenda-estadia-andamento">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-blue-100 text-blue-800">
                    <BedDouble className="h-3.5 w-3.5" aria-hidden />
                  </span>
                  Estadia em andamento · {e.imovel}
                </p>
              ))}
            {(porDia.get(diaAberto) ?? []).length === 0 && !(emEstadia.get(diaAberto) ?? []).length ? (
              <p className="mt-1 text-sm text-muted" data-testid="agenda-dia-vazio">{textoDiaSemAgenda(imoveis.find((p) => p.id === imovel)?.titulo)}</p>
            ) : (
              <ul className="mt-1 divide-y divide-sage-100">
                {(porDia.get(diaAberto) ?? []).map((i) => (
                  <Linha key={i.id} i={i} />
                ))}
              </ul>
            )}
          </div>
          {!diaAberto.startsWith(prefixoMes) && <p className="sr-only">O dia aberto é de outro mês.</p>}
        </Panel>
      ) : (
        <Panel>
          {proximos.length === 0 ? (
            <p className="text-sm text-muted" data-testid="agenda-lista-vazia">
              Nada marcado daqui para a frente.
            </p>
          ) : (
            <div className="space-y-4" data-testid="agenda-lista">
              {proximos.map(([dia, lista]) => (
                <section key={dia}>
                  <h3 className="text-sm font-semibold text-ink">{dataLonga(dia)}</h3>
                  <ul className="mt-1 divide-y divide-sage-100">
                    {lista.map((i) => (
                      <Linha key={`${dia}-${i.id}`} i={i} />
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </Panel>
      )}

      {/* Pista 4, ronda 7 (tela 6 do mockup): "Esta semana", de hoje a 6 dias. */}
      <Panel title="Esta semana" data-testid="agenda-esta-semana">
        {semana.length === 0 ? (
          <p className="text-sm text-muted">Nada marcado para os próximos 7 dias.</p>
        ) : (
          <ul className="divide-y divide-sage-100">
            {semana.map((i) => (
              <li key={`semana-${i.id}`} className="flex items-center justify-between gap-3 py-2 text-sm" data-testid="agenda-semana-item" data-tipo={i.tipo}>
                <span className="min-w-0">
                  <span className="block truncate font-medium text-ink">
                    {dataLonga(diaBrasilia(i.quando) ?? i.quando.slice(0, 10))}
                    {horaBrasilia(i.quando) ? ` · ${horaBrasilia(i.quando)}` : ""} · {rotulo(i)}
                  </span>
                  <span className="block truncate text-xs text-muted">{i.imovel}</span>
                </span>
                {precisaDeDecisao(i) && (
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-red-700">
                    <span className="h-2 w-2 rounded-full bg-red-500" aria-hidden /> Decidir
                  </span>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>

      {/* Pista 4, ronda 7 (tela 6 do mockup): o cartão do calendário ligado, com o aviso do link novo (E2411) à vista. */}
      <section data-cartao className="rounded-xl border border-line bg-white p-4 sm:p-6" data-testid="agenda-calendario-ligado">
        <h2 className="font-title text-base font-semibold text-ink">O seu calendário, ligado</h2>
        <p className="mt-1 text-sm text-muted">
          A Viva lê de hora em hora o calendário de fora que ligar a cada imóvel (Airbnb, Booking) e bloqueia os dias ocupados. {AVISO_LINK_NA_AGENDA}
        </p>
        {imovel && (
          <Link href={`/dashboard/imoveis/${imovel}/editar`} className="mt-3 inline-flex min-h-11 items-center text-sm font-medium text-forest underline underline-offset-4" data-testid="agenda-gerir-ligacao">
            Gerir a ligação
          </Link>
        )}
      </section>

      {/* AGENDA-A + E44: o link .ics de exportação (o mesmo da edição do imóvel) também mora aqui, por imóvel. */}
      {imovel ? (
        <ExportarCalendario key={imovel} propertyId={imovel} />
      ) : (
        <p className="text-sm text-muted" data-testid="agenda-exportar-escolha">
          Para exportar o calendário (.ics) para o Airbnb ou o Booking, ou gerir a ligação, escolha um imóvel acima. {AVISO_LINK_NA_AGENDA}
        </p>
      )}
    </div>
  );
}
