import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { CartaoDoFim, COR_DO_FIM, LETRA_DO_FIM, LinhaDoFim, TelaDoFim } from "@/components/menu-unico/tela-do-fim";
import { HREF_ENVIAR_MENSAGEM, TEMAS_DA_FALE, TEXTO_EMERGENCIA, TEXTO_FALAR_COM_A_EQUIPE } from "@/lib/menu-unico/telas-do-fim";

export const metadata = { title: "Fale com a Viva", robots: { index: false } };

/**
 * E1427 produção — tela 15 do mapa do menu (mockup menu-destinos-celular.html): a central de ajuda dentro da Viva. Os
 * temas levam às páginas dos temas da Central de ajuda; "Enviar mensagem à equipe", à conversa e ao chamado (E84).
 */
export default function TelaFaleComAViva() {
  return (
    <TelaDoFim titulo="Fale com a Viva" testId="tela-fale">
      <CartaoDoFim titulo="Temas de ajuda" testId="fale-temas">
        {TEMAS_DA_FALE.map((t) => (
          <LinhaDoFim key={t.href} href={t.href} rotulo={t.rotulo} />
        ))}
      </CartaoDoFim>
      <CartaoDoFim titulo="Falar com a equipe">
        <p className={cn(COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>{TEXTO_FALAR_COM_A_EQUIPE}</p>
      </CartaoDoFim>
      <CartaoDoFim titulo="Emergência de verdade" testId="fale-emergencia">
        <p className={cn(COR_DO_FIM.apoio, LETRA_DO_FIM.texto)}>{TEXTO_EMERGENCIA}</p>
      </CartaoDoFim>
      <ButtonLink href={HREF_ENVIAR_MENSAGEM} variant="fim" className="mt-3 w-full" data-testid="fale-enviar">
        Enviar mensagem à equipe
      </ButtonLink>
    </TelaDoFim>
  );
}
