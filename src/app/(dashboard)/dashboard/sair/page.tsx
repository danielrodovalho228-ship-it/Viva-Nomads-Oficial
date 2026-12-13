import { TelaDoFim } from "@/components/menu-unico/tela-do-fim";
import { ConfirmarSaida } from "@/components/menu-unico/confirmar-saida";
import { TEXTO_SAIR, TITULO_SAIR } from "@/lib/menu-unico/telas-do-fim";

export const metadata = { title: "Sair", robots: { index: false } };

/** E1427 produção — tela 18 do mapa do menu (mockup menu-destinos-celular.html): a confirmação antes de sair. */
export default function TelaSair() {
  return (
    <TelaDoFim titulo={TITULO_SAIR} centro testId="tela-sair">
      <p className="px-2 text-center text-sm text-muted">{TEXTO_SAIR}</p>
      <ConfirmarSaida />
    </TelaDoFim>
  );
}
