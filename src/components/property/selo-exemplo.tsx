import { SELO_EXEMPLO } from "@/config/exemplo-proprietarios";

/** Selo "Anúncio de exemplo" (E926: o termo único, o mesmo do cartão): marca TODO dado de demonstração (prompt 9). */
export function SeloExemplo({ className = "", zona }: { className?: string; zona?: { tipo: string; razao: string } }) {
  // Grupo 6 da página nova: com zona, o selo tapa-se como regra na medida por bloco (a de hoje não passa zona).
  const tapar = zona ? { "data-fidelidade": "tapar", "data-fidelidade-tipo": zona.tipo, "data-fidelidade-razao": zona.razao } : {};
  return (
    <span
      data-testid="selo-exemplo"
      {...tapar}
      className={`inline-flex shrink-0 items-center rounded-full bg-night/85 px-3 py-1 text-xs font-semibold text-white ${className}`}
    >
      {SELO_EXEMPLO}
    </span>
  );
}
