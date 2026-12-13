import { Award } from "lucide-react";
import { NIVEIS, ROTULO_NIVEL } from "@/config/niveis";
import { CRITERIO_NIVEL, textoDiferenciais, textoExtras, textoRuido, tituloNivel } from "@/lib/niveis/exibicao";
import type { NivelNaFicha } from "@/lib/data/exibicao-59";
import { AbreFecha } from "@/components/ui/abre-fecha";

/**
 * Adendo 59.1, Parte A — bloco "Nível Conforto" na página do imóvel, junto do "Bom saber": o critério em uma frase, as
 * áreas acima do nível, o ruído como fato, os extras e "· vistoriado" quando houver vistoria. Sem nível calculado (ou
 * abaixo do Essencial), o bloco não aparece. Nível é fato, não selo.
 */
export function NivelImovel({ dados, comodidades = [] }: { dados: NivelNaFicha | null | undefined; comodidades?: readonly string[] }) {
  const titulo = tituloNivel(dados?.nivel, dados?.vistoriado);
  if (!dados || !titulo || dados.nivel === "em_adequacao") return null;
  const diferenciais = textoDiferenciais(dados.diferenciais);
  const ruido = textoRuido(dados.ruidoClasse, dados.isolamento);
  // E604: o extra que repete uma comodidade do anúncio não aparece aqui (fica nas comodidades).
  const extras = textoExtras(dados.extras, comodidades);
  return (
    <section aria-labelledby="nivel-imovel-title" data-testid="nivel-imovel" data-nivel={dados.nivel}>
      <div className="flex items-start gap-3">
        <Award className="mt-1 h-5 w-5 shrink-0 text-forest" aria-hidden />
        <div className="min-w-0">
          <h2 id="nivel-imovel-title" className="text-base font-semibold text-ink" data-testid="nivel-titulo">
            {titulo}
          </h2>
          <p className="mt-1 text-sm text-muted" data-testid="nivel-criterio">
            {CRITERIO_NIVEL[dados.nivel]}
          </p>
        </div>
      </div>
      {(diferenciais || ruido || extras) && (
        <dl className="mt-3 ml-8 divide-y divide-line border-t border-line text-sm">
          {diferenciais && (
            <div className="flex flex-col gap-1 py-2 sm:flex-row sm:gap-3" data-testid="nivel-diferenciais">
              <dt className="shrink-0 text-muted sm:w-32">Acima do nível</dt>
              <dd className="min-w-0 text-ink">{diferenciais}</dd>
            </div>
          )}
          {ruido && (
            <div className="flex flex-col gap-1 py-2 sm:flex-row sm:gap-3" data-testid="nivel-ruido">
              <dt className="shrink-0 text-muted sm:w-32">Ruído</dt>
              <dd className="min-w-0 text-ink">{ruido}</dd>
            </div>
          )}
          {extras && (
            <div className="flex flex-col gap-1 py-2 sm:flex-row sm:gap-3" data-testid="nivel-extras">
              <dt className="shrink-0 text-muted sm:w-32">Extras</dt>
              <dd className="min-w-0 text-ink">{extras}</dd>
            </div>
          )}
        </dl>
      )}
      {/* E1351 abria "Como funcionam os níveis" na página (regra H15). E1454 fatia 2 (mockup aprovado): fica FECHADO, com a
          frase-resumo e o botão de abrir e fechar; o texto todo abre ali mesmo e continua no HTML. */}
      <AbreFecha
        className="mt-2 ml-8 border-t border-line"
        testid="nivel-como-funciona"
        titulo="Como funcionam os níveis"
        resumo="Essencial, Conforto e Premium em três frases"
      >
        <ul className="divide-y divide-line">
          {NIVEIS.map((n) => (
            <li key={n} className="py-2 text-sm" data-testid={`nivel-como-funciona-${n}`}>
              <span className="block font-semibold text-ink">{ROTULO_NIVEL[n]}</span>
              <span className="block text-muted">{CRITERIO_NIVEL[n]}</span>
            </li>
          ))}
        </ul>
        <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-muted">
          <li>O nível é o da área mais fraca do imóvel: sono, clima, banho, cozinha, sala, trabalho, internet, lavanderia e ruído.</li>
          <li>Áreas acima do nível aparecem como “Acima do nível”.</li>
          <li>O morador confere os itens na entrada. Item que não confere tira o nível até o proprietário corrigir.</li>
          <li>O nível não muda a ordem da busca.</li>
        </ul>
      </AbreFecha>
    </section>
  );
}
