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
  Tag,
  ChartColumnIncreasing,
  FileSpreadsheet,
} from "lucide-react";
import { PageTitle } from "@/components/dashboard/primitives";
import { REGRA_CAUCAO } from "@/lib/caucao-regra";
import { CAUCAO_ONDE_FICA } from "@/lib/caucao-estado";
import { GRUPOS_FERRAMENTAS, ferramentasVisiveis, IMPORTAR_CALENDARIO, SEM_CASA_DIA, type FerramentaDoDono } from "@/config/ferramentas-dono";
import { ButtonLink } from "@/components/ui/button";
import { temImovelAnunciado } from "@/lib/data/menu-actions";

/*
  E1471 (ferramentas do proprietário). Fatia 5 (aditamento do Gerente de 12/12/2026: os mockups unidos com a página
  viva): a tela 1 com os quatro grupos — Análise e cálculo; Fechamento e documentos; Proteção e garantias; Para operar —
  e as 20 ferramentas, desenhados da FONTE ÚNICA (config/ferramentas-dono.ts), a mesma do cartão do Início e do grupo
  Ferramentas do menu. Os Ganhos estão sempre dentro (para quem tem casa). Sem casa (tela 11): as três de decidir e o
  bloco do dia a dia com o convite a anunciar.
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
  comparar: Columns3,
  "preco-justo": Tag,
  desempenho: ChartColumnIncreasing,
  orcamentos: FileText,
  fechamento: FileSignature,
  contratos: Receipt,
  recibos: ReceiptText,
  agenda: CalendarDays,
  garantias: ShieldCheck,
  verificacao: BadgeCheck,
  solicitacoes: Wrench,
  "seguro-incendio": Flame,
  ganhos: Wallet,
  resumo: FileSpreadsheet,
  respostas: MessageSquareText,
  "mensagens-programadas": CalendarClock,
};

// E1110 (texto regulado): o cartão da garantia diz a caução pela frase-fonte (REGRA_CAUCAO), e onde fica pela frase
// única da caução (CAUCAO_ONDE_FICA; decisão do Gerente, ronda de 14/12: governa todas as superfícies).
const CAUCAO_DA_GARANTIA = `Caução Viva: ${REGRA_CAUCAO}, devolvível · ${CAUCAO_ONDE_FICA}.`;
const daFonte = (f: FerramentaDoDono, texto = f.id === "garantias" ? CAUCAO_DA_GARANTIA : f.descricao): Ferramenta => ({
  href: f.href,
  titulo: f.rotulo,
  texto,
  icone: ICONE[f.id],
  status: f.status,
});

// F0-6 (Pista 4, 14/12): a grade do mockup é 1fr 1fr — o cartão sozinho de um grupo fica numa coluna, não estica.
const GRADE = "grid gap-3 sm:grid-cols-2 sm:gap-4";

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
    <Link href={f.href} data-testid={testid} data-cartao className={`${base} min-h-11 transition-colors hover:bg-surface-2`}>
      {corpo}
    </Link>
  ) : (
    <div data-testid={testid} data-cartao className={base}>
      {corpo}
    </div>
  );
}

export default async function FerramentasPage() {
  // Cura da Pista 3 (#4662): a mesma leitura do menu (temImovelAnunciado); sem casa, só as de decidir. Uma falha de
  // leitura não vira "sem casa": mostra tudo, como antes. Tela 11 (sem casas): as de decidir e o dia a dia por nascer.
  const temImovel = await temImovelAnunciado({ exigir: true }).catch(() => true);
  const semCasa = !temImovel;

  if (semCasa) {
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
                <EntradaFerramenta key={f.id} f={daFonte(f, f.textoSemCasa)} />
              ))}
            </div>
          </section>
          <section data-cartao aria-labelledby="grupo-dia-sem-casa" className="rounded-xl border border-sage-200 bg-white p-4 sm:p-6" data-testid="ferramentas-sem-casa">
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
          const itens = ferramentasVisiveis({ temImovel }).filter((f) => f.grupo === g.id).map((f) => daFonte(f));
          if (itens.length === 0) return null; // um grupo sem entradas não aparece vazio
          return (
            <section key={g.id} aria-labelledby={`grupo-${g.id}`} data-testid="ferramentas-grupo" data-grupo={g.id}>
              <div className="mb-3">
                <h2 id={`grupo-${g.id}`} className="font-title text-lg font-semibold text-ink">
                  {g.titulo}
                </h2>
                <p className="text-sm text-muted">{g.texto}</p>
              </div>
              {/* Pista 4, ronda 7: as linhas compactas do mockup, 2 colunas no computador — sem fotografia de banco. */}
              <div className={GRADE}>
                {itens.map((f) => (
                  <EntradaFerramenta key={f.titulo} f={f} />
                ))}
              </div>
            </section>
          );
        })}

        {/* E1472 (1): importar o calendário do Airbnb/Booking tem a página dele (antes caía em Meus imóveis). */}
        <Link href={IMPORTAR_CALENDARIO.href} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-forest underline underline-offset-4" data-testid="atalho-importar-calendario">
          Importar calendário do Airbnb ou Booking
          <ArrowRight className="h-4 w-4" />
        </Link>

        <p className="text-sm text-muted" data-testid="ferramentas-nada-escondido">
          Nenhuma ferramenta fica escondida: o que está aqui está também no menu, no grupo Ferramentas.
        </p>

        <p data-cartao className="flex items-start gap-2 rounded-xl border border-sage-200 bg-surface-2 px-4 py-3 text-sm text-muted">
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
