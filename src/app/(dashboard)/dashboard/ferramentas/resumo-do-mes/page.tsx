import { nomeDaFerramenta } from "@/config/ferramentas-dono";
import type { Metadata } from "next";
import { Download } from "lucide-react";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { Button } from "@/components/ui/button";
import { brl } from "@/lib/fiscal/documento";
import { recibosDaPessoa } from "@/lib/data/recibos";
import { ehMes, mesesComDocumento, resumoCarneLeao, rotuloMes } from "@/lib/recibos/regras";
import { hojeBR } from "@/lib/utils";
import { anoDosRecibos } from "@/lib/ferramentas/dia-a-dia";
import { GraficoMeses } from "@/components/ferramentas/graficos";

export const metadata: Metadata = { title: nomeDaFerramenta("/dashboard/ferramentas/resumo-do-mes"), robots: { index: false, follow: false } };

const campo = "h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink";

/**
 * E1472 (1): o Resumo do mês tem a página dele (antes era uma âncora em Recibos): o mês fechado, o gráfico do ano e o
 * relatório para o contador — as mesmas contas de Recibos e documentos (lib/recibos/regras), sem a lista de documentos.
 */
export default async function ResumoDoMesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const d = await recibosDaPessoa("dono", { exigir: true });
  const recibos = d?.recibos ?? [];
  const meses = mesesComDocumento(recibos);
  const mesAtual = hojeBR().slice(0, 7);
  const mesParam = typeof sp.mes === "string" ? sp.mes : "";
  const mes = ehMes(mesParam) ? mesParam : (meses[0] ?? mesAtual);
  const ano = Number(mes.slice(0, 4));
  const resumo = resumoCarneLeao(recibos, mes);
  const opcoesMes = [...new Set([mes, mesAtual, ...meses])].sort().reverse();
  return (
    <div data-testid="resumo-do-mes">
      <PageTitle title={nomeDaFerramenta("/dashboard/ferramentas/resumo-do-mes")} />
      <form method="get" className="mb-6 flex flex-wrap items-end gap-3" data-testid="resumo-filtro">
        <label className="block min-w-48 text-sm">
          <span className="mb-1 block font-medium text-ink">Mês</span>
          <select name="mes" defaultValue={mes} className={campo}>
            {opcoesMes.map((m) => (
              <option key={m} value={m}>
                {rotuloMes(m)}
              </option>
            ))}
          </select>
        </label>
        <Button type="submit" variant="secondary" size="sm" className="h-11">
          Ver
        </Button>
      </form>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <GraficoMeses meses={anoDosRecibos(recibos, ano)} titulo={`O ano de ${ano}, mês a mês`} texto="A soma dos recibos confirmados em cada mês. A caução não entra." testid="resumo-ano" destaque={mes} hrefDoMes={(m) => `?mes=${m}`} />
        <Panel title={rotuloMes(mes)} data-testid="resumo-total-mes">
          <p className="font-title text-2xl font-semibold text-ink" data-total={resumo.total}>
            {brl(resumo.total)}
          </p>
          <p className="mt-3 text-xs text-muted">Cálculo: {resumo.formula}. Caução não entra.</p>
          <a href={`/api/recibos/resumo?mes=${mes}`} className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-forest underline underline-offset-4" data-testid="resumo-pdf">
            <Download className="h-4 w-4" aria-hidden /> Baixar o relatório para o contador (PDF)
          </a>
        </Panel>
      </div>
    </div>
  );
}
