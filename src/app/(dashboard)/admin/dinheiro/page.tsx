import Link from "next/link";
import { notFound } from "next/navigation";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { ehAdmin } from "@/lib/data/admin-guard";
import { ehObservadorQa } from "@/lib/qa/observador";
import { idsContasTeste } from "@/lib/data/admin-indicadores";
import { listarFalhasDocumentos } from "@/lib/data/documentos-falhas-actions";
import { hojeBR } from "@/lib/utils";
import { rotuloDoAdmin, tituloDoAdmin } from "@/config/menu-admin";
import { contasForaDoNumero } from "@/lib/central/inicio-servidor";
import { contarPagamentosDeHoje, lerCaucoesRecebidas } from "@/lib/central/dinheiro-servidor";
import {
  TEXTO_CAUCOES_NOTA,
  TEXTO_DINHEIRO_CONTEXTO,
  TEXTO_DINHEIRO_REGRA,
  TEXTO_DINHEIRO_RESTRITO,
  TEXTO_RECIBOS_NOTA,
  resumoDasCaucoes,
  textoDaProxima,
  textoDasDevolucoes,
  textoDasGuardadas,
  textoDeFora,
  textoDosPagamentos,
  textoDosRecibos,
  type ResumoDasCaucoes,
} from "@/lib/central/dinheiro-central";

export const metadata = { title: tituloDoAdmin("/admin/dinheiro"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const SEM_LEITURA = "Não foi possível ler agora.";

function Linha({ testid, rotulo, valor, href, certo }: { testid: string; rotulo: string; valor: string; href?: string; certo?: boolean }) {
  const corpo = (
    <>
      <span className="text-sm text-muted">{rotulo}</span>
      <b data-testid={`${testid}-valor`} className={`text-[15px] font-semibold ${certo ? "text-forest" : "text-ink"}`}>
        {valor}
      </b>
    </>
  );
  return href ? (
    <Link href={href} data-testid={testid} className="flex min-h-11 items-center justify-between gap-3 border-b border-sage-100 py-3 last:border-b-0">
      {corpo}
    </Link>
  ) : (
    <div data-testid={testid} className="flex min-h-11 items-center justify-between gap-3 border-b border-sage-100 py-3 last:border-b-0">
      {corpo}
    </div>
  );
}

/**
 * Central da equipe, fatia 4d — Dinheiro e documentos (mockup central-equipe-sequencia-completa, tela 11, aprovado pelo
 * Daniel em 12/12/2026). Só leitura. O observador não vê os valores: a tela diz o motivo e não lê nada.
 */
export default async function DinheiroPage() {
  const supabase = await createClient();
  const admin = createAdminClient();
  let caucoes: ResumoDasCaucoes | null = null;
  let pagamentos: number | null = null;
  let recibos: number | null = null;
  if (supabase && admin) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user || !(await ehAdmin(supabase, user.id))) notFound();
    if (await ehObservadorQa(user.id)) {
      return (
        <div className="max-w-3xl">
          <PageTitle title={rotuloDoAdmin("/admin/dinheiro")} />
          <Panel data-testid="dinheiro-restrito">
            <p className="text-sm text-ink">{TEXTO_DINHEIRO_RESTRITO}</p>
          </Panel>
        </div>
      );
    }
    const hoje = hojeBR();
    const fora = await idsContasTeste(admin)
      .then((teste) => contasForaDoNumero(admin, teste))
      .catch(() => null);
    [caucoes, pagamentos, recibos] = await Promise.all([
      fora ? lerCaucoesRecebidas(admin).then((c) => resumoDasCaucoes(c, fora, hoje)).catch(() => null) : null,
      fora ? contarPagamentosDeHoje(admin, fora, hoje).catch(() => null) : null,
      listarFalhasDocumentos()
        .then((f) => f.falhas.length + f.pendentes)
        .catch(() => null),
    ]);
  }
  const devolucoes = caucoes ? textoDasDevolucoes(caucoes) : null;
  const foraTexto = caucoes ? textoDeFora(caucoes.fora) : null;
  return (
    <div data-testid="central-dinheiro" className="max-w-3xl">
      <PageTitle title={rotuloDoAdmin("/admin/dinheiro")} />
      <p data-testid="dinheiro-contexto" className="-mt-4 mb-2 text-sm text-muted sm:-mt-6 sm:text-base">
        {TEXTO_DINHEIRO_CONTEXTO}
      </p>
      <p data-testid="dinheiro-regra" className="mb-6 text-[13px] leading-relaxed text-muted">
        {TEXTO_DINHEIRO_REGRA}
      </p>

      <section data-testid="dinheiro-caucoes" className="mb-6">
        <h2 className="mb-2 text-base font-semibold text-ink">As cauções por devolver</h2>
        <Panel className="!py-1 sm:!py-2">
          <Linha testid="caucoes-guardadas" rotulo="Por devolver agora" valor={caucoes ? textoDasGuardadas(caucoes) : SEM_LEITURA} />
          <Linha testid="caucoes-proxima" rotulo="Devolução mais próxima" valor={caucoes ? textoDaProxima(caucoes) : SEM_LEITURA} />
        </Panel>
        <p data-testid="caucoes-nota" className="mt-2 text-[13px] leading-relaxed text-muted">
          {TEXTO_CAUCOES_NOTA}
        </p>
        {foraTexto ? (
          <p data-testid="caucoes-fora" className="mt-1 text-[13px] text-muted">
            {foraTexto}
          </p>
        ) : null}
      </section>

      <section data-testid="dinheiro-recibos" className="mb-6">
        <h2 className="mb-2 text-base font-semibold text-ink">Recibos e comprovantes por emitir</h2>
        <Panel className="!py-1 sm:!py-2">
          <Linha testid="recibos-falta" rotulo="Documentos" valor={recibos == null ? SEM_LEITURA : textoDosRecibos(recibos)} href="/admin/documentos#falhas" certo={recibos === 0} />
        </Panel>
        <p data-testid="recibos-nota" className="mt-2 text-[13px] leading-relaxed text-muted">
          {TEXTO_RECIBOS_NOTA}
        </p>
      </section>

      <section data-testid="dinheiro-hoje">
        <Panel className="!py-1 sm:!py-2">
          <Linha testid="pagamentos-hoje" rotulo="Pagamentos de hoje" valor={pagamentos == null ? SEM_LEITURA : textoDosPagamentos(pagamentos)} href="/admin/financeiro" />
          <Linha testid="devolucoes-por-fazer" rotulo="Devoluções por fazer" valor={devolucoes ? devolucoes.texto : SEM_LEITURA} certo={!!devolucoes?.certo} />
        </Panel>
      </section>
    </div>
  );
}
