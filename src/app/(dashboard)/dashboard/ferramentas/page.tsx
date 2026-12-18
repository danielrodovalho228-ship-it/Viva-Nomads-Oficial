import Image from "next/image";
import { TextoDoModo } from "@/components/painel/texto-do-modo";
import { TEXTOS_FERRAMENTAS } from "@/lib/painel/textos-por-modo";
import Link from "@/components/ui/link";
import {
  TrendingUp,
  Calculator,
  FileText,
  FileSignature,
  Receipt,
  CalendarDays,
  Flame,
  ShieldCheck,
  Wrench,
  BadgeCheck,
  ArrowRight,
  Lock,
  Sparkles,
  MessageSquareText,
  CalendarClock,
  Wallet,
} from "lucide-react";
import { PageTitle } from "@/components/dashboard/primitives";
import { FOTOS_FERRAMENTAS } from "@/components/dashboard/capas";
import { BRAND_BLUR } from "@/lib/media";
import { PREVIAS_FOTOS } from "@/lib/previas-fotos";
import { REGRA_CAUCAO } from "@/lib/caucao-regra";
import { NO_CELULAR } from "@/lib/fotos/sizes-no-celular";
import { ROTULO_FERRAMENTA_PARTILHADA } from "@/lib/papel/modo-da-entrada";

/*
  Central de Ferramentas (ampliação da ordem 9f3085d8). Três grupos, quatro
  ferramentas reais em cada: foto do grupo ao lado de uma grade 2×2 de cards
  da mesma altura. Ferramenta ainda sem parceiro aparece como card de status,
  sem link e sem botão.
*/

interface Ferramenta {
  /** Sem href = card informativo (em estruturação). */
  href?: string;
  titulo: string;
  texto: string;
  icone: React.ComponentType<{ className?: string }>;
  acao?: string;
  status?: string;
}

interface Grupo {
  id: keyof typeof FOTOS_FERRAMENTAS;
  titulo: string;
  itens: [Ferramenta, Ferramenta, Ferramenta] | [Ferramenta, Ferramenta, Ferramenta, Ferramenta];
}

const GRUPOS: Grupo[] = [
  {
    id: "analise",
    titulo: "Análise & cálculo",
    itens: [
      {
        // E294: o Simulador de rentabilidade e a Calculadora de ROI viraram um cálculo só, com os números do dono.
        href: "/dashboard/simulador",
        titulo: "Simulador do imóvel",
        texto: "Com os seus números: quanto o imóvel rende por mês, a comparação com o contrato tradicional, o payback e o ROI da mobília.",
        icone: TrendingUp,
      },
      {
        href: "/dashboard/carteira",
        titulo: "Análise da carteira",
        texto: "Com 3 imóveis ativos ou mais: ocupação, receita e vencimentos de todos juntos.",
        icone: Calculator,
      },
      {
        // E292-bis: o simulador de imposto saiu (a Viva não calcula imposto com regra própria). No lugar, o desempenho de
        // cada anúncio (antes só um atalho de texto abaixo da grade), para a grade 2×2 seguir par.
        href: "/dashboard/imoveis",
        titulo: "Desempenho do anúncio",
        texto: "Visitas, interessados e a nota de qualidade de cada anúncio, em Anúncios.",
        icone: TrendingUp,
      },
      {
        // E1467 (cura da ronda de produção, 12/12): Ganhos sempre alcançável pelo mesmo caminho (/dashboard/ganhos) — o
        // atalho do Início, o menu (Contratos e garantias) e este cartão. A grade volta a 2×2.
        href: "/dashboard/ganhos",
        titulo: "Ganhos",
        texto: "O valor mensal de cada contrato em vigência ou a começar, somado, contrato a contrato.",
        icone: Wallet,
      },
      // E495: o cartão "Recibos e notas" saiu — era a segunda porta para a tela de recibos; a que fica é
      // Contratos › Recibos e notas. Com 3 cartões, o último ocupa a linha inteira (grade par, sem buraco).
    ],
  },
  {
    id: "fechamento",
    titulo: "Fechamento & documentos",
    itens: [
      {
        href: "/dashboard/orcamentos",
        titulo: "Orçamentos",
        texto: "Monte e envie propostas numeradas para os interessados.",
        icone: FileText,
      },
      {
        href: "/dashboard/fechamento",
        titulo: "Fechamento",
        texto: "Verificação, garantia, serviços e contrato — em um fluxo só.",
        icone: FileSignature,
      },
      {
        href: "/dashboard/contratos",
        titulo: "Contratos & blocos",
        texto: "Acompanhe os blocos e registre os recebimentos que você declara.",
        icone: Receipt,
      },
      {
        // Prompt 23: a Agenda entra na grade 2×2 (a conferência de entrada segue no menu, em Contratos).
        href: "/dashboard/agenda",
        titulo: "Agenda",
        texto: "Visitas, entradas, saídas e datas bloqueadas de todos os imóveis num calendário só.",
        icone: CalendarDays,
      },
    ],
  },
  {
    id: "protecao",
    titulo: "Proteção & garantias",
    itens: [
      {
        href: "/dashboard/garantias",
        titulo: "Garantia locatícia",
        // E1110 (ORDEM-494): a regra da caução pela frase-fonte (lib/caucao-regra.ts), não a antiga "por bloco".
        texto: `Caução Viva: ${REGRA_CAUCAO}, devolvível — o dinheiro nunca fica com a plataforma.`,
        icone: ShieldCheck,
      },
      {
        href: "/dashboard/verificacao",
        titulo: "Verificação de identidade",
        texto: "Documento e prova de vida para fechar com quem é quem diz ser.",
        icone: BadgeCheck,
      },
      {
        href: "/dashboard/solicitacoes",
        titulo: "Solicitações de manutenção",
        texto: "Problema reportado com foto, resposta e solução — tudo no histórico do contrato.",
        icone: Wrench,
      },
      {
        titulo: "Seguro incêndio",
        texto: "Proteção contra incêndio do imóvel. A contratação via parceiro está em estruturação.",
        icone: Flame,
        status: "Em estruturação",
      },
    ],
  },
];

/** Prompt 55-E2: ferramentas do dia a dia (fora da grade 3 × 4 com foto). */
const OPERAR: { href: string; titulo: string; texto: string; acao: string; icone: React.ComponentType<{ className?: string }> }[] = [
  {
    href: "/dashboard/respostas-rapidas",
    titulo: "Respostas rápidas",
    texto: "Até 20 respostas salvas para usar na conversa com 1 toque. A mensagem do seu anúncio vem primeiro.",
    acao: "Abrir respostas",
    icone: MessageSquareText,
  },
  {
    href: "/dashboard/contratos",
    titulo: "Mensagens programadas",
    texto: "Abra a estadia em Contratos. Em cada uma: 7 dias antes da entrada, no dia da entrada e no dia da saída. Nada sai entre 22h e 7h.",
    acao: "Ver contratos",
    icone: CalendarClock,
  },
];

function CardFerramenta({ f }: { f: Ferramenta }) {
  const corpo = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span
          className={
            f.href
              ? "grid h-10 w-10 place-items-center rounded-xl bg-sage-100 text-forest"
              : "grid h-10 w-10 place-items-center rounded-xl bg-amber-50 text-amber-700"
          }
        >
          <f.icone className="h-5 w-5" />
        </span>
        {f.status && (
          <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700">
            <Lock className="h-3 w-3" /> {f.status}
          </span>
        )}
      </div>
      <h3 className="mt-3 line-clamp-2 min-h-[2.75rem] font-title font-semibold text-ink">{f.titulo}</h3>
      <p className="mt-1 flex-1 text-sm text-muted">{f.texto}</p>
      {f.href ? (
        <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-forest">
          {f.acao ?? "Abrir"}
          <ArrowRight className="h-4 w-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
        </span>
      ) : (
        <span className="mt-3 text-sm font-medium text-muted">Via parceiro — em breve</span>
      )}
    </>
  );
  const base = "flex h-full flex-col rounded-xl border border-sage-200 bg-white p-4";
  return f.href ? (
    <Link
      href={f.href}
      data-testid="ferramenta-card"
      className={`group ${base} transition-colors hover:border-sage hover:bg-surface-2`}
    >
      {corpo}
    </Link>
  ) : (
    <div data-testid="ferramenta-card" className={base}>
      {corpo}
    </div>
  );
}

export default function FerramentasPage() {
  return (
    <div>
      <PageTitle
        title="Ferramentas"
        // Frente (c), PR 2: o texto fala com o modo aberto (os cartões são os mesmos nos dois modos).
        subtitle={<TextoDoModo textos={TEXTOS_FERRAMENTAS.subtitulo} />}
        // §44, troca silenciosa: ferramenta partilhada — abre no modo em uso (não troca) e diz que serve os dois papéis.
        action={
          <span className="inline-flex items-center rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-forest" data-testid="ferramenta-partilhada">
            {ROTULO_FERRAMENTA_PARTILHADA}
          </span>
        }
      />

      <div className="space-y-12">
        {GRUPOS.map((g) => {
          const foto = FOTOS_FERRAMENTAS[g.id];
          return (
            <section key={g.id} aria-labelledby={`grupo-${g.id}`} data-testid="ferramentas-grupo">
              <div className="mb-4">
                <h2 id={`grupo-${g.id}`} className="font-title text-xl font-semibold text-ink">
                  {g.titulo}
                </h2>
                <p className="text-sm text-muted" data-testid="ferramentas-grupo-texto">
                  <TextoDoModo textos={TEXTOS_FERRAMENTAS[g.id]} />
                </p>
              </div>
              <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <div className="relative aspect-[16/7] overflow-hidden rounded-xl bg-surface-2 lg:aspect-auto lg:min-h-full">
                  <Image
                    src={foto.src}
                    alt={foto.alt}
                    fill
                    sizes={`(min-width: 1024px) 30vw, (min-width: 640px) 100vw, ${NO_CELULAR.ferramentas}`}
                    placeholder="blur"
                    // E170: a própria foto borrada enquanto carrega (o BRAND_BLUR liso parecia uma caixa vazia).
                    blurDataURL={PREVIAS_FOTOS[foto.src] ?? BRAND_BLUR}
                    priority={g.id === GRUPOS[0].id}
                    className="object-cover"
                  />
                </div>
                <div className="grid gap-4 sm:auto-rows-fr sm:grid-cols-2 sm:[&>:last-child:nth-child(odd)]:col-span-full">
                  {g.itens.map((f) => (
                    <CardFerramenta key={f.titulo} f={f} />
                  ))}
                </div>
              </div>
              {/* Prompt 53: importar o calendário do Airbnb/Booking fica no calendário de cada imóvel (editor). */}
              {g.id === "fechamento" && (
                <Link href="/dashboard/imoveis" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-forest underline underline-offset-4" data-testid="atalho-importar-calendario">
                  Importar calendário do Airbnb ou Booking
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
              {/* E495: o atalho "Informe para o IR" (Prompt 39-B1) saiu com o cartão — o informe fica em Contratos › Recibos e notas. */}
            </section>
          );
        })}

        {/* Prompt 55-E2: "Para operar" — o dia a dia das conversas e das estadias. */}
        <section aria-labelledby="grupo-operar" data-testid="ferramentas-operar">
          <div className="mb-4">
            <h2 id="grupo-operar" className="font-title text-xl font-semibold text-ink">
              Para operar
            </h2>
            <p className="text-sm text-muted">
              <TextoDoModo textos={TEXTOS_FERRAMENTAS.operar} />
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {OPERAR.map((f) => (
              <Link
                key={f.titulo}
                href={f.href}
                data-testid="ferramenta-operar"
                className="group flex h-full flex-col rounded-xl border border-sage-200 bg-white p-4 transition-colors hover:border-sage hover:bg-surface-2"
              >
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-sage-100 text-forest">
                  <f.icone className="h-5 w-5" />
                </span>
                <h3 className="mt-3 font-title font-semibold text-ink">{f.titulo}</h3>
                <p className="mt-1 flex-1 text-sm text-muted">{f.texto}</p>
                <span className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-forest">
                  {f.acao}
                  <ArrowRight className="h-4 w-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5" />
                </span>
              </Link>
            ))}
          </div>
        </section>

        <p className="flex items-start gap-2 rounded-xl border border-sage-200 bg-surface-2 px-4 py-3 text-sm text-muted">
          <Sparkles className="mt-1 h-4 w-4 shrink-0 text-sage" />
          Em todas as ferramentas, a Viva Nomads <strong>calcula, conecta e documenta</strong> — o
          dinheiro (valor mensal, caução, seguros) vai direto ao proprietário, à poupança da caução ou ao
          parceiro. A plataforma nunca retém valores.
        </p>
      </div>
    </div>
  );
}
