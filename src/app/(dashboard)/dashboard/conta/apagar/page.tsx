import { CascaConta } from "@/components/account/casca-conta";
import { subtelaDaConta } from "@/lib/conta/secoes";
import { ApagarConta } from "@/components/account/apagar-conta";

// CC-4c: o nome da sub-tela vem de secoes.ts (SUBTELAS_CONTA), o mesmo no título, na faixa e no documento.
export const metadata = { title: subtelaDaConta("apagar").rotulo, robots: { index: false } };

/**
 * E1349 (ORDEM-DUET-1986) — Conta › Privacidade › Apagar minha conta. A mesma página no site e no app (D12): o app abre
 * /dashboard/conta por dentro (config/rotas-app.ts), sem ramo próprio.
 */
export default function ApagarContaPage() {
  return (
    <CascaConta ativo="privacidade" subtela="apagar" subtitulo="O que apagamos, o que fica e como confirmar.">
      <ApagarConta />
    </CascaConta>
  );
}
