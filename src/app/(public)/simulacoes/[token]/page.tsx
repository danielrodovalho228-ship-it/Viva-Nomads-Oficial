import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { MessageCircle } from "lucide-react";
import { SITE_URL } from "@/lib/site";
import { TOKEN_RE, folhaGuardada, hrefDaSimulacao, linkWhatsappDaPaginaPublica } from "@/lib/simulador-compartilhar";
import type { FolhaSimulacao, LinhaSimulacao } from "@/lib/print-simulacao";
import { buttonClasses } from "@/components/ui/button";
import { SimDisclaimer } from "@/components/simulador/ui";
import { BaixarPdfDaFolha } from "@/components/simulador/compartilhar-simulacao";

export const metadata: Metadata = {
  title: "Simulação de imóvel",
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

/**
 * E1362 (perna do compartilhamento): a página PÚBLICA do link só de leitura. Não pede login para ver. Mostra o retrato
 * guardado (a folha que o servidor calculou quando o link foi criado), com a marca da Viva, o PDF e o convite para
 * simular também. Nada da conta de quem simulou: o autor só serve para o link deixar de abrir com a conta apagada.
 */
async function lerSimulacao(token: string): Promise<{ folha: FolhaSimulacao; criadoEm: string } | null> {
  const admin = createAdminClient();
  if (!admin) return null;
  const { data } = await admin
    .from("simulacoes_compartilhadas")
    .select("folha, criado_em, autor_id")
    .eq("token", token)
    .maybeSingle();
  if (!data) return null;
  const { data: perfil } = await admin
    .from("profiles")
    .select("apagada_em")
    .eq("id", data.autor_id)
    .maybeSingle();
  if (!perfil || perfil.apagada_em) return null;
  const folha = folhaGuardada(data.folha);
  return folha ? { folha, criadoEm: data.criado_em as string } : null;
}

function Tabela({ titulo, linhas, testid }: { titulo: string; linhas: LinhaSimulacao[]; testid: string }) {
  return (
    <section className="rounded-xl border border-sage-200 bg-white p-4">
      <h2 className="font-title text-base font-semibold text-ink">{titulo}</h2>
      <dl className="mt-2 divide-y divide-sage-200" data-testid={testid}>
        {linhas.map((l) => (
          <div key={l.label} className="flex flex-col gap-1 py-2 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
            <dt className="min-w-0 text-muted">{l.label}</dt>
            <dd className="shrink-0 font-semibold text-ink sm:text-right">{l.valor}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default async function SimulacaoCompartilhadaPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!TOKEN_RE.test(token)) notFound();
  const s = await lerSimulacao(token);
  if (!s) notFound();
  const { folha, criadoEm } = s;
  const data = new Date(criadoEm).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12" data-testid="simulacao-compartilhada">
      {/* PROPOSTA DE TEXTO (E1362) */}
      <p className="inline-flex items-center gap-2 rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-forest" data-testid="simulacao-marca">
        Simulação feita no simulador da Viva Nomads
      </p>
      <h1 className="mt-3 font-title text-2xl font-semibold text-ink sm:text-[28px]">{folha.titulo}</h1>
      <p className="mt-1 text-sm text-muted" data-testid="simulacao-data">
        Retrato de {data}, com os números de quem simulou. Só leitura.
      </p>
      {folha.subtitulo && <p className="mt-3 rounded-lg bg-surface-2 px-3 py-2 text-[13px] text-ink">{folha.subtitulo}</p>}

      <div className="mt-6 space-y-4">
        <Tabela titulo="Dados informados" linhas={folha.entradas} testid="simulacao-entradas" />
        <Tabela titulo="Resultado estimado" linhas={folha.resultados} testid="simulacao-resultados" />
        {folha.cenarios?.length ? <Tabela titulo="Cenários de ocupação" linhas={folha.cenarios} testid="simulacao-cenarios" /> : null}
        {folha.acumulado?.linhas.length ? (
          <section className="rounded-xl border border-sage-200 bg-white p-4">
            <h2 className="font-title text-base font-semibold text-ink">Acumulado ano a ano</h2>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[18rem] text-left text-sm" data-testid="simulacao-acumulado">
                <thead className="text-xs text-muted">
                  <tr>
                    {folha.acumulado.cabecalho.map((c, i) => (
                      <th key={c} className={`py-2 pr-3 font-medium ${i ? "text-right" : ""}`}>
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-sage-200">
                  {folha.acumulado.linhas.map((l) => (
                    <tr key={l[0]}>
                      {l.map((c, i) => (
                        <td key={i} className={`py-2 pr-3 ${i ? "text-right" : ""}`}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
      </div>

      {/* E1392: o WhatsApp também aqui, para QUALQUER visitante (com ou sem sessão), com o link desta página. */}
      <div className="mt-6 flex flex-wrap items-start gap-2">
        <BaixarPdfDaFolha folha={folha} />
        <a
          data-testid="simulacao-whatsapp"
          href={linkWhatsappDaPaginaPublica(`${SITE_URL}${hrefDaSimulacao(token)}`)}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-sage-200 px-4 py-3 text-sm font-medium text-forest hover:border-sage"
        >
          <MessageCircle className="h-4 w-4" aria-hidden /> Enviar pelo WhatsApp
        </a>
      </div>

      <SimDisclaimer />

      {/* PROPOSTA DE TEXTO (E1362): o convite para simular também. */}
      <section className="mt-6 rounded-xl border border-forest bg-forest p-4 text-white" data-testid="simulacao-convite">
        <h2 className="font-title text-lg font-semibold">Simule o seu imóvel também</h2>
        <p className="mt-1 text-sm text-white/85">Com os seus números: rentabilidade, comparação com o contrato tradicional e o retorno da mobília.</p>
        <Link href="/dashboard/simulador" className={`${buttonClasses({ variant: "inverse", size: "md" })} mt-4`}>
          Fazer a minha simulação
        </Link>
      </section>
    </div>
  );
}
