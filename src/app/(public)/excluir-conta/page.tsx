import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { robots: { index: false, follow: true } };

/*
  ORDEM-DUET-1992 (correção 4): a página pública antiga de excluir a conta (e-mail + link) apagava auth.users em cascata
  e deixa de funcionar com a 0385. ORDEM-DUET-1997 (decisão 2): leva à página do PAINEL (Conta › Privacidade › Apagar
  minha conta, /dashboard/conta/apagar); sem sessão, a guarda do painel pede a entrada e volta lá. O endereço fica: é o
  que as lojas e o rodapé publicam.
*/
export default function ExcluirContaPage() {
  redirect("/dashboard/conta/apagar");
}
