import { CascaConta } from "@/components/account/casca-conta";
import { ApagarConta } from "@/components/account/apagar-conta";

export const metadata = { title: "Apagar minha conta", robots: { index: false } };

/**
 * E1349 (ORDEM-DUET-1986) — Conta › Privacidade › Apagar minha conta. A mesma página no site e no app (D12): o app abre
 * /dashboard/conta por dentro (config/rotas-app.ts), sem ramo próprio.
 */
export default function ApagarContaPage() {
  return (
    <CascaConta ativo="privacidade" subtela titulo="Apagar minha conta" subtitulo="O que apagamos, o que fica e como confirmar.">
      <ApagarConta />
    </CascaConta>
  );
}
