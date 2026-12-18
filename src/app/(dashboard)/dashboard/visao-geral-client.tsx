"use client";

import { rotuloPrecoDoImovel } from "@/lib/cartao-estadia";
import { PrecoComContexto } from "@/components/preco/preco-com-contexto";
import { mesesDoCartao } from "@/lib/cartao-preco";

import { useState } from "react";
import Link from "@/components/ui/link";
import Image from "next/image";
import { PhotoPlaceholder } from "@/components/ui/photo-placeholder";
import { SkeletonGradeCartoes } from "@/components/ui/skeleton";
import {
  Eye,
  Users,
  MessageSquare,
  Home,
  Heart,
  Search,
  ClipboardCheck,
  ArrowRight,
  PencilLine,
  Check,
  Circle,
  FileSignature,
  FileText,
  FileX,
  KeyRound,
  Video,
  Wrench,
  ChevronRight,
  Wallet, BedDouble, Megaphone, UserCheck } from "lucide-react";
import { primeiroNomeExibicao } from "@/lib/roles";
import { StatCard, Panel, EmptyState, PageTitle } from "@/components/dashboard/primitives";
import { ConviteFotoPerfil } from "@/components/account/convite-foto-perfil";
import { PropertyCard } from "@/components/property-card";
import { CARTAO_NO_CELULAR } from "@/lib/fotos/sizes-no-celular";
import { ChecklistAtivacaoBloco } from "@/components/onboarding/checklist-ativacao";
import type { ChecklistAtivacao } from "@/lib/onboarding/ativacao";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { useProperties } from "@/lib/use-properties";
import type { ChecklistAnuncio } from "@/lib/anuncio/prontidao";
import { itensDoChecklist } from "@/lib/anuncio/checklist-compacto";
import { imoveisPublicados } from "@/lib/anuncio/publicados";
import { kpiInteressados } from "@/lib/painel/kpi-interessados";
import type { Property } from "@/lib/types";
import { useAuthStore } from "@/lib/store";
import { contaConfirmada, soDaConta } from "@/lib/sessao/lista-da-conta";
import { useDashDemo, DemoBadge, useDisplayUser } from "@/lib/demo/demo-mode";
import { useExemplos, type Exemplos } from "@/lib/demo/usar-exemplos";
import { coverPhoto } from "@/lib/media";
import { cn } from "@/lib/utils";
import { bordaDaLinhaDecisao, destaquesDaLista, juntarDecisoes, tituloDecisoes, type Decisao, type DecisaoDoPapel, type TipoDecisao } from "@/lib/painel/decisoes";
import { ReadyToLiveBadge } from "@/components/ui/badge";
import { ServicosPainel } from "@/components/parceiros/servicos-painel";
import type { EstadiaNaHome } from "@/lib/data/estadia";
import { useViewMode } from "@/lib/roles";
import { InicioDono, InicioDonoFixo, InicioDonoPeca } from "@/components/painel/inicio-dono";
import { textoDoTopo } from "@/lib/painel/inicio-secoes";
import { PECA_NA_VIVA_MORADOR, type BlocoPrincipalDono } from "@/lib/painel/inicio-dono";
import type { CartaoHoje } from "@/lib/painel/hoje-dono";
import type { CartaoDoDinheiro } from "@/lib/painel/dinheiro-dono";
import type { ProximosDoDono } from "@/lib/painel/proximos-30-dias";
import type { PendenciasDoDono } from "@/lib/painel/pendencias-dono";
import { useFavoritos } from "@/lib/use-favoritos";
import { valorContador, type FonteDoInicio } from "@/lib/painel/sem-leitura";
import { avisoSemLeituraDoModo, checklistsDoModo } from "@/lib/painel/inicio-por-modo";
import { BarraCompararDaPagina } from "@/components/busca/barra-comparar";
import { TITULO_CARTAO_DECISAO, TITULO_JORNADA, cartaoDaDecisao, estadiasDoModo, jornadaDoMorador, rotuloDoResto } from "@/lib/painel/inicio-morador";

/** Card de pendência "Anúncio em andamento" — o rascunho mais recente, lido no servidor (page.tsx). */
export type RascunhoPendente = { id: string; pct: number; pronto: boolean; faltam: string[]; checklist: ChecklistAnuncio | null };

export function VisaoGeral({
  imoveisDono,
  interessados = { atual: 0, anterior: 0 },
  decisoesDono = [],
  decisoesMorador = [],
  rascunho = null,
  cidadePerfil = null,
  estadias = [],
  checklists = [],
  totalCandidaturas = 0,
  visualizacoes = null,
  totalConversas = 0,
  totalBuscasSalvas = 0,
  inicioDono = null,
  candidaturas = null,
  conversas = null,
}: {
  imoveisDono: Property[];
  interessados?: { atual: number; anterior: number };
  /** Prompt 42: "Hoje você tem N decisões" — montadas no servidor por lib/painel/decisoes.ts. */
  decisoesDono?: Decisao[];
  decisoesMorador?: Decisao[];
  rascunho?: RascunhoPendente | null;
  /** Prompt 32: estadias em vigor da pessoa, com o topo e a lista "Ações desta estadia". */
  estadias?: EstadiaNaHome[];
  /** Prompt 31a: cidade do perfil, para a busca de serviços de parceiros já preenchida. */
  cidadePerfil?: string | null;
  /** Prompt 43: checklist de ativação de cada papel que ainda não ativou (some sozinho). */
  checklists?: ChecklistAtivacao[];
  /** E72: quantas candidaturas a pessoa enviou — o tamanho da lista de /dashboard/candidaturas (listMinhasCandidaturas). */
  totalCandidaturas?: number | null;
  /** PROP-3 (E113): soma das visualizações dos imóveis do dono, pela mesma conta do painel de desempenho (30 dias). */
  visualizacoes?: number | null;
  /** PROP-3 (E113): quantas conversas a pessoa tem — o tamanho da lista de /dashboard/mensagens. */
  totalConversas?: number | null;
  /** E181: o número de /dashboard/buscas (a mesma lista). */
  totalBuscasSalvas?: number | null;
  /** PROP-6: o Início do dono (faixa + bloco principal), montado no servidor; aparece no modo dono. */
  inicioDono?: { alerta: Decisao | null; bloco: BlocoPrincipalDono; hoje?: CartaoHoje[]; dinheiro?: CartaoDoDinheiro | null; proximos?: ProximosDoDono | null; pendencias?: PendenciasDoDono | null } | null;
  /** E1467: as candidaturas (para "N em andamento" na jornada). null = leitura falhou. */
  candidaturas?: { situacao: { chave: string } }[] | null;
  /** E1467: as conversas ativas (para "N não lidas" na jornada). null = leitura falhou. */
  conversas?: { naoLidas?: number }[] | null;
}) {
  // Identidade de EXIBIÇÃO: nunca cai na persona demo ("Marcos") para conta real
  // com demo desligado (fronteira demo/real). Sem nome → "Olá!".
  const user = useDisplayUser();
  const demo = useDashDemo();
  // Primeiro nome do perfil; sem nome, neutro — NUNCA o e-mail cru (reteste QA item 4).
  const firstName = primeiroNomeExibicao(user);
  // Prompt 43 (conta única): o Início junta as decisões de todos os papéis, cada uma com o rótulo do papel. Sem "modo":
  // a parte de proprietário aparece para quem tem imóvel ou rascunho (ou entrou como dono); a de morador, sempre.
  const decisoes = demo ? [] : juntarDecisoes(decisoesDono, decisoesMorador);
  const ehDono = imoveisDono.length > 0 || !!rascunho || checklists.some((c) => c.papel === "proprietario") || demo;
  const semImovel = !demo && imoveisDono.length === 0 && !rascunho && checklists.some((c) => c.papel === "proprietario");
  const blocos = demo ? [] : checklists;
  const { mode } = useViewMode();

  // PROP-6: no modo dono, o Início é o do mockup painel-proprietario (sem os blocos de morador; PROP-1).
  if (mode === "owner" && !demo && inicioDono) {
    // E218-A: o guia de ativação do dono vai DENTRO do bloco principal (bloco.passos, montado no servidor) — nunca um
    // ChecklistAtivacaoBloco à parte no modo dono (dois guias na mesma tela). Morador e parceiro seguem com o deles.
    // E1166: o convite da foto de perfil, como no morador e no ramo geral — depois do bloco principal (onde mora o guia).
    // E1487 variante A: o Início do modo novo entra a esmaecer (a transição do mockup A).
    return (
      <div key="owner" className="vn-troca-de-modo-esmaece" data-testid="inicio-do-modo" data-modo="proprietario">
        <InicioDono alerta={inicioDono.alerta} bloco={inicioDono.bloco} hoje={inicioDono.hoje ?? []} dinheiro={inicioDono.dinheiro} proximos={inicioDono.proximos} pendencias={inicioDono.pendencias} />
        {/* E1467 (cura da ronda de produção, 12/12): a estadia a chegar também no Início do dono (só as dele). */}
        <CartaoEstadiaAChegar estadias={estadiasDoModo(estadias, "owner")} className="mt-6" />
        <ConviteFotoPerfil className="mt-6" />
      </div>
    );
  }

  // E167 / MORADOR-NAV: no modo morador, o Início é SÓ do morador — nada de "Como proprietário", "Novo anúncio",
  // decisões ou checklist do dono (o dono os vê no modo proprietário, que a Conta troca).
  if (mode !== "owner" && !demo) {
    const doMorador = decisoesMorador; // sem o rótulo "Morador" em cada linha: aqui tudo é do morador
    // Frente (c) do menu: no Início do morador, só o guia do morador (o do parceiro e o do dono ficam fora).
    const blocosMorador = checklistsDoModo(checklists, "tenant");
    return (
      <div key="tenant" className="vn-troca-de-modo-esmaece" data-testid="inicio-so-morador">
        {/* E1467: sem o título grande do mockup antigo — o h1 da tela (varredura t48) fica para o leitor de ecrã. */}
        <h1 className="sr-only">{tituloDecisoes(doMorador.length)}</h1>
        {/* E1467: o Início do morador abre com a decisão (a mais urgente; as outras recolhidas no mesmo cartão). */}
        <CartaoDecisao decisoes={doMorador} />
        {/* E1391: a porta "Peça na Viva" logo a seguir, ainda no 1.º ecrã (o cartão da decisão tem uma linha só). */}
        <div className="mb-6" data-testid="inicio-porta">
          <PecaNaVivaMorador />
        </div>
        {/* E1467, fatia 3: a estadia a chegar — a contagem, a entrada paga, a caução e a conferência de entrada. */}
        <CartaoEstadiaAChegar estadias={estadiasDoModo(estadias, "tenant")} />
        {blocosMorador.map((c) => <ChecklistAtivacaoBloco key={c.papel} checklist={c} />)}
        {/* E1468: no modo morador, só as estadias em que a pessoa é a moradora (as de dono ficam no modo dono). */}
        <CartaoEstadias estadias={estadiasDoModo(estadias, "tenant")} />
        <section aria-label="Morador" data-testid="inicio-morador">
          <TenantDashboard
            name={firstName}
            cidade={cidadePerfil}
            totalCandidaturas={totalCandidaturas}
            totalConversas={totalConversas}
            totalBuscasSalvas={totalBuscasSalvas}
            ehDono={false}
            jornada={{ candidaturas, conversas }}
          />
        </section>
        {/* E1467: o perfil numa frase só, no fim (o convite da foto; some com foto ou "Agora não"). */}
        <ConviteFotoPerfil className="mt-6" />
      </div>
    );
  }

  return (
    <>
      <PageTitle
        title={tituloDecisoes(decisoes.length)}
        subtitle={decisoes.length ? "Toque para decidir na tela certa." : "Quando algo pedir sua resposta, aparece aqui."}
        action={
          ehDono && !semImovel ? (
            <ButtonLink href="/dashboard/imoveis/novo" variant="secondary">
              <ClipboardCheck className="h-4 w-4" /> Novo anúncio
            </ButtonLink>
          ) : undefined
        }
      />
      {/* Sem decisão, o checklist de ativação vem primeiro; havendo decisão, ela vem antes (adendo de onboarding). */}
      {decisoes.length === 0 && blocos.map((c) => <ChecklistAtivacaoBloco key={c.papel} checklist={c} />)}
      <ListaDecisoes decisoes={decisoes} destacarPrimeira />
      {decisoes.length > 0 && blocos.map((c) => <ChecklistAtivacaoBloco key={c.papel} checklist={c} />)}
      {!demo && <ConviteFotoPerfil className="mb-6" />}
      <CartaoEstadias estadias={estadias} />

      {ehDono && (
        <section aria-labelledby="papel-proprietario" className="mb-8" data-testid="inicio-proprietario">
          <h2 id="papel-proprietario" className="mb-3 font-title text-lg font-semibold text-ink">
            Como proprietário
          </h2>
          <OwnerDashboard
            imoveisDono={imoveisDono}
            interessados={interessados}
            rascunho={rascunho}
            cidade={cidadePerfil}
            semImovel={semImovel}
            visualizacoes={visualizacoes}
            totalConversas={totalConversas}
          />
        </section>
      )}
      <section aria-labelledby="papel-morador" data-testid="inicio-morador">
        <h2 id="papel-morador" className="mb-3 font-title text-lg font-semibold text-ink">
          Como morador
        </h2>
        <TenantDashboard name={firstName} cidade={ehDono ? null : cidadePerfil} totalCandidaturas={totalCandidaturas} totalConversas={totalConversas} totalBuscasSalvas={totalBuscasSalvas} ehDono={ehDono} />
      </section>
    </>
  );
}

function OwnerDashboard({
  imoveisDono,
  interessados,
  rascunho,
  cidade,
  semImovel,
  visualizacoes,
  totalConversas,
}: {
  imoveisDono: Property[];
  interessados: { atual: number; anterior: number };
  rascunho: RascunhoPendente | null;
  cidade: string | null;
  semImovel: boolean;
  visualizacoes: number | null;
  totalConversas: number | null;
}) {
  // Fonte demo: build de demonstração OU modo demonstração do admin. Os dados
  // reais e o seed NUNCA se misturam — a fonte é uma ou outra.
  const demo = useDashDemo();
  // Só imóveis ATIVOS contam como "imóvel publicado" (regra única, a mesma de
  // "Meus imóveis"). Rascunhos não entram nos KPIs nem na lista da visão geral —
  // eles têm o próprio card de "anúncio em andamento" abaixo.
  // E980: os exemplos chegam sob demanda (só com a demonstração ligada); enquanto carregam, lista vazia e "—".
  const exemplos = useExemplos(demo);
  const allProperties = imoveisPublicados(demo ? (exemplos?.DEMO_PROPERTIES ?? []) : imoveisDono);
  // PROP-3 (E113): a prévia mostra os mesmos ativos de "Meus imóveis" (antes cortava em 2 e escondia o 3º).
  const myProperties = allProperties;
  const kpiLeads = kpiInteressados(interessados.atual, interessados.anterior, {
    temImovelPublicado: allProperties.length > 0,
  });
  // Rascunho em andamento (P0): card de pendência "continue de onde parou" (lido no servidor; nada no modo demo).
  const draft = demo ? null : rascunho;

  return (
    <>
      {draft && <DraftPendingCard draft={draft} className="mb-6" />}
      {semImovel && <PrimeiroImovel />}
      {allProperties.length > 0 && <PainelDoDono
          demo={demo}
          exemplos={exemplos}
          allProperties={allProperties}
          myProperties={myProperties}
          kpiLeads={kpiLeads}
          cidade={cidade}
          visualizacoes={visualizacoes}
          totalConversas={totalConversas}
        />}
    </>
  );
}

/** Conta nova (sem imóvel): o único botão primário da tela. */
function PrimeiroImovel() {
  return (
    <Panel className="mb-6" data-testid="primeiro-imovel">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-title text-lg font-semibold text-ink">Seu primeiro anúncio</h2>
          <p className="mt-1 text-sm text-muted">Comece pelo endereço e pelas fotos. O rascunho fica salvo e você continua quando quiser.</p>
        </div>
        <ButtonLink href="/dashboard/imoveis/novo" variant="primary" className="w-full sm:w-auto">
          Cadastrar meu imóvel <ArrowRight className="h-4 w-4" />
        </ButtonLink>
      </div>
    </Panel>
  );
}

/** Métricas, verificação, "Meus imóveis" e atividade — para quem já tem imóvel publicado. */
function PainelDoDono({
  demo,
  exemplos,
  allProperties,
  myProperties,
  kpiLeads,
  cidade,
  visualizacoes,
  totalConversas,
}: {
  demo: boolean;
  /** E980: os dados fictícios do modo demonstração, carregados sob demanda (null fora dele). */
  exemplos: Exemplos | null;
  allProperties: Property[];
  myProperties: Property[];
  kpiLeads: ReturnType<typeof kpiInteressados>;
  cidade: string | null;
  visualizacoes: number | null;
  totalConversas: number | null;
}) {
  return (
    <>
      {/* Convite à verificação (sem progresso fabricado no modo real) */}
      <Panel className="mb-6 bg-forest text-white">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="font-title text-lg font-semibold">
              {demo ? "Verificação do perfil: 60%" : "Verifique seu perfil"}
            </h2>
            {/* Contraste (02/11): branco a 70% sobre o verde dava 4,1:1 (abaixo de 4,5); a 85%, 5,2:1. */}
            <p className="text-sm text-white/85">
              Complete a verificação para gerar mais confiança nos moradores.
            </p>
          </div>
          <div className="flex w-full flex-col gap-3 sm:w-auto sm:items-end">
            {demo && (
              <div className="h-3 w-full max-w-xs overflow-hidden rounded-full bg-white/20 sm:w-64">
                <div className="h-full w-[60%] rounded-full bg-champagne" />
              </div>
            )}
            <Link
              href="/dashboard/verificacao"
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-champagne px-4 text-sm font-semibold text-night transition-colors hover:bg-champagne-600"
            >
              {demo ? "Continuar verificação" : "Iniciar verificação"} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </Panel>

      {demo && (
        <div className="mb-2">
          <DemoBadge />
        </div>
      )}
      {/* Mobile: 4 KPIs em grade 2×2 compacta (ADENDO item 1/5). */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard
          label="Visualizações"
          value={demo ? (exemplos?.DEMO_KPIS.visualizacoes.toLocaleString("pt-BR") ?? "—") : visualizacoes == null ? "—" : visualizacoes.toLocaleString("pt-BR")}
          hint={demo ? undefined : "Últimos 30 dias, nos seus anúncios"}
          icon={Eye}
        />
        {demo ? (
          <StatCard label="Interessados" value={exemplos ? String(exemplos.DEMO_KPIS.leads) : "—"} icon={Users} />
        ) : (
          <StatCard
            label={kpiLeads.rotulo}
            value={kpiLeads.valor}
            hint={kpiLeads.dica}
            href={kpiLeads.href}
            icon={Users}
          />
        )}
        <StatCard label="Mensagens" value={demo ? (exemplos ? String(exemplos.DEMO_KPIS.mensagens) : "—") : valorContador(totalConversas)} icon={MessageSquare} href="/dashboard/mensagens" />
        <StatCard label="Imóveis ativos" value={String(allProperties.length)} icon={Home} />
      </div>

      {/* Regra de ouro, dita com todas as letras onde o dono pensa em dinheiro. */}
      <p className="mt-4 flex items-start gap-2 rounded-xl border border-forest/20 bg-forest/5 px-4 py-3 text-sm text-ink">
        <Wallet className="mt-1 h-4 w-4 shrink-0 text-forest" />
        <span>
          O valor mensal vai <strong>direto para a sua conta</strong> — a plataforma nunca
          toca no dinheiro.
        </span>
      </p>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Anúncios">
          {myProperties.length === 0 ? (
            <p className="py-3 text-sm text-muted">
              Você ainda não publicou imóveis.{" "}
              <Link href="/dashboard/imoveis/novo" className="font-medium text-forest hover:underline">
                Publicar o primeiro →
              </Link>
            </p>
          ) : (
            <>
              <ul className="divide-y divide-sage-200">
                {myProperties.map((p) => {
                  const capa = coverPhoto(p.id, p.photos);
                  return (
                  <li key={p.id} className="flex items-center gap-3 py-3">
                    {/* E513: sem capa, o espaço sem foto — nunca uma foto do acervo repetida. */}
                    {capa ? (
                      <Image
                        src={capa}
                        alt=""
                        width={56}
                        height={56}
                        className="h-14 w-14 shrink-0 rounded-xl object-cover"
                      />
                    ) : (
                      <PhotoPlaceholder className="h-14 w-14 shrink-0 rounded-xl" />
                    )}
                    <div className="min-w-0 flex-1">
                      {/* Imóveis de demonstração não têm página real (/imoveis/demo-*
                          daria 404) — mostra como texto. Reais viram link. */}
                      {demo ? (
                        <span className="line-clamp-2 font-medium text-ink">{p.title}</span>
                      ) : (
                        <Link
                          href={`/imoveis/${p.id}`}
                          className="line-clamp-2 font-medium text-ink hover:text-forest"
                        >
                          {p.title}
                        </Link>
                      )}
                      <PrecoComContexto
                        rotulo={rotuloPrecoDoImovel(p, { meses: mesesDoCartao(undefined, p.minPeriodDays), disponivelEm: p.availableFrom })}
                        destaque="sm"
                      />
                      <p className="text-sm text-muted">{p.neighborhood}</p>
                      {/* Selos abaixo do título: em 390 px não espremem o texto. */}
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        {p.readyToLiveBadge && <ReadyToLiveBadge />}
                        <span className="rounded-full bg-sage-100 px-3 py-1 text-xs font-medium text-forest">
                          Ativo
                        </span>
                      </div>
                    </div>
                  </li>
                  );
                })}
              </ul>
              <Link
                href="/dashboard/imoveis"
                className="alvo-toque mt-4 inline-flex items-center gap-1 text-sm font-medium text-forest hover:text-blue-700"
              >
                Ver todos <ArrowRight className="h-4 w-4" />
              </Link>
            </>
          )}
        </Panel>

        <Panel title="Atividade recente">
          {demo ? (
            <ul className="space-y-4 text-sm">
              <Activity text="Nova consulta no Studio Centro" time="há 2 horas" />
              <Activity text="Imóvel Santa Mônica recebeu o selo Pronto para Morar" time="ontem" />
              <Activity text="3 novas visualizações" time="ontem" />
            </ul>
          ) : (
            // O painel ainda não tem feed próprio: fora da demonstração ele dizia sempre que não havia atividade, mesmo com
            // interessados, propostas e visitas. Diz onde as novidades chegam e leva até lá.
            <p className="py-3 text-sm text-muted" data-testid="atividade-recente-vazia">
              As novidades dos seus imóveis (interessados, propostas, visitas e avisos) chegam em{" "}
              <Link href="/dashboard/notificacoes" className="font-medium text-forest underline">
                Notificações
              </Link>
              .
            </p>
          )}
        </Panel>
      </div>
      <ServicosPainel cidade={allProperties[0]?.city || cidade} />
    </>
  );
}

const ICONE_DECISAO: Record<TipoDecisao, React.ComponentType<{ className?: string }>> = {
  contrato: FileSignature,
  proposta: FileText,
  manutencao: Wrench,
  conforto: BedDouble,
  estadia: KeyRound,
  visita: Video,
  documento: FileX,
  candidatura: Users,
  // E1391: o pedido compatível (dono) e a oferta recebida (morador) — a marca do pedido de moradia.
  pedido: Megaphone,
  oferta: Home,
  // E1501: o passo do perfil que trava a porta do pedido (o link leva ao passo no Perfil).
  perfil: UserCheck,
};

/**
 * "Hoje você tem N decisões" (Prompt 42, item 1): uma linha por decisão — ícone, a coisa concreta, o prazo quando há —
 * e a linha inteira é o link para a tela onde se decide. Nada é decidido aqui.
 */
/**
 * E1500: com `destacarPrimeira`, a primeira linha (a mais urgente da fonte, já ordenada) vem destacada, com o prazo
 * quando houver. A ordem é a da lista recebida: aqui nada se reordena.
 */
function ListaDecisoes({ decisoes, destacarPrimeira = false }: { decisoes: (Decisao | DecisaoDoPapel)[]; destacarPrimeira?: boolean }) {
  if (!decisoes.length) return null;
  const destaques = destaquesDaLista(decisoes, destacarPrimeira);
  return (
    <ul className="mb-6 space-y-2" data-testid="lista-decisoes">
      {decisoes.map((d, i) => {
        const Icone = ICONE_DECISAO[d.tipo];
        const urgente = destaques[i];
        return (
          <li key={d.id}>
            <Link
              href={d.href}
              data-testid="decisao"
              data-tipo={d.tipo}
              data-decisao={d.id}
              data-papel={"papel" in d ? d.papel : undefined}
              data-urgente={urgente ? "1" : undefined}
              className={cn(
                "flex min-h-14 items-center gap-3 rounded-xl border bg-white p-4 transition-colors",
                bordaDaLinhaDecisao(urgente, d.atrasada),
              )}
            >
              <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-full", d.atrasada ? "bg-red-50 text-red-700" : "bg-sage-100 text-forest")}>
                <Icone className="h-5 w-5" aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink [overflow-wrap:anywhere]">{d.texto}</span>
                {"papel" in d && (
                  <span className="text-xs text-muted" data-testid="decisao-papel">
                    {d.papel === "proprietario" ? "Proprietário" : "Morador"}
                  </span>
                )}
                {d.prazoTexto && (
                  <span className={cn("block text-sm", d.atrasada ? "text-red-700" : "text-muted")} data-testid="decisao-prazo">
                    {d.atrasada ? `Atrasada · ${d.prazoTexto}` : d.prazoTexto}
                  </span>
                )}
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * E1467: "Pede a sua decisão" — o cartão que abre o Início do morador, com a decisão mais urgente à vista e as outras
 * recolhidas ("Mais N a decidir"). Vive SÓ no Início: nenhuma outra tela repete este cartão.
 */
function CartaoDecisao({ decisoes }: { decisoes: (Decisao | DecisaoDoPapel)[] }) {
  const c = cartaoDaDecisao(decisoes);
  if (!c) return null;
  return (
    <section className="mb-4 rounded-lg border border-line bg-white p-4" aria-labelledby="cartao-decisao-titulo" data-testid="inicio-cartao-decisao">
      <h2 id="cartao-decisao-titulo" className="mb-3 font-title text-base font-semibold text-ink">
        {TITULO_CARTAO_DECISAO}
      </h2>
      <ListaDecisoes decisoes={[c.primeira]} destacarPrimeira />
      {c.resto.length > 0 && (
        <details className="-mt-3" data-testid="inicio-decisoes-resto">
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-medium text-forest">{rotuloDoResto(c.resto.length)}</summary>
          <div className="mt-2">
            <ListaDecisoes decisoes={c.resto} />
          </div>
        </details>
      )}
    </section>
  );
}

/**
 * As estadias em vigor (Prompt 32): o topo de cada uma e a lista "Ações desta estadia" (a mesma da folha do 41). O que
 * a pessoa decide nelas entra na lista de decisões acima (Prompt 42) — aqui não se repete.
 */
/**
 * E1467, fatia 3 (painéis, 12/12): o cartão da estadia a chegar no Início do morador. Tudo vem do checklist do contrato
 * (a mesma fonte da página da estadia); a caução diz o que o contrato diz (paga direto ao proprietário).
 */
function CartaoEstadiaAChegar({ estadias: doServidor, className }: { estadias: EstadiaNaHome[]; className?: string }) {
  const contaDoNavegador = useAuthStore((s) => contaConfirmada(s));
  const e = soDaConta(doServidor, contaDoNavegador).find((x) => x.aChegar);
  const c = e?.aChegar;
  if (!e || !c) return null;
  return (
    <section className={cn("mb-6 rounded-xl border border-sage-200 bg-white p-4", className)} data-testid="inicio-estadia-a-chegar" data-contrato={e.contratoId}>
      <h2 className="font-title text-lg font-semibold text-ink" data-testid="a-chegar-titulo">{c.titulo}</h2>
      <p className="mt-1 text-sm text-ink">
        <span className="font-medium">{e.imovel}</span> · {c.quando}
      </p>
      <p className="text-xs text-muted" data-testid="a-chegar-contrato">{c.contrato}</p>
      <dl className="mt-3 divide-y divide-sage-200" data-testid="a-chegar-linhas">
        {c.linhas.map((l) => (
          <div key={l.id} className="flex flex-wrap items-baseline justify-between gap-x-3 py-2" data-testid={`a-chegar-${l.id}`} data-feito={l.feito ? "sim" : "nao"}>
            <dt className="text-sm font-medium text-ink">{l.rotulo}</dt>
            <dd className="text-right text-sm text-muted">
              {l.valor && <span className="font-semibold text-ink tabular-nums">{l.valor}</span>}
              {l.valor && " · "}
              {l.detalhe}
            </dd>
          </div>
        ))}
      </dl>
      <Link href={`/dashboard/estadia/${e.contratoId}`} className={cn(buttonClasses({ variant: "secondary", size: "sm" }), "mt-3")} data-testid="a-chegar-abrir">
        Abrir a estadia
      </Link>
    </section>
  );
}

function CartaoEstadias({ estadias: doServidor }: { estadias: EstadiaNaHome[] }) {
  // E680: a lista é da conta para quem o servidor a montou; só aparece com a conta CONFIRMADA no navegador (a persistida pode ser a anterior).
  const contaDoNavegador = useAuthStore((s) => contaConfirmada(s));
  const estadias = soDaConta(doServidor, contaDoNavegador);
  if (!estadias.length) return null;
  return (
    <Panel title="Suas estadias" className="mb-4" data-testid="home-decisoes-estadias">
      <ul className="divide-y divide-sage-200">
        {estadias.map((e) => (
          <li key={e.contratoId} className="py-3 first:pt-0 last:pb-0" data-testid="home-estadia" data-contrato={e.contratoId}>
            <Link href={`/dashboard/estadia/${e.contratoId}`} className="block min-w-0 hover:underline">
              <span className="block truncate font-semibold text-ink" data-testid="home-estadia-imovel">{e.imovel}</span>
              {/* E360: onde é e o código do anúncio — o título sozinho pode ser genérico ("Carteira 3"). */}
              {e.local && <span className="block text-sm text-muted" data-testid="home-estadia-local">{e.local}</span>}
              <span className="block text-sm text-muted">{e.topo}</span>
            </Link>
            <div className="-mb-2 mt-1 flex flex-wrap gap-x-4" data-testid="home-estadia-acoes">
              {e.acoes.map((a) => (
                <Link key={a.id} href={a.href} className="inline-flex min-h-11 items-center text-xs text-muted underline hover:text-ink">
                  {a.rotulo}
                </Link>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function TenantDashboard({
  name,
  cidade,
  totalCandidaturas,
  totalConversas,
  totalBuscasSalvas,
  ehDono,
  jornada,
}: {
  name: string;
  cidade: string | null;
  totalCandidaturas: number | null;
  totalConversas: number | null;
  totalBuscasSalvas: number | null;
  /** PROP-3 (E113): "Buscas salvas" é de morador — sai do Início de quem é dono. */
  ehDono: boolean;
  /** E1467: no Início só do morador, "A sua jornada" (números que dizem alguma coisa) no lugar dos quatro cartões. */
  jornada?: { candidaturas: { situacao: { chave: string } }[] | null; conversas: { naoLidas?: number }[] | null };
}) {
  const demo = useDashDemo();
  // Conformidade morador-inicio (matriz, 31/10): os recomendados no MESMO cartão com foto da busca e dos favoritos, em
  // grade par (2 no celular, 4 no computador) — antes eram linhas compactas.
  // E503: enquanto a lista chega, a seção guarda o lugar com o esqueleto dos 4 cartões (antes a página nascia curta e
  // terminava num vão até os recomendados aparecerem).
  const { properties: todosRecomendados, loading: carregandoRecomendados } = useProperties("/api/properties");
  const recommended = todosRecomendados.slice(0, 4);
  // E181: "Favoritos" conta a MESMA lista de /dashboard/favoritos (os favoritados que existem), nunca um número fixo.
  // E535: antes de "pronto" (imóveis e lista da conta carregados) o cartão não escreve número — nada de "0" falso.
  const { favoritos, pronto: favoritosProntos } = useFavoritos();
  void name;
  return (
    <>
      {/* E1391 (a porta): a "Peça na Viva" do morador é a porta do topo do Início (InicioPorta, no 1º quadro). */}
      {/* KPIs de acesso rápido: 2×2 no mobile, 4 em linha no desktop. Candidaturas
          é o lar do acompanhamento (envio → resposta) — sem novo item no menu. */}
      {jornada && !demo ? (
        <Panel title={TITULO_JORNADA} data-testid="inicio-morador-kpis">
          <ul className="divide-y divide-sage-200" data-testid="inicio-jornada">
            {jornadaDoMorador({ ...jornada, favoritos: favoritosProntos ? favoritos.length : null, buscas: totalBuscasSalvas }).map((l) => (
              <li key={l.id}>
                <Link href={l.href} className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm" data-testid={`inicio-jornada-${l.id}`}>
                  <span className="text-muted">{l.rotulo}</span>
                  <span className="font-semibold text-ink">{l.valor}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Panel>
      ) : (
      <div className={cn("grid grid-cols-2 gap-3 sm:gap-4", !ehDono && "sm:grid-cols-4")} data-testid="inicio-morador-kpis">
        <StatCard label="Candidaturas" value={demo ? "2" : valorContador(totalCandidaturas)} icon={FileSignature} href="/dashboard/candidaturas" />
        <StatCard label="Favoritos" value={demo ? "3" : valorContador(favoritosProntos ? favoritos.length : null)} icon={Heart} href="/dashboard/favoritos" />
        {!ehDono && <StatCard label="Buscas salvas" value={demo ? "2" : valorContador(totalBuscasSalvas)} icon={Search} href="/dashboard/buscas" />}
        {/* Dono: as Mensagens já estão no bloco de proprietário (o mesmo número). */}
        {!ehDono && <StatCard label="Mensagens" value={demo ? "1" : valorContador(totalConversas)} icon={MessageSquare} href="/dashboard/mensagens" />}
      </div>
      )}

      {carregandoRecomendados && recommended.length === 0 && (
        <section className="mt-6" aria-label="Imóveis recomendados para você" data-testid="inicio-recomendados-carregando">
          <SkeletonGradeCartoes itens={4} className="grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-2 sm:gap-x-6 lg:grid-cols-4 xl:grid-cols-4" />
        </section>
      )}

      {recommended.length > 0 && (
        <section className="mt-6" aria-labelledby="recomendados-titulo" data-testid="inicio-recomendados">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="recomendados-titulo" className="font-title text-xl font-semibold text-ink">
              Imóveis recomendados para você
            </h2>
            <Link href="/buscar" className="area-de-toque-44 text-sm font-medium text-forest hover:underline" data-testid="inicio-recomendados-todos">
              Ver todos
            </Link>
          </div>
          {/* E1389: a faixa "Comparar (N)" acima da lista (E529), faixa normal da página. */}
          <BarraCompararDaPagina />
          <div className="mt-4 grid auto-rows-fr grid-cols-2 gap-x-3 gap-y-6 sm:gap-x-6 lg:grid-cols-4">
            {recommended.map((p) => (
              <PropertyCard key={p.id} property={p} cartaoNoCelular={CARTAO_NO_CELULAR.duasColunas} />
            ))}
          </div>
        </section>
      )}

      {/* "Salve seus favoritos" só para quem ainda não salvou nenhum — antes aparecia mesmo com favoritos salvos. */}
      {(demo ? false : favoritosProntos && favoritos.length === 0) && (
        <div className="mt-6">
          <EmptyState
            ilustracao="favoritos"
            title="Salve seus favoritos"
            text="Conforme você navega, salve os imóveis que mais gostou para comparar depois."
            action={
              <ButtonLink href="/buscar" variant="secondary">
                Explorar imóveis
              </ButtonLink>
            }
          />
        </div>
      )}
      {/* E284 (folha aprovada, Tela 1): os Serviços aparecem na home de TODO morador, com ou sem estadia e com ou sem
          cidade no perfil (sem cidade, a busca de parceiros abre sem ela). Quem é dono já vê a seção no bloco de
          proprietário — aqui ela não se repete. */}
      {!ehDono && <ServicosPainel cidade={cidade} />}
    </>
  );
}

/** Card de pendência "Anúncio em andamento" (P0) — atalho para retomar o
 * rascunho de onde parou, com o % completo honesto. */
function DraftPendingCard({
  draft,
  className,
}: {
  draft: RascunhoPendente;
  className?: string;
}) {
  const check = !draft.pronto ? draft.checklist : null;
  const [expandido, setExpandido] = useState(false);
  const lista = check ? itensDoChecklist(check.itens, expandido) : null;
  return (
    <div className={`rounded-xl border border-champagne bg-champagne/10 p-4 ${className ?? ""}`} data-testid="anuncio-andamento">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-1 grid h-10 w-10 shrink-0 place-items-center rounded-full bg-champagne/40 text-forest">
            <PencilLine className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="font-title text-sm font-semibold text-ink">
              {draft.pronto ? "Anúncio 100% · pronto para publicar" : `Anúncio em andamento${draft.pct > 0 ? ` — ${draft.pct}% completo` : ""}`}
            </p>
            <p className="text-xs text-muted" data-testid="prontidao-visao-geral">
              {draft.pronto
                ? "Tudo o que é obrigatório está feito. Abra e toque em Publicar."
                : check?.proximo
                  ? `Próximo passo: ${check.proximo.label}`
                  : draft.faltam.length
                    ? `Falta para publicar: ${draft.faltam.join(" · ")}`
                    : "Continue de onde parou. Seu rascunho está salvo."}
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-1 sm:items-end">
          <Link
            href={check?.proximo?.href ?? `/dashboard/imoveis/novo?draft=${draft.id}`}
            className={buttonClasses({ variant: "secondary", size: "sm" })}
          >
            {draft.pronto ? "Revisar e publicar" : check?.proximo ? "Fazer o próximo passo" : "Continuar edição"} <ArrowRight className="h-4 w-4" />
          </Link>
          {check?.proximo && (
            <Link
              href={`/dashboard/imoveis/novo?draft=${encodeURIComponent(draft.id)}`}
              data-testid="retomar-rascunho"
              className="inline-flex min-h-11 items-center justify-center text-sm font-medium text-forest underline-offset-2 hover:underline"
            >
              Continuar de onde parou
            </Link>
          )}
        </div>
      </div>
      {check && (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="anuncio-checklist">
          {lista?.visiveis.map((i) => (
            <li key={i.key}>
              {i.ok ? (
                <span className="flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm text-ink" data-testid="check-feito">
                  <Check className="h-4 w-4 shrink-0 text-forest" aria-hidden /> <span>{i.label}</span>
                  <span className="sr-only"> — feito</span>
                </span>
              ) : (
                <Link
                  href={i.href}
                  data-testid="check-falta"
                  className={`flex min-h-11 items-center gap-2 rounded-xl border px-2 text-sm font-medium text-forest hover:bg-champagne/30 ${i.key === check.proximo?.key ? "border-forest bg-champagne/30" : "border-transparent"}`}
                >
                  <Circle className="h-4 w-4 shrink-0 text-muted" aria-hidden />
                  <span className="min-w-0">
                    {i.label}
                    {i.detalhe && <span className="block text-xs font-normal text-muted">{i.detalhe}</span>}
                  </span>
                  <ArrowRight className="ml-auto h-4 w-4 shrink-0" aria-hidden />
                </Link>
              )}
            </li>
          ))}
        </ul>
      )}
      {check && (lista?.ocultos ?? 0) > 0 && (
        <button
          type="button"
          data-testid="checklist-ver-todos"
          onClick={() => setExpandido(true)}
          className="mt-2 inline-flex min-h-11 items-center px-2 text-sm font-medium text-forest underline-offset-2 hover:underline"
        >
          Ver todos os itens ({lista?.ocultos} a mais)
        </button>
      )}
      {check && expandido && (
        <button
          type="button"
          onClick={() => setExpandido(false)}
          className="mt-2 inline-flex min-h-11 items-center px-2 text-sm font-medium text-forest underline-offset-2 hover:underline"
        >
          Mostrar menos
        </button>
      )}
    </div>
  );
}

function Activity({ text, time }: { text: string; time: string }) {
  return (
    <li className="flex items-start gap-3">
      <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-sage" />
      <div>
        <p className="text-ink">{text}</p>
        <p className="text-xs text-muted">{time}</p>
      </div>
    </li>
  );
}

/*
 * E797: o topo, o marcador e as partes fixas do Início moram NESTE módulo de propósito — a casca (page.tsx) os importa,
 * então o código do VisaoGeral já vem com o 1º quadro. Quando o bloco de dados chega pelo fluxo, ele hidrata na hora;
 * antes, o código dele só baixava depois, e um toque nesse intervalo era segurado pelo React e a navegação se perdia
 * (t266: "Resolver agora" não saía do Início).
 */
/**
 * E797 (opção b do chat principal) — o Início em SEÇÕES. Tudo aqui pinta no 1º quadro, sem esperar leitura nenhuma:
 * o nome e o modo vêm dos hooks do quadro (no piloto, da sessão conferida no servidor).
 */

/** O topo do Início: a saudação com o primeiro nome (sem nome, neutra). */
export function InicioTopo() {
  const nome = primeiroNomeExibicao(useDisplayUser());
  return (
    <div className="mb-4" data-testid="inicio-topo">
      <p className="font-title text-lg font-semibold text-ink">{textoDoTopo(nome)}</p>
      {/* E1487, emenda variante A (Daniel, 15/12): a troca de modo é o seletor do topo do menu. O interruptor antigo do
          Início (E1467, components/painel/interruptor-modo.tsx) fica ESTACIONADO: o ficheiro existe, nada o desenha. */}
    </div>
  );
}

/** O marcador do bloco de dados enquanto ele chega (não é o esqueleto de página inteira). */
export function MarcadorSecaoInicio() {
  return (
    <section role="status" aria-label="Carregando o seu painel" aria-busy="true" className="space-y-3" data-testid="inicio-secao-carregando">
      <div className="h-6 w-56 animate-pulse rounded-lg bg-divisor" />
      <div className="h-32 animate-pulse rounded-lg bg-divisor" />
    </section>
  );
}

/**
 * E1391 (a porta): a regra do Daniel — "Publicar pedido de moradia" sempre visível no ecrã principal. A "Peça na Viva" é
 * a porta do topo dos dois inícios, logo abaixo da saudação e antes do bloco de dados: pinta no 1º quadro e nada que
 * cresce (primeiros passos, decisões, convite da foto) a empurra para baixo da dobra. Na demonstração, como antes, não há.
 */
export function InicioPorta() {
  const { mode } = useViewMode();
  const demo = useDashDemo();
  // E1467: no modo morador a porta vive no bloco de dados, logo depois do cartão da decisão (o Início abre com a decisão).
  if (demo || mode !== "owner") return null;
  return (
    <div className="mb-6" data-testid="inicio-porta">
      <InicioDonoPeca />
    </div>
  );
}

/** Conformidade morador-inicio: o "Peça na Viva" do mockup (os textos e destinos aprovados do Início do dono). */
export function PecaNaVivaMorador() {
  return (
    <section className="flex flex-col gap-4 rounded-lg border border-line bg-white p-4 sm:p-6 lg:flex-row lg:items-center" data-testid="inicio-morador-peca">
      <div className="min-w-0 lg:flex-1">
        <h2 className="font-title text-xl font-semibold text-ink">{PECA_NA_VIVA_MORADOR.titulo}</h2>
        <p className="mt-1 text-sm text-muted">{PECA_NA_VIVA_MORADOR.texto}</p>
      </div>
      <div className="flex flex-col gap-3 sm:flex-row">
        <ButtonLink href={PECA_NA_VIVA_MORADOR.principal.href} variant="outline" data-testid="inicio-morador-pedido">
          {PECA_NA_VIVA_MORADOR.principal.rotulo}
        </ButtonLink>
        <ButtonLink href={PECA_NA_VIVA_MORADOR.secundario.href} variant="outline" data-testid="inicio-morador-servico">
          {PECA_NA_VIVA_MORADOR.secundario.rotulo}
        </ButtonLink>
      </div>
    </section>
  );
}

/** As partes fixas do Início: no modo dono, as Ferramentas (a Peça na Viva é a porta do topo, InicioPorta). */
export function InicioFixo() {
  const { mode } = useViewMode();
  const demo = useDashDemo();
  if (mode !== "owner" || demo) return null;
  return <InicioDonoFixo />;
}

/**
 * Frente (c) do fecho do menu (§45/§46): o que o servidor do Início desenha só no modo proprietário (ex.: os anúncios fora
 * da busca). No modo morador e na demonstração, nada.
 */
export function SoNoModoDono({ children }: { children: React.ReactNode }) {
  const { mode } = useViewMode();
  const demo = useDashDemo();
  return mode === "owner" && !demo ? <>{children}</> : null;
}

/**
 * Frente (c): o aviso "Não foi possível ler agora" do Início nomeia só as leituras do modo aberto (achado nº 24). Falhou
 * só o que é do outro modo: nenhum aviso aqui (o Início desse modo avisa quando for aberto).
 */
export function AvisoSemLeituraDoModo({ fontes }: { fontes: FonteDoInicio[] }) {
  const { mode } = useViewMode();
  const aviso = avisoSemLeituraDoModo(fontes, mode);
  if (!aviso) return null;
  return (
    <p role="alert" data-testid="inicio-sem-leitura" className="mb-4 rounded-xl border border-line bg-white px-4 py-3 text-sm text-amber-800">
      {aviso}
    </p>
  );
}
