import { CircleAlert } from "lucide-react";
import { PARA_PUBLICAR_FALTA } from "@/lib/prototipos/cadastro/textos";

/**
 * Cadastro v2 (E1328) — W-2: em cada etapa, perto do "Continuar", o que falta PARA PUBLICAR nesta etapa. Pode-se avançar
 * (o rascunho fica guardado); só o Endereço bloqueia. A lista da revisão é a soma destas.
 */
export function ParaPublicarFalta({ itens }: { itens: string[] }) {
  return (
    <section className="mt-8 rounded-lg border border-amber-200 bg-amber-50 p-4" data-testid="v2-para-publicar-falta" aria-live="polite">
      <p className="flex items-center gap-2 text-sm font-semibold text-amber-900">
        <CircleAlert className="h-4 w-4 shrink-0" aria-hidden /> {PARA_PUBLICAR_FALTA}
      </p>
      <ul className="mt-2 list-disc space-y-1 pl-6 text-sm text-amber-900">
        {itens.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </section>
  );
}
