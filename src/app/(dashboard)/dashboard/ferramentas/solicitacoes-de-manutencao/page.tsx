import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";
import { PageTitle } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { minhasSolicitacoes } from "@/lib/data/manutencao-actions";
import { linhasManutencao, CTA_MANUTENCAO, CTX_MANUTENCAO, HREF_FILA, REGRA_PRAZOS, SEM_CHAMADOS } from "@/lib/ferramentas/manutencao-tela";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/ferramentas/solicitacoes-de-manutencao"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const TOM: Record<string, string> = { urgente: "text-red-700", vencido: "text-red-700", fechado: "text-forest", andamento: "text-ink", aberto: "text-ink" };

/**
 * E1472 (1) e E1477 (tela 19 do mockup): a ferramenta Solicitações de manutenção, do dono. A lista compacta dos chamados
 * das suas casas (a fila do E1470, um estado por linha), a regra dos prazos e "Abrir os chamados" para a fila inteira.
 * Uma falha de leitura diz que não leu, nunca "nenhum chamado".
 */
export default async function ManutencaoFerramentaPage() {
  const lidas = await minhasSolicitacoes().catch(() => undefined);
  const linhas = lidas ? linhasManutencao(lidas.comoDono, new Date()) : [];
  return (
    <div data-testid="ferramenta-manutencao">
      <PageTitle title={nomeDaFerramenta("/dashboard/ferramentas/solicitacoes-de-manutencao")} subtitle={CTX_MANUTENCAO} />
      <div data-cartao className="rounded-xl border border-sage-200 bg-white" data-testid="manutencao-lista">
        {lidas === undefined ? (
          <p className="p-4 text-sm text-muted" role="status" data-testid="manutencao-indisponivel">
            Não conseguimos ler os chamados agora. Tente de novo em instantes.
          </p>
        ) : linhas.length === 0 ? (
          <p className="p-4 text-sm text-muted" data-testid="manutencao-vazio">
            {SEM_CHAMADOS}
          </p>
        ) : (
          <ul className="divide-y divide-divisor">
            {linhas.map((l) => (
              <li key={l.id} className="flex min-h-11 items-center justify-between gap-3 p-4" data-testid="manutencao-linha">
                <span className="min-w-0">
                  <span className="block font-semibold text-ink">{l.titulo}</span>
                  <span className="block text-sm text-muted">{l.detalhe}</span>
                </span>
                <span className={cn("shrink-0 text-sm font-semibold", TOM[l.tom])} data-testid="manutencao-estado">
                  {l.estado}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="mt-4 text-sm text-muted">{REGRA_PRAZOS}</p>
      <ButtonLink href={HREF_FILA} variant="primary" className="mt-4 w-full">
        {CTA_MANUTENCAO}
      </ButtonLink>
    </div>
  );
}
