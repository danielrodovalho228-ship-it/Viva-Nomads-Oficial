import Link from "next/link";
import { cn } from "@/lib/utils";
import { ArrowUpRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { IlustracaoViva } from "@/components/ilustracoes/ilustracao-viva";
import type { NomeIlustracao } from "@/lib/ilustracoes/nomes";
import { FinalidadeDaPagina, NomeDaPagina } from "./nome-da-pagina";

/**
 * Placeholder padrão "Em construção" — SEMPRE dentro da casca do dashboard.
 *
 * REGRA DEFINITIVA (QA 10/07, revoga a anterior): este placeholder é EXCLUSIVO
 * para rota que AINDA NÃO EXISTE no código (nasce apontada no menu antes da
 * tela). Página JÁ CONSTRUÍDA **nunca** regride para este placeholder — na
 * dúvida, pergunte antes de rebaixar. (Simulador, ROI, Orçamentos e Garantias
 * já existem e renderizam a ferramenta real; foram reativados após uma
 * regressão que os havia trocado por este placeholder.)
 */
export function EmConstrucao({
  title,
  text = "Estamos finalizando esta área. Em breve ela aparece aqui, dentro do seu painel.",
}: {
  title: string;
  text?: string;
}) {
  return (
    <>
      <PageTitle title={title} subtitle="Em construção" />
      <EmptyState
        ilustracao="reparo"
        title="Em construção"
        text={text} action={<ButtonLink href="/dashboard" variant="secondary" size="sm">Voltar ao Início</ButtonLink>} />
    </>
  );
}

/**
 * Título das telas logadas (Prompt 42, item 2): título, subtítulo curto e uma ação opcional — sem faixa de foto.
 * A capa fotográfica ocupava um quarto da tela sem informação nenhuma; as páginas públicas seguem com as fotos delas.
 */
export function PageTitle({
  title,
  subtitle,
  subtituloDaTela,
  action,
}: {
  title: string;
  subtitle?: string;
  /** Nas ferramentas: a frase da tela do mockup com os dados da conta (decisão do Gerente, 14/12). */
  subtituloDaTela?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3 sm:mb-8 sm:gap-4">
      <div className="min-w-0">
        {/* E1472 (3): nas ferramentas, o nome do cartão e a finalidade dele (a fonte única, pelo caminho). */}
        <h1 className="font-title text-2xl font-semibold text-ink sm:text-[28px]" data-titulo-pagina>
          <NomeDaPagina padrao={title} />
        </h1>
        <FinalidadeDaPagina padrao={subtitle} daTela={subtituloDaTela} />
      </div>
      {action}
    </div>
  );
}

export function StatCard({
  label,
  value,
  icon: Icon,
  href,
  hint,
}: {
  label: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  /** Opcional: transforma o card num atalho para a seção correspondente. */
  href?: string;
  /** Opcional: contexto curto sob o número (comparação ou próxima ação). */
  hint?: string;
}) {
  // Compacto no mobile (ADENDO item 1): rótulo pequeno + ícone reduzido + número
  // menor, padding enxuto (~72px de altura) para caber 3 numa linha a 390px. A
  // partir de sm volta ao card cheio. Rótulo trunca para não quebrar a grade.
  const body = (
    <>
      <div className="flex items-center justify-between gap-2">
        {/* Varredura 31/10: a 390 o rótulo cortava ("Manutenções em abe…", "Receita mensal em vigên…"); vai em até 2
            linhas. */}
        <span className="line-clamp-2 min-w-0 text-xs leading-tight text-muted sm:text-sm" data-testid="stat-rotulo">
          {label}
        </span>
        <Icon className="h-4 w-4 shrink-0 text-sage sm:h-5 sm:w-5" />
      </div>
      <p className="mt-1 font-title text-xl font-semibold text-forest sm:mt-2 sm:text-2xl" data-testid="stat-valor">
        {value}
      </p>
      {hint && (
        <p data-testid="stat-hint" className="mt-1 text-xs leading-snug text-muted">
          {hint}
        </p>
      )}
    </>
  );
  if (href) {
    return (
      <Link data-cartao
        href={href}
        className="group relative block h-full rounded-xl border border-sage-200 bg-white p-3 transition-colors hover:border-sage sm:p-4"
      >
        {body}
        <ArrowUpRight className="absolute bottom-3 right-3 hidden h-4 w-4 text-sage-200 transition-colors group-hover:text-sage sm:bottom-4 sm:right-4 sm:block" />
      </Link>
    );
  }
  return <div data-cartao className="h-full rounded-xl border border-sage-200 bg-white p-3 sm:p-4">{body}</div>;
}

export function Panel({
  title,
  children,
  className,
  ...resto
}: {
  title?: string;
  children: React.ReactNode;
  className?: string;
} & Omit<React.HTMLAttributes<HTMLElement>, "title" | "children" | "className">) {
  // Container-base do painel: padding compacto no mobile (ADENDO item 5 — token
  // central, não correção tela a tela), espaçoso a partir de sm. `min-w-0` é
  // essencial: como item de grid/flex, sem ele o padrão `min-width:auto` deixa
  // conteúdo com `truncate` (nowrap) esticar a coluna além da viewport — era a
  // origem do scroll horizontal a 390px na lista "Imóveis recomendados".
  return (
    <section {...resto} data-cartao className={cn("min-w-0 rounded-xl border border-sage-200 bg-white p-4 sm:p-6", className)}>
      {title && <h2 className="mb-3 font-title text-lg font-semibold text-ink sm:mb-4">{title}</h2>}
      {children}
    </section>
  );
}

/**
 * Estado vazio (Prompt 48): uma frase do que acontece aqui e o PRÓXIMO PASSO (obrigatório). Sem ilustração genérica
 * de "nada aqui" — no máximo o ícone pequeno da área, em cinza. Fila do admin vazia usa <FilaVazia> (com a data da
 * última decisão).
 * Exceção (E1374, Gerente 09/12, nos termos da dos Favoritos da E1370): com `ilustracao`, um desenho da família da
 * Viva em cima e tudo ao centro, no lugar do ícone. Só nomes da família (NomeIlustracao); nada de desenho genérico.
 */
export function EmptyState({
  icon: Icon,
  ilustracao,
  title,
  text,
  action,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  ilustracao?: NomeIlustracao;
  title: string;
  text: string;
  action: React.ReactNode;
}) {
  return (
    <div data-cartao data-testid="estado-vazio" className="rounded-xl border border-line bg-white p-6 sm:p-8">
      <div className={ilustracao ? "flex flex-col items-center text-center" : "flex items-start gap-3"}>
        {ilustracao ? (
          <IlustracaoViva nome={ilustracao} className="h-24 w-32" />
        ) : (
          Icon && (
            <span data-testid="estado-vazio-icone" className="mt-1 shrink-0 text-muted" aria-hidden>
              <Icon className="h-5 w-5" />
            </span>
          )
        )}
        <div className={ilustracao ? "mt-4 flex min-w-0 flex-col items-center" : "min-w-0"}>
          {/* Varredura 01/11: h2 — o estado vazio vem logo abaixo do h1 da tela (antes h3 pulava um nível). */}
          <h2 className="font-title text-base font-semibold text-ink">{title}</h2>
          <p className="mt-1 max-w-md text-sm text-muted">{text}</p>
          <div className="mt-4" data-testid="estado-vazio-acao">
            {action}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Fila do admin vazia (Prompt 48): "Nada pendente." com a data da última decisão tomada nessa fila (quando houver).
 */
export function FilaVazia({ ultimaDecisao, texto }: { ultimaDecisao?: string | null; texto?: string }) {
  const quando = ultimaDecisao ? new Date(ultimaDecisao) : null;
  const data =
    quando && !Number.isNaN(quando.getTime())
      ? quando.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })
      : null;
  return (
    <div data-cartao data-testid="fila-vazia" className="rounded-xl border border-line bg-white p-6">
      <p className="font-title text-base font-semibold text-ink">Nada pendente.</p>
      <p className="mt-1 text-sm text-muted" data-testid="fila-vazia-ultima">
        {texto ?? (data ? `Última decisão em ${data} (horário de Brasília).` : "Nenhuma decisão registrada nesta fila ainda.")}
      </p>
    </div>
  );
}
