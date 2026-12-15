"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Panel } from "@/components/dashboard/primitives";
import { ImportarCalendario } from "@/components/property/importar-calendario";

/** E1472 (1): a casa escolhida e o importador dela (o mesmo do calendário do imóvel). Uma casa só: já escolhida. */
export function ImportarDaCasa({ casas }: { casas: { id: string; titulo: string }[] }) {
  const router = useRouter();
  const [id, setId] = useState(casas[0]?.id ?? "");
  return (
    <div className="space-y-4">
      {casas.length > 1 && (
        <label className="block max-w-md text-sm">
          <span className="mb-1 block font-medium text-ink">Casa</span>
          <select value={id} onChange={(e) => setId(e.target.value)} className="h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink" data-testid="importar-casa">
            {casas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.titulo}
              </option>
            ))}
          </select>
        </label>
      )}
      <Panel>{id && <ImportarCalendario key={id} propertyId={id} onMudou={() => router.refresh()} />}</Panel>
    </div>
  );
}
