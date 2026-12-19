import Link from "@/components/ui/link";
import { HREF_COMO_FUNCIONA_MORADORES } from "@/lib/como-funciona/ancoras";
import { PASSOS_MORADOR } from "@/config/caminho-reserva";

/**
 * E530: "Ver o caminho para morar" — sempre visível na página do imóvel (visitante ou logado, anúncio real ou de exemplo,
 * desktop e celular), sem depender de escolher datas. Abre ali mesmo os passos do morador (a mesma fonte do Como funciona)
 * e leva ao passo a passo completo.
 * Página nova do anúncio (grupo 3 da fidelidade): `aberto` mostra os passos já abertos, como no mockup, e `zona` marca os
 * passos e o link como zona tapada da medida (a referência mostra outros passos). Sem eles, nada muda.
 */
export function CaminhoReserva({ aberto = false, zona }: { aberto?: boolean; zona?: { tipo: string; razao: string } } = {}) {
  const tapar = zona ? { "data-fidelidade": "tapar", "data-fidelidade-tipo": zona.tipo, "data-fidelidade-razao": zona.razao } : {};
  return (
    <details open={aberto} className="mb-3 rounded-xl border border-line bg-white px-4 text-sm" data-testid="caminho-reserva">
      <summary className="min-h-11 cursor-pointer py-3 font-medium text-forest underline">Ver o caminho para morar</summary>
      <ol className="mb-2 list-inside list-decimal space-y-1 text-ink" data-testid="caminho-reserva-passos" {...tapar}>
        {PASSOS_MORADOR.map((p) => (
          <li key={p.titulo}>
            <span className="font-semibold">{p.titulo}:</span> {p.texto}
          </li>
        ))}
      </ol>
      <Link href={HREF_COMO_FUNCIONA_MORADORES} className="mb-3 inline-block font-medium text-forest underline" {...tapar}>
        Como funciona, passo a passo
      </Link>
    </details>
  );
}
