import { Star } from "lucide-react";
import { buttonClasses } from "@/components/ui/button";
import { CartaoDoFim, TelaDoFim } from "@/components/menu-unico/tela-do-fim";
import { HREF_LOJA_DA_VIVA, TEXTO_AVALIE, TEXTO_LOJA, TITULO_AVALIE } from "@/lib/menu-unico/telas-do-fim";

export const metadata = { title: "Avalie o aplicativo", robots: { index: false } };

/**
 * E1427 produção — tela 16 do mapa do menu (mockup menu-destinos-celular.html): o convite para avaliar a Viva na loja.
 * Nada é avaliado aqui: "Avaliar agora" abre a página da Viva na loja, noutra aba.
 */
export default function TelaAvalieOAplicativo() {
  return (
    <TelaDoFim
      titulo={TITULO_AVALIE}
      centro
      testId="tela-avalie"
      topo={
        <div className="mb-3 flex justify-center gap-1" aria-hidden>
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} className="h-10 w-10 fill-champagne text-champagne" />
          ))}
        </div>
      }
    >
      <p className="px-2 text-center text-sm text-muted">{TEXTO_AVALIE}</p>
      <CartaoDoFim>
        <p className="text-sm text-muted">{TEXTO_LOJA}</p>
      </CartaoDoFim>
      <a href={HREF_LOJA_DA_VIVA} target="_blank" rel="noopener noreferrer" className={buttonClasses({ className: "mt-3 w-full" })} data-testid="avalie-agora">
        Avaliar agora
      </a>
    </TelaDoFim>
  );
}
