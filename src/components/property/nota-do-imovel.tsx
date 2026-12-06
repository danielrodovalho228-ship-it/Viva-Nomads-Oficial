import { Star } from "lucide-react";
import { textoDaNota } from "@/lib/imovel/rotulo-avaliacoes";
import { TEXTO_SEM_AVALIACOES } from "@/lib/imovel/nota-do-imovel";

/*
  E1345: o desenho da nota do imóvel, num sítio só — a página do imóvel (no topo) e o comparar (na linha "Avaliação")
  mostram a nota com o MESMO formato: a estrela com "4,7 · 3 avaliações do imóvel"; sem avaliações, a pílula
  "Novo na plataforma". A fonte dos números é notaDoImovel (src/lib/imovel/nota-do-imovel.ts).
*/
const CLASSE_NOTA = "inline-flex items-center gap-1 text-sm font-semibold tabular-nums text-forest";
const CLASSE_PILULA = "inline-flex items-center rounded-full bg-sage px-3 py-1 text-xs font-semibold text-white";

function Estrela() {
  return <Star className="h-4 w-4 fill-champagne text-champagne" aria-hidden />;
}

/** A pílula de quem ainda não tem avaliações (a mesma na página e no comparar). */
export function PilulaSemAvaliacoes() {
  return (
    <span className={CLASSE_PILULA} data-testid="nota-sem-avaliacoes">
      {TEXTO_SEM_AVALIACOES}
    </span>
  );
}

/** A nota no topo da página do imóvel. No exemplo, leva às avaliações ilustrativas (#avaliacoes). */
export function NotaDoImovelTopo({ nota, exemplo }: { nota: { media: number; n: number } | null; exemplo: boolean }) {
  if (!nota) return <PilulaSemAvaliacoes />;
  const texto = textoDaNota(nota.media, nota.n, "imovel");
  if (exemplo)
    return (
      <a href="#avaliacoes" data-testid="estrelas-titulo" className="alvo-toque inline-flex items-center gap-1 text-sm font-semibold tabular-nums text-forest hover:underline">
        <Estrela />
        {texto}
      </a>
    );
  return (
    <span className={CLASSE_NOTA} data-testid="nota-do-imovel">
      <Estrela />
      {texto}
    </span>
  );
}

/** A nota numa célula do comparar: o texto já vem de textoNotaDoImovel (a mesma fonte da página). */
export function NotaNaCelula({ texto }: { texto: string }) {
  if (texto === TEXTO_SEM_AVALIACOES) return <PilulaSemAvaliacoes />;
  return (
    <span className={CLASSE_NOTA} data-testid="comparar-avaliacao">
      <Estrela />
      {texto}
    </span>
  );
}
