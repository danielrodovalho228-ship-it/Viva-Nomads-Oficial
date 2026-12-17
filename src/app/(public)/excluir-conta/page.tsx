import type { Metadata } from "next";
import { ExplicacaoApagarConta } from "@/components/account/explicacao-apagar-conta";

export const metadata: Metadata = {
  alternates: { canonical: "/excluir-conta" },
  title: "Excluir conta",
  description: "Como excluir sua conta na Viva Nomads: o que apagamos, o que fica guardado pelo prazo da lei e o que impede a exclusão.",
};

/*
  A22 (auditoria pública 03, 16/12): cumpre-se a promessa da Ajuda. /excluir-conta deixa de redirecionar para o painel
  (ORDEM-DUET-1997) e passa a ser uma página pública: explica o que apagamos, o que fica e o que impede a exclusão. O
  botão "Apagar minha conta" pede a entrada. É o endereço público que as lojas (Google Play) pedem para a exclusão de
  dados. O apagar em si continua dentro da conta (/dashboard/conta/apagar), com APAGAR e o código por e-mail.
*/
export default function ExcluirContaPage() {
  return (
    <div className="container-page py-12 md:py-16">
      <ExplicacaoApagarConta titulo="Excluir conta" />
    </div>
  );
}
