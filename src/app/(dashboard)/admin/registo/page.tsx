import Link from "@/components/ui/link";
import { ScrollText } from "lucide-react";
import { PageTitle, Panel, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { rotuloDoAdmin, tituloDoAdmin } from "@/config/menu-admin";
import { cursorDoRegisto, linhaDoRegisto } from "@/lib/central/registo-acoes";
import { lerRegisto } from "@/lib/central/registo-servidor";

export const metadata = { title: tituloDoAdmin("/admin/registo"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Central da equipe, fatia 0 — o registo de acções (mockup central-equipe-sequencia-completa, tela 7, aprovado pelo
 * Daniel em 12/12/2026). Cada decisão da equipe, da mais nova para a mais antiga, com quem a fez e quando. Só leitura:
 * o banco impede editar e apagar (0396), e a tela não tem botão para isso. Lê com a sessão do admin (RLS is_admin()).
 */
export default async function RegistoDeAcoesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const antes = cursorDoRegisto((await searchParams).antes);
  const sessao = await createClient();
  const pagina = sessao ? await lerRegisto(sessao, antes).catch(() => null) : null;
  const agora = new Date();
  const ultima = pagina?.linhas.at(-1)?.id;
  return (
    <div data-testid="central-registo" className="max-w-3xl">
      <PageTitle title={rotuloDoAdmin("/admin/registo")} />
      <p data-testid="registo-contexto" className="-mt-4 mb-6 text-sm text-muted sm:-mt-6 sm:text-base">
        Cada decisão da equipe fica escrita, com quem a fez e quando. O registo não se edita nem se apaga.
      </p>
      {!pagina ? (
        <Panel data-testid="registo-sem-leitura">
          <p className="text-sm text-ink">Não foi possível ler o registo agora. Recarregue a página daqui a pouco.</p>
        </Panel>
      ) : pagina.linhas.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title={antes ? "Não há acções mais antigas" : "Ainda nenhuma acção registada"}
          text={antes ? "Esta é a primeira acção que a equipe registou." : "As decisões da equipe aparecem aqui assim que forem tomadas: aprovar, devolver, recusar e decidir."}
          action={<ButtonLink href={antes ? "/admin/registo" : "/admin/pendencias"} variant="outline">{antes ? "Voltar às mais recentes" : "Ir às pendências"}</ButtonLink>}
        />
      ) : (
        <Panel className="!py-1 sm:!py-2">
          <ul>
            {pagina.linhas.map((l) => {
              const t = linhaDoRegisto(l, agora);
              return (
                <li key={l.id} data-testid="registo-linha" className="border-b border-sage-100 py-3 last:border-b-0">
                  <b data-testid="registo-titulo" className="block text-[15px] font-semibold text-ink">{t.titulo}</b>
                  {t.motivo ? (
                    <details className="group">
                      <summary data-testid="registo-detalhe" className="cursor-pointer list-none text-sm leading-snug text-muted [&::-webkit-details-marker]:hidden">
                        {t.detalhe.replace(/motivo registado$/, "")}
                        <span className="font-semibold text-forest underline underline-offset-2">motivo registado</span>
                      </summary>
                      <p data-testid="registo-motivo" className="mt-2 rounded-lg bg-sage-100 px-3 py-2 text-sm text-ink">{t.motivo}</p>
                    </details>
                  ) : (
                    <span data-testid="registo-detalhe" className="block text-sm leading-snug text-muted">{t.detalhe}</span>
                  )}
                </li>
              );
            })}
          </ul>
        </Panel>
      )}
      {pagina && (pagina.haMais || antes) ? (
        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          {antes ? <Link href="/admin/registo" className="font-semibold text-forest underline underline-offset-2">Voltar às mais recentes</Link> : null}
          {pagina.haMais && ultima ? <Link href={`/admin/registo?antes=${ultima}`} data-testid="registo-mais-antigas" className="font-semibold text-forest underline underline-offset-2">Ver acções mais antigas</Link> : null}
        </div>
      ) : null}
      <p data-testid="registo-nota" className="mt-4 text-[13px] leading-relaxed text-muted">
        Este registo tem de existir antes de o piloto mexer em dinheiro. É a prova de quem mexeu no quê.
      </p>
    </div>
  );
}
