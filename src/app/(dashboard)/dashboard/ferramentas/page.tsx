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
import { REGRA_CAUCAO } from "@/lib/caucao-regra";
import { GRUPOS_FERRAMENTAS, ferramentasVisiveis, SEM_CASA_DIA, type FerramentaDoDono } from "@/config/ferramentas-dono";
import { ButtonLink } from "@/components/ui/button";
import { temImovelAnunciado } from "@/lib/data/menu-actions";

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

/** Pista 4, ronda 7: as entradas em 2 colunas no computador e numa coluna no celular (mockup d1 e tela 1). */
const GRADE = "grid gap-3 sm:grid-cols-2 sm:gap-4 sm:[&>:last-child:nth-child(odd)]:col-span-full";

/**
 * Pista 4, ronda 7: a forma do mockup — uma linha compacta com o ícone num quadrado verde-claro, o título, a descrição e
 * o "›" (sem "Abrir →" nem fotografia de banco). Sem href, a entrada informa (em estruturação).
 */
function EntradaFerramenta({ f, testid = "ferramenta-card" }: { f: Ferramenta; testid?: string }) {
  const corpo = (
    <>
      <span
        className={
          f.href
            ? "grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-sage-100 text-forest"
            : "grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-50 text-amber-700"
        }
      >
        <f.icone className="h-5 w-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block font-title text-base font-semibold text-ink">{f.titulo}</span>
        <span className="mt-1 block text-sm leading-snug text-muted">{f.texto}</span>
        {f.status && <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">{f.status}</span>}
      </span>
      {f.href && (
        <span aria-hidden className="shrink-0 text-lg font-semibold leading-none text-forest">
          ›
        </span>
      )}
    </>
  );
  const base = "flex items-start gap-3 rounded-xl border border-sage-200 bg-white p-4";
  return f.href ? (
    <Link href={f.href} data-testid={testid} className={`${base} min-h-11 transition-colors hover:bg-surface-2`}>
      {corpo}
    </Link>
  ) : (
    <div data-testid={testid} className={base}>
      {corpo}
    </div>
  );
}

export default async function FerramentasPage() {
  // Cura da Pista 3 (#4662): a mesma leitura do menu (temImovelAnunciado); sem casa, só as de decidir. Uma falha de
  // leitura não vira "sem casa": mostra tudo, como antes.
  const temImovel = await temImovelAnunciado({ exigir: true }).catch(() => true);

  // Pista 4, ronda 7 — tela 11 do mockup (sem casas ainda): as que já funcionam e o dia a dia por nascer, com o convite.
  if (!temImovel) {
    return (
      <div>
        <PageTitle title="Ferramentas" subtitle="Ainda não tem casas ativas. As ferramentas de decidir já funcionam; as do dia a dia nascem com a primeira casa." />
        <div className="space-y-8">
          <section aria-labelledby="grupo-decidir-ja" data-testid="ferramentas-grupo" data-grupo="decidir">
            <h2 id="grupo-decidir-ja" className="mb-3 font-title text-lg font-semibold text-ink">
              Para decidir, já
            </h2>
            <div className={GRADE}>
              {ferramentasVisiveis({ temImovel: false }).map((f) => (
                <EntradaFerramenta key={f.id} f={{ href: f.href, titulo: f.rotulo, texto: f.textoSemCasa ?? f.descricao, icone: ICONE[f.id] }} />
              ))}
            </div>
          </section>
          <section aria-labelledby="grupo-dia-sem-casa" className="rounded-xl border border-sage-200 bg-white p-4 sm:p-6" data-testid="ferramentas-sem-casa">
            <h2 id="grupo-dia-sem-casa" className="font-title text-lg font-semibold text-ink">
              Para o dia a dia
            </h2>
            <p className="mt-1 text-sm text-muted">{SEM_CASA_DIA}</p>
            <ButtonLink href="/dashboard/imoveis/novo" variant="primary" size="sm" className="mt-4">
              Anunciar a minha casa
            </ButtonLink>
          </section>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageTitle title="Ferramentas" subtitle="Tudo o que o ajuda a decidir e a cuidar das suas casas, num sítio só." />

      <div className="space-y-8">
        {GRUPOS_FERRAMENTAS.map((g) => {
          const itens: Ferramenta[] = ferramentasVisiveis({ temImovel }).filter((f) => f.grupo === g.id).map((f) => ({ href: f.href, titulo: f.rotulo, texto: f.descricao, icone: ICONE[f.id] }));
          if (itens.length === 0) return null; // um grupo sem entradas não aparece vazio
          return (
            <section key={g.id} aria-labelledby={`grupo-${g.id}`} data-testid="ferramentas-grupo" data-grupo={g.id}>
              <div className="mb-3">
                <h2 id={`grupo-${g.id}`} className="font-title text-lg font-semibold text-ink">
                  {g.titulo}
                </h2>
                <p className="text-sm text-muted">{g.texto}</p>
              </div>
              <div className={GRADE}>
                {itens.map((f) => (
                  <EntradaFerramenta key={f.titulo} f={f} />
                ))}
              </div>
            </section>
          );
        })}

        {/* E1471, F1: o resto do painel do dono, alcançável daqui (não é ferramenta do conjunto). */}
        <section aria-labelledby="grupo-tambem" data-testid="ferramentas-tambem">
          <div className="mb-3">
            <h2 id="grupo-tambem" className="font-title text-lg font-semibold text-ink">
              Também no seu painel
            </h2>
            <p className="text-sm text-muted">Do orçamento ao contrato assinado, e o que dá segurança à locação.</p>
          </div>
          <div className={GRADE}>
            {TAMBEM.map((f) => (
              <EntradaFerramenta key={f.titulo} f={f} />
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
          <div className="mb-3">
            <h2 id="grupo-operar" className="font-title text-lg font-semibold text-ink">
              Para operar
            </h2>
            <p className="text-sm text-muted">O dia a dia das conversas e das estadias, sem repetir a mesma resposta.</p>
          </div>
          <div className={GRADE} data-testid="ferramentas-operar-lista">
            {OPERAR.map((f) => (
              <EntradaFerramenta key={f.titulo} f={f} testid="ferramenta-operar" />
            ))}
          </div>
        </section>

        <p className="flex items-start gap-2 rounded-xl border border-sage-200 bg-surface-2 px-4 py-3 text-sm text-muted">
          <Sparkles className="mt-1 h-4 w-4 shrink-0 text-sage" />
          {/* Pista 4, ronda 7: o texto num bloco só — solto, cada pedaço virava uma coluna do flex a 390. */}
          <span>
            Em todas as ferramentas, a Viva Nomads <strong>calcula, conecta e documenta</strong> — o dinheiro (valor mensal,
            caução, seguros) vai direto ao proprietário, à poupança da caução ou ao parceiro. A plataforma nunca retém valores.
          </span>
        </p>
      </div>
    </div>
  );
}
