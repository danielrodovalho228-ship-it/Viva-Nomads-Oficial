import Link from "@/components/ui/link";
import { ClipboardCheck } from "lucide-react";
import { PageTitle, Panel, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { createAdminClient } from "@/lib/supabase/admin";
import { rotuloDoAdmin, tituloDoAdmin } from "@/config/menu-admin";
import { ROTULO_NIVEL } from "@/config/niveis";
import { documentoNaRevisao, enviadoQuando, esperaHa, fraseDoFeito, linhaDaFila } from "@/lib/central/revisao-anuncio";
import { filaDeRevisao, type ItemDaFila } from "@/lib/central/revisao-servidor";
import { DecisaoRevisao } from "./decisao-revisao";

export const metadata = { title: tituloDoAdmin("/admin/revisao-anuncios"), robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const NIVEL: Record<string, string> = { em_adequacao: "Em adequação", ...ROTULO_NIVEL };
const nivelDaFicha = (n: string | null) => (n && NIVEL[n]) || "ainda não medido";
const ondeFica = (i: ItemDaFila) => [i.bairro, i.cidade].filter(Boolean).join(", ");

/**
 * Central da equipe, fatia 1b — a revisão de anúncios (mockup central-equipe-sequencia-completa, tela 2, aprovado pelo
 * Daniel em 12/12/2026). Quem enviou para revisão espera aqui, do mais antigo para o mais novo. Aprovar põe o anúncio no
 * ar; devolver diz o motivo, e o dono corrige e reenvia. Cada decisão fica no registo de acções (0396), escrita pelo banco
 * na mesma transação (0397). A página só abre para o admin (layout); lê a fila pelo servidor.
 */
export default async function RevisaoDeAnunciosPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const params = await searchParams;
  const pedido = params.id;
  const feito = fraseDoFeito(params.feito);
  const servico = createAdminClient();
  const fila = servico ? await filaDeRevisao(servico).catch(() => null) : null;
  const agora = new Date();
  const aberto = fila?.find((i) => i.property_id === pedido) ?? fila?.[0] ?? null;
  const outros = (fila ?? []).filter((i) => i !== aberto);
  return (
    <div data-testid="central-revisao" className="max-w-3xl">
      <PageTitle title={rotuloDoAdmin("/admin/revisao-anuncios")} />
      <p data-testid="revisao-contexto" className="-mt-4 mb-6 text-sm text-muted sm:-mt-6 sm:text-base">
        Quem enviou para revisão espera aqui. Aprovar põe o anúncio no ar. Devolver diz o motivo, e o dono corrige e reenvia.
      </p>
      {feito && (
        <p role="status" data-testid="revisao-feito" className="mb-4 rounded-lg bg-sage-100 px-3 py-2 text-sm text-forest">
          {feito}
        </p>
      )}
      {!fila ? (
        <Panel data-testid="revisao-sem-leitura">
          <p className="text-sm text-ink">Não foi possível ler a fila agora. Recarregue a página daqui a pouco.</p>
        </Panel>
      ) : !aberto ? (
        <EmptyState
          icon={ClipboardCheck}
          title="Nenhum anúncio aguardando"
          text="Quando um proprietário publicar um anúncio novo, ele aparece aqui para a revisão."
          action={<ButtonLink href="/admin/registo" variant="outline">Ver o registo de acções</ButtonLink>}
        />
      ) : (
        <>
          <Panel data-testid="revisao-ficha" key={aberto.property_id}>
            <h2 data-testid="revisao-titulo" className="font-title text-lg font-semibold text-ink">
              {aberto.titulo}
              {ondeFica(aberto) && <span className="font-normal text-muted">{` · ${ondeFica(aberto)}`}</span>}
            </h2>
            <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
              <dt className="text-muted">De</dt>
              <dd data-testid="revisao-de" className="text-ink">{aberto.dono}, proprietário</dd>
              <dt className="text-muted">Enviado</dt>
              <dd data-testid="revisao-enviado" className="text-ink">{`${enviadoQuando(aberto.enviado_em, agora)} · ${esperaHa(aberto.enviado_em, agora)}`}</dd>
              <dt className="text-muted">Nível</dt>
              <dd data-testid="revisao-nivel" className="text-ink">{nivelDaFicha(aberto.nivel)}</dd>
              <dt className="text-muted">Documento</dt>
              <dd data-testid="revisao-documento" className="text-ink">{documentoNaRevisao(aberto.documento)}</dd>
              <dt className="text-muted">Fotos</dt>
              <dd data-testid="revisao-fotos" className="text-ink">{aberto.fotos}</dd>
            </dl>
            <DecisaoRevisao propertyId={aberto.property_id} documentoAprovado={aberto.documento === "approved"} />
            <p data-testid="revisao-nota" className="mt-4 text-[13px] leading-relaxed text-muted">
              A decisão fica no registo de acções, com o seu nome e a hora. Devolver sem motivo não é possível.
            </p>
          </Panel>
          {outros.length > 0 && (
            <Panel className="mt-4 !py-1 sm:!py-2">
              <ul>
                {outros.map((i) => (
                  <li key={i.property_id} className="border-b border-sage-100 last:border-b-0">
                    <Link
                      href={`/admin/revisao-anuncios?id=${i.property_id}`}
                      data-testid="revisao-fila-item"
                      className="flex min-h-11 items-center justify-between gap-3 py-3"
                    >
                      <span>
                        <b className="block text-[15px] font-semibold text-ink">{i.titulo}</b>
                        <span className="block text-sm text-muted">{linhaDaFila({ enviadoEm: i.enviado_em, documento: i.documento }, agora)}</span>
                      </span>
                      <span aria-hidden className="text-muted">›</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
