import Image from "next/image";
import Link from "next/link";
import {
  TrendingUp,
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
  LayoutGrid,
  ReceiptText,
  Sofa,
  Landmark,
  Columns3,
} from "lucide-react";
import { PageTitle } from "@/components/dashboard/primitives";
import { FOTOS_FERRAMENTAS } from "@/components/dashboard/capas";
import { BRAND_BLUR } from "@/lib/media";
import { PREVIAS_FOTOS } from "@/lib/previas-fotos";
import { REGRA_CAUCAO } from "@/lib/caucao-regra";
import { GRUPOS_FERRAMENTAS, ferramentasVisiveis, type FerramentaDoDono, type GrupoFerramenta } from "@/config/ferramentas-dono";
import { ButtonLink } from "@/components/ui/button";
import { temImovelAnunciado } from "@/lib/data/menu-actions";
import { FERRAMENTAS_SEM_CASA } from "@/lib/ferramentas/comparar";

/*
  E1471, fatia 1 (ferramentas do proprietário, mockups aprovados pelo Daniel em 12/12/2026): "Todas as ferramentas" em
  dois grupos — Para decidir; Para o dia a dia — desenhados da FONTE ÚNICA (config/ferramentas-dono.ts), a mesma do
  cartão do Início e do grupo Ferramentas do menu. Os Ganhos estão sempre dentro. O que o painel tem e não é do conjunto
  (orçamentos, fechamento, contratos, garantia, verificação, manutenção, respostas rápidas) segue alcançável em "Também no
  seu painel", abaixo — nenhuma tela perde a porta.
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

const ICONE: Record<FerramentaDoDono["id"], React.ComponentType<{ className?: string }>> = {
  simulador: TrendingUp,
  mobilia: Sofa,
  impostos: Landmark,
  carteira: LayoutGrid,
  ganhos: Wallet,
  agenda: CalendarDays,
  recibos: ReceiptText,
  comparar: Columns3,
};

/** A foto de cada grupo (uma por grupo, únicas — imagens-unicas.test.ts). */
const FOTO_DO_GRUPO: Record<GrupoFerramenta, keyof typeof FOTOS_FERRAMENTAS> = { decidir: "analise", dia: "fechamento" };

/** O resto do painel do dono que não é ferramenta do conjunto: continua alcançável daqui (links, sem grade). */
const TAMBEM: Ferramenta[] = [
  { href: "/dashboard/imoveis", titulo: "Desempenho do anúncio", texto: "Visitas, interessados e a nota de qualidade de cada anúncio, em Meus imóveis.", icone: TrendingUp },
  { href: "/dashboard/orcamentos", titulo: "Orçamentos", texto: "Monte e envie propostas numeradas para os interessados.", icone: FileText },
  { href: "/dashboard/fechamento", titulo: "Fechamento", texto: "Verificação, garantia, serviços e contrato — em um fluxo só.", icone: FileSignature },
  { href: "/dashboard/contratos", titulo: "Contratos & blocos", texto: "Acompanhe os blocos e registre os recebimentos que você declara.", icone: Receipt },
  {
    href: "/dashboard/garantias",
    titulo: "Garantia locatícia",
    // E1110 (ORDEM-494): a regra da caução pela frase-fonte (lib/caucao-regra.ts), não a antiga "por bloco".
    texto: `Caução Viva: ${REGRA_CAUCAO}, devolvível — o dinheiro nunca fica com a plataforma.`,
    icone: ShieldCheck,
  },
  { href: "/dashboard/verificacao", titulo: "Verificação de identidade", texto: "Documento e prova de vida para fechar com quem é quem diz ser.", icone: BadgeCheck },
  { href: "/dashboard/solicitacoes", titulo: "Solicitações de manutenção", texto: "Problema reportado com foto, resposta e solução — tudo no histórico do contrato.", icone: Wrench },
  { titulo: "Seguro incêndio", texto: "Proteção contra incêndio do imóvel. A contratação via parceiro está em estruturação.", icone: Flame, status: "Em estruturação" },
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

export default async function FerramentasPage() {
  // Cura da Pista 3 (#4662): a mesma leitura do menu (temImovelAnunciado); sem casa, só as de decidir. Uma falha de
  // leitura não vira "sem casa": mostra tudo, como antes.
  const temImovel = await temImovelAnunciado({ exigir: true }).catch(() => true);
  // E1471, fatia 4: o estado sem casas — o grupo do dia a dia fica só com o aviso e o "Anunciar imóvel".
  const semCasa = !temImovel;
  return (
    <div>
      <PageTitle
        title="Ferramentas"
        subtitle="Tudo o que ajuda você a analisar, fechar e proteger a locação — em um só lugar."
      />

      <div className="space-y-12">
        {GRUPOS_FERRAMENTAS.map((g) => {
          const foto = FOTOS_FERRAMENTAS[FOTO_DO_GRUPO[g.id]];
          const itens: Ferramenta[] = ferramentasVisiveis({ temImovel }).filter((f) => f.grupo === g.id).map((f) => ({ href: f.href, titulo: f.rotulo, texto: f.descricao, icone: ICONE[f.id] }));
          const avisoSemCasa = semCasa && g.id === "dia";
          if (itens.length === 0 && !avisoSemCasa) return null; // um grupo sem cartões não aparece vazio
          return (
            <section key={g.id} aria-labelledby={`grupo-${g.id}`} data-testid="ferramentas-grupo" data-grupo={g.id}>
              <div className="mb-4">
                <h2 id={`grupo-${g.id}`} className="font-title text-xl font-semibold text-ink">
                  {g.titulo}
                </h2>
                <p className="text-sm text-muted">{g.texto}</p>
                {avisoSemCasa && (
                  <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl border border-sage-200 bg-white p-4" data-testid="ferramentas-sem-casa">
                    <p className="min-w-0 flex-1 text-sm text-ink">{FERRAMENTAS_SEM_CASA}</p>
                    <ButtonLink href="/dashboard/imoveis/novo" variant="secondary" size="sm">
                      Anunciar imóvel
                    </ButtonLink>
                  </div>
                )}
              </div>
              {itens.length > 0 && (
                <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <div className="relative aspect-[16/7] overflow-hidden rounded-xl bg-surface-2 lg:aspect-auto lg:min-h-full">
                  <Image
                    src={foto.src}
                    alt={foto.alt}
                    fill
                    sizes="(min-width: 1024px) 30vw, 100vw"
                    placeholder="blur"
                    // E170: a própria foto borrada enquanto carrega (o BRAND_BLUR liso parecia uma caixa vazia).
                    blurDataURL={PREVIAS_FOTOS[foto.src] ?? BRAND_BLUR}
                    priority={g.id === GRUPOS_FERRAMENTAS[0].id}
                    className="object-cover"
                  />
                </div>
                <div className="grid gap-4 sm:auto-rows-fr sm:grid-cols-2 sm:[&>:last-child:nth-child(odd)]:col-span-full">
                  {itens.map((f) => (
                    <CardFerramenta key={f.titulo} f={f} />
                  ))}
                </div>
                </div>
              )}
            </section>
          );
        })}

        {/* E1471, F1: o resto do painel do dono, alcançável daqui (não é ferramenta do conjunto). */}
        <section aria-labelledby="grupo-tambem" data-testid="ferramentas-tambem">
          <div className="mb-4">
            <h2 id="grupo-tambem" className="font-title text-xl font-semibold text-ink">
              Também no seu painel
            </h2>
            <p className="text-sm text-muted">Do orçamento ao contrato assinado, e o que dá segurança à locação.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TAMBEM.map((f) => (
              <CardFerramenta key={f.titulo} f={f} />
            ))}
          </div>
          {/* Prompt 53: importar o calendário do Airbnb/Booking fica no calendário de cada imóvel (editor). */}
          <Link href="/dashboard/imoveis" className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-forest underline underline-offset-4" data-testid="atalho-importar-calendario">
            Importar calendário do Airbnb ou Booking
            <ArrowRight className="h-4 w-4" />
          </Link>
        </section>

        {/* Prompt 55-E2: "Para operar" — o dia a dia das conversas e das estadias. */}
        <section aria-labelledby="grupo-operar" data-testid="ferramentas-operar">
          <div className="mb-4">
            <h2 id="grupo-operar" className="font-title text-xl font-semibold text-ink">
              Para operar
            </h2>
            <p className="text-sm text-muted">O dia a dia das conversas e das estadias, sem repetir a mesma resposta.</p>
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
