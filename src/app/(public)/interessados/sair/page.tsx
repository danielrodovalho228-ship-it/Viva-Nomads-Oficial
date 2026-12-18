import type { Metadata } from "next";
import Link from "@/components/ui/link";
import { Button } from "@/components/ui/button";
import { conferirSaidaInteressado } from "@/lib/pedidos/interessados-saida";
import { sairDaListaPorLink } from "@/lib/data/interessados-actions";

export const metadata: Metadata = {
  title: "Sair da lista de interessados",
  robots: { index: false, follow: false },
};

/** E1418 F3: o link do e-mail da lista de interessados. Um toque e o e-mail sai da lista. Sem login. */
export default async function SairDaListaPage({
  searchParams,
}: {
  searchParams: Promise<{ i?: string; t?: string; ok?: string }>;
}) {
  const { i = "", t = "", ok } = await searchParams;
  const valido = conferirSaidaInteressado(i, t, process.env.CRON_SECRET ?? "");
  return (
    <div
      className="container-page section-y max-w-xl"
      data-testid="interessados-sair"
    >
      <h1 className="text-2xl font-semibold text-ink">
        Sair da lista de interessados
      </h1>
      {ok === "1" ? (
        <p className="mt-4 text-muted" data-testid="interessados-saiu">
          Pronto: o seu e-mail saiu da lista e não recebe mais nada da Viva por
          ela.
        </p>
      ) : valido ? (
        <form action={sairDaListaPorLink} className="mt-4 grid gap-4">
          <p className="text-muted">
            O seu e-mail sai da lista e deixa de receber o aviso da primeira
            casa da cidade.
          </p>
          <input type="hidden" name="i" value={i} />
          <input type="hidden" name="t" value={t} />
          <Button type="submit" data-testid="interessados-sair-confirmar">
            Sair da lista
          </Button>
        </form>
      ) : (
        <p className="mt-4 text-muted" role="alert">
          Este link não é válido ou o e-mail já saiu da lista.{" "}
          <Link href="/cidades" className="font-medium text-forest underline">
            Ver as cidades da Viva
          </Link>
        </p>
      )}
    </div>
  );
}
