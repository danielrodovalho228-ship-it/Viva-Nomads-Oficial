import Link from "@/components/ui/link";
import type { AvisoHoraEntrada as Aviso } from "@/lib/data/aviso-hora-entrada";

/** E1230, a cura da entrada: o aviso ao dono quando o contrato não tem hora de entrada e o anúncio tem. */
export function AvisoHoraEntrada({ aviso }: { aviso: Aviso }) {
  return (
    <div className="rounded-xl border border-amber-200 bg-amber-50 p-3" data-testid="estadia-aviso-hora-entrada">
      <p className="text-sm text-ink">{aviso.texto}</p>
      <Link href={aviso.href} className="area-de-toque-44 mt-1 inline-flex items-center text-sm font-medium text-forest underline underline-offset-2" data-testid="estadia-aviso-hora-entrada-link">
        {aviso.rotulo}
      </Link>
    </div>
  );
}
