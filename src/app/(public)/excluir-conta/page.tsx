import type { Metadata } from "next";
import { redirect } from "next/navigation";

export const metadata: Metadata = { robots: { index: false, follow: true } };

/*
  ORDEM-DUET-1992 (correção 4): a página pública antiga de excluir a conta (e-mail + link) apagava auth.users em cascata
  e deixa de funcionar com a 0385. Leva à página nova, que explica o que se apaga e o que fica e leva a Conta › Privacidade
  › Apagar minha conta (o mesmo fluxo no site e no app). O endereço fica: é o que as lojas e o rodapé publicam.
*/
export default function ExcluirContaPage() {
  redirect("/privacidade/apagar-conta");
}
