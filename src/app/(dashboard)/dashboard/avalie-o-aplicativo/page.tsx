import { Star } from "lucide-react";
import { Button, buttonClasses } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CartaoDoFim, COR_DO_FIM, LETRA_DO_FIM, TelaDoFim } from "@/components/menu-unico/tela-do-fim";
import { aplicativoNaLoja, HREF_LOJA_DA_VIVA, TEXTO_AINDA_NAO_NA_LOJA, TEXTO_AVALIE, TEXTO_LOJA, TITULO_AVALIE } from "@/lib/menu-unico/telas-do-fim";

export const metadata = { title: "Avalie o aplicativo", robots: { index: false } };

/**
 * E1427 produção — tela 16 do mapa do menu (mockup menu-destinos-celular.html): o convite para avaliar a Viva na loja.
 * Nada é avaliado aqui: "Avaliar agora" abre a página da Viva na loja, noutra aba.
 * E1482 (cura interina): enquanto o aplicativo não está na loja (a mesma chave da faixa "Abrir no app"), o botão fica
 * inerte e a tela diz o estado; a página da loja responderia 404.
 */
export default function TelaAvalieOAplicativo() {
  const naLoja = aplicativoNaLoja(process.env.NEXT_PUBLIC_APP_ANDROID_PUBLICADO);
  return (
    <TelaDoFim
      titulo={TITULO_AVALIE}
      centro
      testId="tela-avalie"
      topo={
        <div className="mb-3 flex justify-center gap-1" aria-hidden>
          {Array.from({ length: 5 }, (_, i) => (
            <Star key={i} className="h-10 w-10 fill-ink-fim text-ink-fim" />
          ))}
        </div>
      }
    >
      <p className={cn("px-2 text-center", COR_DO_FIM.apoio, LETRA_DO_FIM.intro)}>{TEXTO_AVALIE}</p>
      {naLoja ? (
        <>
          <CartaoDoFim>
            <p className={cn(COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>{TEXTO_LOJA}</p>
          </CartaoDoFim>
          <a href={HREF_LOJA_DA_VIVA} target="_blank" rel="noopener noreferrer" className={buttonClasses({ variant: "fim", className: "mt-3 w-full" })} data-testid="avalie-agora">
            Avaliar agora
          </a>
        </>
      ) : (
        <>
          <CartaoDoFim>
            <p className={cn(COR_DO_FIM.apoio, LETRA_DO_FIM.texto)} data-testid="avalie-sem-loja">{TEXTO_AINDA_NAO_NA_LOJA}</p>
          </CartaoDoFim>
          <Button type="button" variant="fim" disabled className="mt-3 w-full" data-testid="avalie-agora">
            Avaliar agora
          </Button>
        </>
      )}
    </TelaDoFim>
  );
}
