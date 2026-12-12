import { notFound } from "next/navigation";
import { Users } from "lucide-react";
import { PageTitle, Panel, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ehAdmin } from "@/lib/data/admin-guard";
import { rotuloDoAdmin, tituloDoAdmin } from "@/config/menu-admin";
import { TEXTO_EQUIPE_CONTEXTO, TEXTO_EQUIPE_NOTA, linhasDaEquipe, type LinhaDaEquipe, type PerfilDaEquipe } from "@/lib/central/equipe-central";

export const metadata = { title: tituloDoAdmin("/admin/equipe"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Central da equipe, fatia 3b — pessoas da equipe e permissões (mockup central-equipe-sequencia-completa, aprovado pelo
 * Daniel em 12/12/2026). Só leitura: o nome, o papel e o que ele pode. Nada de contacto da pessoa, nada de botão.
 */
export default async function EquipePage() {
  const supabase = await createClient();
  const admin = createAdminClient();
  let linhas: LinhaDaEquipe[] | null = null;
  if (supabase && admin) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !(await ehAdmin(supabase, user.id))) notFound();
    const { data, error } = await admin
      .from("profiles")
      .select("id, full_name, qa_admin, is_teste")
      .eq("role", "admin")
      .is("anonymized_at", null)
      .limit(200);
    linhas = error ? null : linhasDaEquipe((data ?? []) as PerfilDaEquipe[]);
  }
  return (
    <div data-testid="central-equipe" className="max-w-3xl">
      <PageTitle title={rotuloDoAdmin("/admin/equipe")} />
      <p data-testid="equipe-contexto" className="-mt-4 mb-6 text-sm text-muted sm:-mt-6 sm:text-base">
        {TEXTO_EQUIPE_CONTEXTO}
      </p>
      {!linhas ? (
        <Panel data-testid="equipe-sem-leitura">
          <p className="text-sm text-ink">Não foi possível ler a equipe agora. Recarregue a página daqui a pouco.</p>
        </Panel>
      ) : linhas.length === 0 ? (
        <EmptyState icon={Users} title="Ninguém na equipe" text="Quem tiver o papel de admin aparece aqui." action={<ButtonLink href="/admin" variant="outline">Voltar ao Início</ButtonLink>} />
      ) : (
        <Panel className="!py-1 sm:!py-2">
          <ul>
            {linhas.map((l) => (
              <li key={l.id} data-testid="equipe-linha" data-perfil-id={l.id} className="border-b border-sage-100 py-3 last:border-b-0">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                  <b data-testid="equipe-nome" className="text-[15px] font-semibold text-ink">
                    {l.nome}
                    {l.teste ? <span data-testid="equipe-teste" className="ml-2 text-xs font-normal text-muted">conta de teste</span> : null}
                  </b>
                  <span data-testid="equipe-papel" className="text-sm font-semibold text-forest">{l.papel}</span>
                </div>
                <p data-testid="equipe-pode" className="mt-1 text-sm text-muted">{l.pode}</p>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      <p data-testid="equipe-nota" className="mt-4 text-[13px] leading-relaxed text-muted">
        {TEXTO_EQUIPE_NOTA}
      </p>
    </div>
  );
}
