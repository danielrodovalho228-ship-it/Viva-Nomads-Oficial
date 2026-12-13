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
  Tag,
  ChartColumnIncreasing,
  FileSpreadsheet,
} from "lucide-react";
import { PageTitle } from "@/components/dashboard/primitives";
import { FOTOS_FERRAMENTAS } from "@/components/dashboard/capas";
import { BRAND_BLUR } from "@/lib/media";
import { PREVIAS_FOTOS } from "@/lib/previas-fotos";
import { REGRA_CAUCAO } from "@/lib/caucao-regra";
import { FERRAMENTAS_DONO, GRUPOS_FERRAMENTAS, IMPORTAR_CALENDARIO, ferramentasVisiveis, SEM_CASA_DIA, type FerramentaDoDono, type GrupoFerramenta } from "@/config/ferramentas-dono";
import { ButtonLink } from "@/components/ui/button";
import { listMyProperties } from "@/lib/data/properties";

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

/** A foto de cada grupo (únicas — imagens-unicas.test.ts). "Para operar" fica sem foto, como na página viva. */
const FOTO_DO_GRUPO: Partial<Record<GrupoFerramenta, keyof typeof FOTOS_FERRAMENTAS>> = { analise: "analise", fechamento: "fechamento", protecao: "protecao" };

// E1110 (texto regulado): o cartão da garantia diz a caução pela frase-fonte — o dinheiro nunca fica com a plataforma.
const CAUCAO_DA_GARANTIA = `Caução Viva: ${REGRA_CAUCAO}, devolvível — o dinheiro nunca fica com a plataforma.`;
const daFonte = (f: FerramentaDoDono, texto = f.id === "garantias" ? CAUCAO_DA_GARANTIA : f.descricao): Ferramenta => ({
  href: f.href,
  titulo: f.rotulo,
  texto,
  icone: ICONE[f.id],
  status: f.status,
});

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
  // Tela 11 (sem casas): só quando a leitura diz "nenhuma casa publicada" (uma falha não vira "sem casa").
  const casas = await listMyProperties().catch(() => null);
  // Produção dos destinos do menu (Gerente, 12/12/2026): a mesma regra de "tem casa" do grupo Ferramentas do menu
  // (qualquer imóvel da conta, como temImovelAnunciado) — antes um rascunho só dava o menu inteiro e a página sem casa.
  const semCasa = casas !== null && casas.length === 0;

  if (semCasa) {
    return (
      <div>
        <PageTitle title="Ferramentas" subtitle="Ainda não tem casas ativas. As ferramentas de decidir já funcionam; as do dia a dia nascem com a primeira casa." />
        <div className="space-y-12">
          <section aria-labelledby="grupo-decidir-ja" data-testid="ferramentas-grupo" data-grupo="decidir">
            <h2 id="grupo-decidir-ja" className="mb-4 font-title text-xl font-semibold text-ink">
              Para decidir, já
            </h2>
            <div className="grid gap-4 sm:auto-rows-fr sm:grid-cols-3">
              {ferramentasVisiveis({ temImovel: false }).map((f) => (
                <CardFerramenta key={f.id} f={daFonte(f, f.textoSemCasa)} />
              ))}
            </div>
          </section>
          <section aria-labelledby="grupo-dia-sem-casa" className="rounded-xl border border-sage-200 bg-white p-4 sm:p-6" data-testid="ferramentas-sem-casa">
            <h2 id="grupo-dia-sem-casa" className="font-title text-xl font-semibold text-ink">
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

      <div className="space-y-12">
        {GRUPOS_FERRAMENTAS.map((g) => {
          const chaveFoto = FOTO_DO_GRUPO[g.id];
          const foto = chaveFoto ? FOTOS_FERRAMENTAS[chaveFoto] : null;
          const itens = FERRAMENTAS_DONO.filter((f) => f.grupo === g.id).map((f) => daFonte(f));
          return (
            <section key={g.id} aria-labelledby={`grupo-${g.id}`} data-testid="ferramentas-grupo" data-grupo={g.id}>
              <div className="mb-4">
                <h2 id={`grupo-${g.id}`} className="font-title text-xl font-semibold text-ink">
                  {g.titulo}
                </h2>
                <p className="text-sm text-muted">{g.texto}</p>
              </div>
              {foto ? (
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
              ) : (
                <div className="grid gap-4 sm:auto-rows-fr sm:grid-cols-2 lg:grid-cols-4">
                  {itens.map((f) => (
                    <CardFerramenta key={f.titulo} f={f} />
                  ))}
                </div>
              )}
            </section>
          );
        })}

        {/* E1472 (1): importar o calendário do Airbnb/Booking tem a página dele (antes caía em Meus imóveis). */}
        <Link href={IMPORTAR_CALENDARIO.href} className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-forest underline underline-offset-4" data-testid="atalho-importar-calendario">
          {IMPORTAR_CALENDARIO.rotulo}
          <ArrowRight className="h-4 w-4" />
        </Link>

        <p className="text-sm text-muted" data-testid="ferramentas-nada-escondido">
          Nenhuma ferramenta fica escondida: o que está aqui está também no menu, no grupo Ferramentas.
        </p>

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
