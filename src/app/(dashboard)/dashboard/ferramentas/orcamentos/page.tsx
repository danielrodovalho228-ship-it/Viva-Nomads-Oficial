import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";
import Link from "next/link";
import { PageTitle } from "@/components/dashboard/primitives";
import { StatusChip } from "@/components/propostas/status-chip";
import { interessadosParaProposta, listarPropostas } from "@/lib/data/propostas-actions";
import { linhasOrcamentos, CTX_ORCAMENTOS, REGRA_ORCAMENTOS, SEM_ORCAMENTOS } from "@/lib/ferramentas/orcamentos-tela";
import { NovoOrcamento } from "./novo-orcamento";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/ferramentas/orcamentos"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * E1472 (1) e E1474 (tela 14 do mockup): a ferramenta Orçamentos, do dono. A lista compacta dos orçamentos enviados
 * (o número, quem · a casa · o total por mês, e o estado à direita), a regra de onde o orçamento nasce e "Novo
 * orçamento" em largura total. Os filtros e o lado do morador ficam em /dashboard/orcamentos, como estavam.
 */
export default async function OrcamentosFerramentaPage() {
  const [propostas, interessados] = await Promise.all([listarPropostas({ exigir: true }), interessadosParaProposta()]);
  const linhas = linhasOrcamentos(propostas);
  return (
    <div data-testid="ferramenta-orcamentos">
      <PageTitle title={nomeDaFerramenta("/dashboard/ferramentas/orcamentos")} subtitle={CTX_ORCAMENTOS} />
      <div data-cartao className="rounded-xl border border-sage-200 bg-white" data-testid="orcamentos-lista">
        {linhas.length === 0 ? (
          <p className="p-4 text-sm text-muted" data-testid="orcamentos-vazio">
            {SEM_ORCAMENTOS}
          </p>
        ) : (
          <ul className="divide-y divide-divisor">
            {linhas.map((l) => (
              <li key={l.id} data-testid="orcamento-linha">
                <Link href={l.href} className="flex min-h-11 items-center justify-between gap-3 p-4">
                  <span className="min-w-0">
                    <span className="block font-semibold text-ink">{l.numero}</span>
                    <span className="block text-sm text-muted">{l.detalhe}</span>
                  </span>
                  <StatusChip status={l.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className="mt-4 text-sm text-muted">{REGRA_ORCAMENTOS}</p>
      <NovoOrcamento livres={interessados.filter((i) => !i.temPropostaAberta)} />
    </div>
  );
}
