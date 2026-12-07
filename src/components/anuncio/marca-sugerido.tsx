import { Sparkles } from "lucide-react";
import { MARCA_SUGERIDO } from "@/lib/anuncio/sugestoes-cadastro";
import { cn } from "@/lib/utils";

/** Marca dos campos preenchidos pela IA ou por estimativa: "Sugerido · confira" (prompt 10). */
export function MarcaSugerido({ ativo, className }: { ativo: boolean; className?: string }) {
  if (!ativo) return null;
  return (
    <span
      className={cn("ml-2 inline-flex items-center gap-1 rounded-full bg-champagne/30 px-2 py-1 text-[11px] font-semibold text-forest", className)}
      data-testid="marca-sugerido"
    >
      <Sparkles className="h-3 w-3" aria-hidden /> {MARCA_SUGERIDO}
    </span>
  );
}
