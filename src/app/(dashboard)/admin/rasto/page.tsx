import { notFound } from "next/navigation";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { Button, buttonClasses } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ehAdmin } from "@/lib/data/admin-guard";
import { ehObservadorQa } from "@/lib/qa/observador";
import { numeroPublicoContrato } from "@/lib/contrato-ref";
import { rotuloDoAdmin, tituloDoAdmin } from "@/config/menu-admin";
import { lerCaso, registarNoRasto, resolverContrato } from "@/lib/central/rasto-servidor";
import {
  TEXTO_RASTO_CONTEXTO,
  TEXTO_RASTO_EXPORTAR,
  TEXTO_RASTO_REGRAS,
  TEXTO_RASTO_RESTRITO,
  TEXTO_RASTO_SEM_REGISTO,
  avisoDeCorte,
  eventosDoCaso,
  lerBuscaDoCaso,
  quandoNoCaso,
  type EventoDoCaso,
} from "@/lib/central/rasto-central";

export const metadata = { title: tituloDoAdmin("/admin/rasto"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Estado =
  | { tipo: "vazio" }
  | { tipo: "invalida" }
  | { tipo: "nao_ha" }
  | { tipo: "sem_registo" }
  | { tipo: "erro" }
  | { tipo: "caso"; id: string; ref: string; eventos: EventoDoCaso[]; aviso: string | null };

/**
 * Central da equipe, fatia 4e — Investigações e rasto (mockup central-equipe-sequencia-completa, tela 15, aprovado pelo
 * Daniel em 12/12/2026). Procurar um contrato e ver o caso por ordem. Abrir o caso fica no registo ANTES de o ler; se o
 * registo falhar, o caso não abre. O observador não abre casos: vê só o aviso, e nada é lido nem registado.
 */
export default async function RastoPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const supabase = await createClient();
  const admin = createAdminClient();
  const busca = lerBuscaDoCaso(sp.caso);
  const digitado = typeof sp.caso === "string" ? sp.caso.slice(0, 60) : "";
  let estado: Estado = { tipo: "vazio" };
  if (supabase && admin) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !(await ehAdmin(supabase, user.id))) notFound();
    if (await ehObservadorQa(user.id)) {
      return (
        <div className="max-w-3xl">
          <PageTitle title={rotuloDoAdmin("/admin/rasto")} />
          <Panel data-testid="rasto-restrito">
            <p className="text-sm text-ink">{TEXTO_RASTO_RESTRITO}</p>
          </Panel>
        </div>
      );
    }
    if (digitado && !busca) estado = { tipo: "invalida" };
    else if (busca) {
      try {
        const id = await resolverContrato(admin, busca);
        if (!id) estado = { tipo: "nao_ha" };
        else {
          const ref = numeroPublicoContrato(id);
          const registou = await registarNoRasto(admin, user.id, "caso_consultado", id, ref).then(
            () => true,
            () => false,
          );
          if (!registou) estado = { tipo: "sem_registo" };
          else {
            const caso = await lerCaso(admin, id);
            estado = caso ? { tipo: "caso", id, ref, eventos: eventosDoCaso(caso), aviso: avisoDeCorte(caso.cortes) } : { tipo: "nao_ha" };
          }
        }
      } catch {
        estado = { tipo: "erro" };
      }
    }
  }
  return (
    <div data-testid="central-rasto" className="max-w-3xl">
      <PageTitle title={rotuloDoAdmin("/admin/rasto")} />
      <p data-testid="rasto-contexto" className="-mt-4 mb-4 text-sm text-muted sm:-mt-6 sm:text-base">
        {TEXTO_RASTO_CONTEXTO}
      </p>
      <form method="get" action="/admin/rasto" role="search" className="mb-6 flex gap-2">
        <label htmlFor="rasto-caso" className="sr-only">
          Número do contrato
        </label>
        <input
          id="rasto-caso"
          name="caso"
          data-testid="rasto-busca"
          defaultValue={digitado}
          placeholder="VN-CT-11281A61"
          autoComplete="off"
          className="min-h-11 flex-1 rounded-lg border border-sage-200 px-3 text-[15px]"
        />
        <Button type="submit" data-testid="rasto-procurar">
          Procurar
        </Button>
      </form>

      {estado.tipo === "invalida" ? <Panel data-testid="rasto-invalida"><p className="text-sm text-ink">Escreva o número do contrato, como VN-CT-11281A61.</p></Panel> : null}
      {estado.tipo === "nao_ha" ? <Panel data-testid="rasto-nao-ha"><p className="text-sm text-ink">Nenhum contrato com esse número.</p></Panel> : null}
      {estado.tipo === "sem_registo" ? <Panel data-testid="rasto-sem-registo"><p className="text-sm text-ink">{TEXTO_RASTO_SEM_REGISTO}</p></Panel> : null}
      {estado.tipo === "erro" ? <Panel data-testid="rasto-erro"><p className="text-sm text-ink">Não foi possível ler o caso agora. Recarregue a página daqui a pouco.</p></Panel> : null}

      {estado.tipo === "caso" ? (
        <section data-testid="rasto-caso" data-contrato-id={estado.id} className="mb-6">
          <h2 className="mb-2 text-base font-semibold text-ink">Contrato {estado.ref}, a linha do tempo</h2>
          {estado.aviso ? (
            <p data-testid="rasto-cortado" role="status" className="mb-2 text-sm font-semibold text-ink">
              {estado.aviso}
            </p>
          ) : null}
          <Panel className="!py-1 sm:!py-2">
            <ol>
              {estado.eventos.map((e, k) => (
                <li key={k} data-testid="rasto-evento" data-da-equipe={e.da_equipe ? "sim" : "nao"} className="border-b border-sage-100 py-3 last:border-b-0">
                  <b data-testid="rasto-evento-titulo" className="block text-[15px] font-semibold text-ink">
                    {e.titulo}
                  </b>
                  <span data-testid="rasto-evento-detalhe" className="text-sm text-muted">
                    {e.detalhe} · {quandoNoCaso(e.quando)}
                  </span>
                </li>
              ))}
            </ol>
          </Panel>
          <a
            href={`/api/admin/rasto/${estado.id}/exportar`}
            data-testid="rasto-exportar"
            className={buttonClasses({ variant: "secondary", className: "mt-3" })}
          >
            Exportar o caso
          </a>
        </section>
      ) : null}

      <section data-testid="rasto-regras" className="text-[13px] leading-relaxed text-muted">
        <h2 className="mb-1 text-sm font-semibold text-ink">As regras do rasto</h2>
        <p>{TEXTO_RASTO_REGRAS}</p>
        <p className="mt-2">{TEXTO_RASTO_EXPORTAR}</p>
      </section>
    </div>
  );
}
