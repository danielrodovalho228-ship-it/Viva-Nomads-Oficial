import { CascaConta } from "@/components/account/casca-conta";
import { ChangePassword, FecharOutrasSessoes, SairDeTodosAparelhos } from "@/components/account/conta-secoes";
import { ConfiancaLista } from "@/components/account/conta-blocos";
import { DocumentosDasCasas } from "@/components/account/documentos-das-casas";
import { DuasEtapasPanel } from "@/components/seguranca/duas-etapas";
import { SessoesAparelhos } from "@/components/seguranca/sessoes-aparelhos";
import { EstadoDeRelance } from "@/components/seguranca/estado-relance";
import { AlertasAparelho } from "@/components/seguranca/alertas-aparelho";
import { PortasDificeis } from "@/components/seguranca/portas-dificeis";
import { safeInternalPath } from "@/lib/safe-redirect";

export const metadata = { title: "Segurança e verificações", robots: { index: false } };

/**
 * Conta → Segurança e verificações (E176 parte 2: item próprio no menu da Conta; antes, subtela de Privacidade). O endereço fica
 * o mesmo: o portão do admin manda ativar o 2FA aqui (CAMINHO_ATIVAR_2FA). E66 (QA 24/10): a lista de confiança (e-mail,
 * celular, identidade, LinkedIn, duas etapas, senha), que o desenho perfil-05 não tem na Privacidade, mora aqui.
 * Segurança F3b: "Se algo der errado" (Perdi o celular e Recuperar o acesso), depois das saídas.
 * Segurança F2c: os alertas de aparelho novo (Fui eu / Não fui eu) e o aviso da trava do dinheiro, antes de tudo.
 * Segurança F1c: "Acesso e segurança" (o estado de relance) no topo.
 * Segurança F1b: "Sessões e aparelhos" (cada sessão aberta, Fechar e Não fui eu) vem antes dos botões de saída.
 * Segurança F1: "Fechar as outras sessões" (este aparelho fica) vem antes do "Sair de todos".
 * E391 (1): "Sair de todos os aparelhos" mora aqui, separado do "Sair" do menu da Conta (que é só deste aparelho).
 */
export default async function SegurancaPage({ searchParams }: { searchParams: Promise<{ obrigatorio?: string; redirect?: string }> }) {
  const { obrigatorio, redirect } = await searchParams;
  return (
    <CascaConta ativo="seguranca" subtitulo="Troque a senha, ative a verificação em duas etapas e confira as verificações da conta.">
      <AlertasAparelho />
      <EstadoDeRelance />
      <DuasEtapasPanel obrigatorio={obrigatorio === "admin"} destino={safeInternalPath(redirect, "/admin")} />
      <ChangePassword />
      <SessoesAparelhos />
      <FecharOutrasSessoes />
      <SairDeTodosAparelhos />
      <PortasDificeis />
      <div className="mt-8">
        <ConfiancaLista />
        {/* Menu telas 5 e 12: o documento de cada casa, ao lado da identidade (só para quem tem casa). */}
        <DocumentosDasCasas />
      </div>
    </CascaConta>
  );
}
