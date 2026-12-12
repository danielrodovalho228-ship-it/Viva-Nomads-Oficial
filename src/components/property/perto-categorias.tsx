"use client";

import { HeartPulse, GraduationCap, Briefcase, ShoppingCart, Bus } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ProximityCategory } from "@/lib/types";
import { ORDEM_CATEGORIAS_PAGINA, type ItemPerto } from "@/lib/anuncio/proximidades";
import { CLASSE_ICONE_LISTA, TRACO_ICONE_LISTA } from "@/lib/anuncio/comodidades-icones";
import { PERTO_A_VISTA, dividir, resumoPertoFechado } from "@/lib/anuncio/abre-fecha";
import { AbreFecha } from "@/components/ui/abre-fecha";
import { ROTULO_MAPA, categoriaDoMapa, ordenarPertoPorMotivos } from "@/lib/anuncio/perto-motivo";
import { dividirIsca, resumoPertoAtrasDoLogin } from "@/lib/anuncio/isca";
import { BarreiraLogin } from "@/components/ui/barreira-login";

/** E1454 fatia 4: sem sessão, o link para entrar e voltar aqui; com sessão, null (tudo aberto). */
export type IscaPerto = { href: string } | null;
const ENTRAR_PERTO = "Entrar para ver tudo";

const PROXIMITY_META: Record<ProximityCategory, { label: string; icon: LucideIcon }> = {
  saude: { label: "Saúde", icon: HeartPulse },
  educacao: { label: "Educação", icon: GraduationCap },
  trabalho: { label: "Trabalho", icon: Briefcase },
  mercado: { label: "Mercado", icon: ShoppingCart },
  transporte: { label: "Transporte", icon: Bus },
};

/** A categoria do mapa de uma linha (a do lugar, se o mapa não a conhecer), para o resumo do que está atrás do login. */
function rotuloDoMapa(p: ItemPerto): string {
  const c = categoriaDoMapa(p);
  return c ? ROTULO_MAPA[c] : (PROXIMITY_META[p.categoria]?.label ?? "");
}

/** PERTO-A: agrupado pelas 5 categorias, na ordem fixa (Saúde, Educação, Trabalho, Mercado, Transporte). */
function Grupos({ itens, testid }: { itens: ItemPerto[]; testid?: string }) {
  return (
    <div className="mt-3 grid gap-4 sm:grid-cols-2" data-testid={testid}>
      {ORDEM_CATEGORIAS_PAGINA.filter((c) => itens.some((p) => p.categoria === c)).map((c) => {
        const meta = PROXIMITY_META[c];
        const Icon = meta.icon;
        return (
          <section key={c} aria-label={meta.label} data-testid={`perto-cat-${c}`}>
            <h4 className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Icon className={CLASSE_ICONE_LISTA} strokeWidth={TRACO_ICONE_LISTA} aria-hidden />
              {meta.label}
            </h4>
            <ul className="mt-2 divide-y divide-line rounded-xl border border-sage-200">
              {itens
                .filter((p) => p.categoria === c)
                .map((p) => (
                  <li key={`${p.categoria}-${p.nome}`} className="flex items-baseline justify-between gap-3 px-4 py-3">
                    <span className="min-w-0 text-sm font-medium text-ink">{p.nome}</span>
                    <span className="shrink-0 text-xs text-muted" data-testid="proximidade-texto">
                      {p.texto}
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/** E1454 fatia 3: uma linha do perto por motivo — o nome, a categoria do mapa e a distância de sempre. */
function Linhas({ itens }: { itens: ItemPerto[] }) {
  return (
    <ul className="mt-2 divide-y divide-line rounded-xl border border-sage-200">
      {itens.map((p) => {
        const c = categoriaDoMapa(p);
        return (
          <li key={`${p.categoria}-${p.nome}`} className="flex items-baseline justify-between gap-3 px-4 py-3">
            <span className="min-w-0">
              <span className="block text-sm font-medium text-ink" data-testid="perto-linha-nome">
                {p.nome}
              </span>
              {c && (
                <span className="block text-xs text-muted" data-testid="perto-linha-categoria">
                  {ROTULO_MAPA[c]}
                </span>
              )}
            </span>
            <span className="shrink-0 text-xs text-muted" data-testid="proximidade-texto">
              {p.texto}
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Os dois grupos (o do motivo e o resto), cada um só se tiver linhas neste pedaço. */
function GruposDoMotivo({ doMotivo, tambem, sufixo = "" }: { doMotivo: ItemPerto[]; tambem: ItemPerto[]; sufixo?: string }) {
  return (
    <div className="mt-3 grid gap-4">
      {doMotivo.length > 0 && (
        <section aria-label="Para o seu motivo" data-testid={`perto-motivo-grupo${sufixo}`}>
          <h4 className="text-sm font-semibold text-forest">Para o seu motivo</h4>
          <Linhas itens={doMotivo} />
        </section>
      )}
      {tambem.length > 0 && (
        <section aria-label="Também por perto" data-testid={`perto-tambem-grupo${sufixo}`}>
          <h4 className="text-sm font-semibold text-ink">Também por perto</h4>
          <Linhas itens={tambem} />
        </section>
      )}
    </div>
  );
}

/**
 * E1454 fatia 3 (quadros "Perto por motivo"): com o motivo, as categorias dele sobem para "Para o seu motivo" e o resto
 * vem em "Também por perto", por distância. Seis linhas à vista; o resto atrás do mesmo botão da fatia 2.
 */
function PertoPorMotivo({ doMotivo, tambem, isca }: { doMotivo: ItemPerto[]; tambem: ItemPerto[]; isca: IscaPerto }) {
  const todos = [...doMotivo, ...tambem];
  const n = doMotivo.length;
  if (isca) {
    // E1454 fatia 4: abertas as linhas até à 2.ª categoria do mapa; a partir da 3.ª, atrás do login.
    const doMapa = (p: ItemPerto) => categoriaDoMapa(p) ?? p.categoria;
    const { abertos, fechados } = dividirIsca(todos, doMapa);
    const k = Math.max(0, n - abertos.length);
    return (
      <>
        <GruposDoMotivo doMotivo={abertos.slice(0, n)} tambem={abertos.slice(n)} />
        {fechados.length > 0 && (
          <BarreiraLogin href={isca.href} titulo={ENTRAR_PERTO} resumo={resumoPertoAtrasDoLogin(fechados.map(rotuloDoMapa))} testid="barreira-perto">
            <GruposDoMotivo doMotivo={fechados.slice(0, k)} tambem={fechados.slice(k)} sufixo="-fechado" />
          </BarreiraLogin>
        )}
      </>
    );
  }
  const { aVista, resto } = dividir(todos, PERTO_A_VISTA);
  return (
    <>
      <GruposDoMotivo doMotivo={aVista.slice(0, n)} tambem={aVista.slice(n)} />
      {resto.length > 0 && (
        <AbreFecha className="mt-2" titulo="Ver tudo o que tem por perto" resumo="O resto das categorias, por distância" testidBotao="perto-ver-tudo">
          <GruposDoMotivo doMotivo={resto.slice(0, Math.max(0, n - aVista.length))} tambem={resto.slice(Math.max(0, n - aVista.length))} sufixo="-resto" />
        </AbreFecha>
      )}
    </>
  );
}

/**
 * "O que tem por perto": a lista visível, agrupada por categoria. E1454 fatia 2 (mockup aprovado): seis linhas à vista e o
 * resto atrás de "Ver tudo o que tem por perto", porque podem ser muitos lugares. O que está atrás aparece no resumo.
 */
export function PertoCategorias({ itens, motivos = null, isca = null }: { itens: ItemPerto[]; motivos?: readonly string[] | null; isca?: IscaPerto }) {
  const porMotivo = ordenarPertoPorMotivos(itens, motivos);
  if (porMotivo) return <PertoPorMotivo doMotivo={porMotivo.doMotivo} tambem={porMotivo.tambem} isca={isca} />;
  if (isca) {
    // E1454 fatia 4: duas categorias abertas; a partir da 3.ª, atrás do login (com o resumo do que lá está).
    const { abertos, fechados } = dividirIsca(itens, (p) => p.categoria);
    return (
      <>
        <Grupos itens={abertos} testid="perto-categorias" />
        {fechados.length > 0 && (
          <BarreiraLogin href={isca.href} titulo={ENTRAR_PERTO} resumo={resumoPertoAtrasDoLogin(fechados.map((p) => PROXIMITY_META[p.categoria]?.label ?? ""))} testid="barreira-perto">
            <Grupos itens={fechados} testid="perto-categorias-fechado" />
          </BarreiraLogin>
        )}
      </>
    );
  }
  const { aVista, resto } = dividir(itens, PERTO_A_VISTA);
  return (
    <>
      <Grupos itens={aVista} testid="perto-categorias" />
      {resto.length > 0 && (
        <AbreFecha
          className="mt-2"
          titulo="Ver tudo o que tem por perto"
          resumo={resumoPertoFechado(resto.map((p) => p.nome))}
          testidBotao="perto-ver-tudo"
        >
          <Grupos itens={resto} testid="perto-categorias-resto" />
        </AbreFecha>
      )}
    </>
  );
}
