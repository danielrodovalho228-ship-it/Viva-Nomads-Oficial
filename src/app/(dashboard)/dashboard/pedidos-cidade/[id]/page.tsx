import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { getPedidosParaProprietario } from "@/lib/data/pedidos-actions";
import { detalheDoPedidoParaDono, TEXTO_CONTACTO_SO_NA_VIVA } from "@/lib/pedidos/pedido-do-dono";
import { STATUS_CONVERSA } from "@/lib/pedidos/mural-dono";

export const metadata: Metadata = { title: "Pedido de moradia", robots: { index: false, follow: false } };

/**
 * Menu, tela 3 (mockup menu-destinos-celular): o detalhe de um pedido para o PROPRIETÁRIO. Lê a mesma lista do mural
 * (getPedidosParaProprietario: só os pedidos que este dono pode ver, sem contacto) e monta pela regra pura; um pedido
 * fora do mural deste dono é 404. "Convidar para conversar" abre o fluxo de oferta de sempre, com a casa que combina.
 */
export default async function PedidoDoDonoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const { pedidos, myProperties } = await getPedidosParaProprietario({ exigir: true });
  const p = pedidos.find((x) => x.id === id);
  if (!p) notFound();
  const d = detalheDoPedidoParaDono(p, myProperties);
  return (
    <div className="grid gap-4" data-testid="pedido-dono-detalhe" data-pedido={p.id}>
      <Link href="/dashboard/pedidos-cidade" className="inline-flex min-h-11 items-center text-sm font-semibold text-forest">
        ← Pedidos de moradia
      </Link>
      <h1 className="font-title text-[28px] font-semibold leading-tight text-ink">{d.titulo}</h1>
      {d.selos.length > 0 && (
        <ul className="flex flex-wrap gap-2" data-testid="pedido-dono-detalhe-selos">
          {d.selos.map((s) => (
            <li key={s} className="inline-flex items-center gap-1 rounded-full bg-sage-100 px-3 py-1 text-xs font-semibold text-forest">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> {s}
            </li>
          ))}
        </ul>
      )}
      <dl className="divide-y divide-line rounded-xl border border-line bg-white px-4 text-sm">
        {d.linhas.map((l) => (
          <div key={l.rotulo} className="flex justify-between gap-4 py-3" data-testid="pedido-dono-detalhe-linha" data-rotulo={l.rotulo}>
            <dt className="text-muted">{l.rotulo}</dt>
            <dd className="text-right font-semibold text-ink">{l.valor}</dd>
          </div>
        ))}
      </dl>
      <section className="rounded-xl border border-line bg-white p-4" data-testid="pedido-dono-detalhe-casas">
        <h2 className="font-title text-base font-semibold text-ink">As suas casas que combinam</h2>
        <p className="mt-1 text-sm text-muted">{d.casas.length ? d.casas.join(". ") : "Nenhuma das suas casas ativas combina com este pedido agora."}</p>
      </section>
      {p.minhaResposta && (
        <p className="rounded-lg bg-sage-100 px-3 py-2 text-sm text-forest" data-testid="pedido-dono-detalhe-status">
          {STATUS_CONVERSA[p.minhaResposta.status] ?? "Oferta enviada"}
        </p>
      )}
      <p className="text-xs text-muted" data-testid="pedido-dono-detalhe-contacto">
        {TEXTO_CONTACTO_SO_NA_VIVA}
      </p>
      {d.convidar && (
        <ButtonLink href={d.convidar} className="w-full sm:w-auto" data-testid="pedido-dono-convidar">
          Convidar para conversar
        </ButtonLink>
      )}
    </div>
  );
}
