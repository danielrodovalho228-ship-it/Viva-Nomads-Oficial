import { ShieldCheck } from "lucide-react";
import { ITENS_CONFORTO } from "@/config/conforto-minimo";
import { TEXTO_PADRAO_CONFIRMADO } from "@/lib/conforto/exibicao";
import { AbreFecha } from "@/components/ui/abre-fecha";

/**
 * Prompt 59-A, item 4 — na página do imóvel, junto do "Bom saber": "Padrão mínimo da Viva: confirmado pelo
 * proprietário" (só quando o dono confirmou todos os itens; anúncio de exemplo nunca) e, aberto por baixo (E1351), "O que
 * é o padrão mínimo" com os itens. E98-A: o compromisso de manutenção virou uma linha do "Bom saber"; sem o padrão confirmado, nada aparece.
 */
export function PadraoMinimoImovel({ confirmado }: { confirmado: boolean }) {
  if (!confirmado) return null;
  return (
    <section aria-labelledby="padrao-minimo-title" data-testid="padrao-minimo-imovel">
      <h2 id="padrao-minimo-title" className="sr-only">
        Padrão mínimo
      </h2>
      <ul className="divide-y divide-line">
        <li className="flex items-start gap-3" data-testid="padrao-minimo-confirmado">
          <ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-forest" aria-hidden />
          <span className="min-w-0 text-sm text-ink">
            {TEXTO_PADRAO_CONFIRMADO}
          </span>
        </li>
      </ul>
      {/* E1351 abria "O que é o padrão mínimo" na página (regra H15). E1454 fatia 2 (mockup aprovado): "Os N itens do padrão
          mínimo" fica FECHADO, com a frase-resumo; a explicação e cada item abrem ali mesmo e continuam no HTML. */}
      <AbreFecha
        className="mt-2 ml-8"
        testid="padrao-minimo-o-que-e"
        titulo={`Os ${ITENS_CONFORTO.length} itens do padrão mínimo`}
        resumo="O que todo imóvel da Viva tem, item a item"
      >
        <p className="text-sm text-muted">
          Os {ITENS_CONFORTO.length} itens que todo imóvel da Viva tem. O proprietário confirma cada um ao anunciar, e você confere na entrada.
          O que não conferir vira pendência com prazo para o proprietário corrigir.
        </p>
        <ul className="mt-2 divide-y divide-line">
          {ITENS_CONFORTO.map((i) => (
            <li key={i.chave} className="py-2 text-sm" data-testid={`padrao-minimo-item-${i.chave}`}>
              <span className="block font-semibold text-ink">{i.rotulo}</span>
              <span className="block text-muted">{i.criterio}</span>
            </li>
          ))}
        </ul>
      </AbreFecha>
    </section>
  );
}
