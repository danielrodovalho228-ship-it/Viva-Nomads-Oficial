import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ehAdmin } from "@/lib/data/admin-guard";
import { idsContasTeste } from "@/lib/data/admin-indicadores";
import { tituloDoAdmin } from "@/config/menu-admin";
import { contasForaDoNumero } from "@/lib/central/inicio-servidor";
import { TEXTO_ASSUNTOS_CONTEXTO, TEXTO_ASSUNTOS_NOTA, resumoPorAssunto, textoDeForaDoAssunto, textoDoPrazo, type ChamadoAberto, type ResumoDoAssunto } from "@/lib/central/assuntos-central";

export const metadata = { title: tituloDoAdmin("/admin/atendimento"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Central da equipe, fatia 4f — Suporte por assunto (mockup central-equipe-sequencia-completa, tela 12, aprovado pelo
 * Daniel em 12/12/2026). Só leitura: os chamados abertos (sem as simulações, como a fila), por assunto, e o prazo mais
 * perto. Lê só os campos da fila — nada das mensagens. O observador vê (ele vê as filas), como a fila do atendimento.
 */
export default async function AssuntosPage() {
  const supabase = await createClient();
  const admin = createAdminClient();
  let resumo: ResumoDoAssunto[] | null = null;
  const agora = new Date();
  if (supabase && admin) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !(await ehAdmin(supabase, user.id))) notFound();
    try {
      const fora = await contasForaDoNumero(admin, await idsContasTeste(admin));
      const { data, error } = await admin
        .from("chamados")
        .select("categoria, usuario_id, prazo_primeira_resposta, primeira_resposta_em")
        .eq("simulacao", false)
        .not("status", "in", "(resolvido,encerrado)")
        .limit(2000);
      if (error) throw new Error("Não foi possível ler o atendimento.");
      resumo = resumoPorAssunto((data ?? []) as ChamadoAberto[], fora, agora);
    } catch {
      resumo = null;
    }
  }
  return (
    <div data-testid="central-assuntos" className="max-w-3xl">
      <PageTitle title="Suporte por assunto" />
      <p data-testid="assuntos-contexto" className="-mt-4 mb-6 text-sm text-muted sm:-mt-6 sm:text-base">
        {TEXTO_ASSUNTOS_CONTEXTO}
      </p>
      {!resumo ? (
        <Panel data-testid="assuntos-sem-leitura">
          <p className="text-sm text-ink">Não foi possível ler o atendimento agora. Recarregue a página daqui a pouco.</p>
        </Panel>
      ) : (
        <Panel className="!py-1 sm:!py-2">
          <ul>
            {resumo.map((a) => {
              const fora = textoDeForaDoAssunto(a.fora);
              return (
                <li key={a.fila} className="border-b border-sage-100 last:border-b-0">
                  <Link href={a.href} data-testid="assunto" data-fila={a.fila} className="flex min-h-11 items-center justify-between gap-3 py-3">
                    <span>
                      <b data-testid="assunto-rotulo" className="block text-[15px] font-semibold text-ink">
                        {a.rotulo}
                      </b>
                      <span data-testid="assunto-sub" className="block text-sm text-muted">
                        {a.sub}
                      </span>
                      <span data-testid="assunto-prazo" className={`block text-[13px] ${a.vencidos > 0 ? "font-semibold text-red-700" : "text-muted"}`}>
                        {textoDoPrazo(a, agora)}
                        {fora ? ` · ${fora}` : ""}
                      </span>
                    </span>
                    <b data-testid="assunto-abertos" className="text-lg font-semibold text-ink">
                      {a.abertos}
                    </b>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
      <p data-testid="assuntos-nota" className="mt-4 text-[13px] leading-relaxed text-muted">
        {TEXTO_ASSUNTOS_NOTA}
      </p>
      <Link href="/admin/atendimento" data-testid="assuntos-fila-toda" className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-4">
        Ver a fila toda
      </Link>
    </div>
  );
}
