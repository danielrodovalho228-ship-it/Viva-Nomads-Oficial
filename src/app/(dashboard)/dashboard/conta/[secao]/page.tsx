import { notFound, redirect } from "next/navigation";
import { CascaConta } from "@/components/account/casca-conta";
import { TelaAjuda } from "@/components/account/tela-ajuda";
import { ContaDeTesteDoServidor } from "@/components/account/conta-de-teste-do-servidor";
import { TelaPapeis } from "@/components/account/tela-papeis";
import { PerfilTela } from "@/components/account/perfil-tela";
import { AncoraAntigaDaConta, VoltarAoMenuSeTelaEstreita } from "@/components/account/largura-e-ancora";
import { RolarAteAncora } from "@/components/account/rolar-ate-ancora";
import { MeuLocalTrabalho } from "@/components/account/meu-local-trabalho";
import { TelefoneVerificacao } from "@/components/account/telefone-verificacao";
import { DadosPessoais, DocumentoPessoa } from "@/components/account/conta-secoes";
import { TelaPrivacidade } from "@/components/account/tela-privacidade";
import { ComoOsOutrosTeVeem } from "@/components/account/como-os-outros-te-veem";
import { HREF_PERFIL_COMO_TE_VEEM } from "@/lib/conta/perfil-unico";
import { PagamentosConta } from "@/components/account/pagamentos-conta";
import { SeusDadosRegras } from "@/components/account/seus-dados-regras";
import { DegrausPerfil } from "@/components/account/degraus-perfil";
import { RedesPrivadas } from "@/components/account/redes-privadas";
import { SUBTITULO_PAPEIS } from "@/lib/conta/tela-papeis";
import { ALIAS_SECAO, type SecaoConta } from "@/lib/conta/secoes";
import { getPerfilInicial } from "@/lib/data/perfil-actions";
import { meuPerfilPublico } from "@/lib/data/papeis-actions";
import { usuarioDaSessaoServidor } from "@/lib/auth/sessao-servidor";
import { comLimite, LIMITE_CASCA_MS } from "@/lib/painel/com-limite";

/**
 * Telas da Conta (A1): cada seção na casca (menu lateral no computador; "‹ Conta" no celular), um H1 por tela.
 * /seguranca (senha e duas etapas) e /excluir (Sair da Viva) são subtelas de Privacidade, com rota própria na casca.
 * E789: página de SERVIDOR. O Perfil lê perfil e dados aqui, antes da primeira pintura, e a tela já chega preenchida
 * (antes: página de cliente → esqueleto → duas Server Actions enfileiradas do navegador → ~5 s de cartões vazios).
 */
export default async function ContaSecaoPage({ params }: { params: Promise<{ secao: string }> }) {
  const { secao: bruta } = await params;
  // E1487 (um perfil só): o perfil público deixou de ser subtela. O endereço antigo leva ao Perfil, que abre com o bloco
  // "Como os outros veem você" (antes, E898: subtela do Perfil na casca, com "← Perfil" no topo).
  if (bruta === "perfil-publico") redirect(HREF_PERFIL_COMO_TE_VEEM);
  const secao = (ALIAS_SECAO[bruta] ?? bruta) as SecaoConta;
  switch (secao) {
    case "perfil": {
      // Falha na leitura do servidor → null: a tela cai no caminho do navegador, que mostra "Tentar de novo" (achado 70).
      // E972: a prévia ("como te veem") também é lida aqui, em paralelo com o perfil — antes ela só era buscada pelo
      // navegador depois de carregar, e o cartão ficava em esqueleto nos primeiros segundos. Falhou → null: a prévia cai
      // no caminho do navegador (espera e, se falhar de novo, avisa com "tentar de novo"; E799).
      const leituraDaPrevia = meuPerfilPublico().catch(() => null);
      const inicial = await getPerfilInicial().catch(() => null);
      const previaInicial = await leituraDaPrevia;
      return (
        <CascaConta ativo="perfil" topoDireita>
          {/* E1487: o Perfil abre com "Como os outros veem você" (o espelho do perfil público) e a edição por baixo. */}
          <ComoOsOutrosTeVeem />
          <PerfilTela inicial={inicial} previaInicial={previaInicial} />
          {/* E979: cookie da largura desatualizado → no celular, volta ao menu da Conta. Vem ANTES da âncora antiga: lê a
              âncora do endereço para decidir, e a âncora antiga pode tirá-la (a do próprio Perfil, sem alvo na tela). */}
          <VoltarAoMenuSeTelaEstreita />
          {/* E798: /dashboard/conta#documento (link antigo) chega aqui pelo redirecionamento do servidor; vai à seção certa. */}
          <AncoraAntigaDaConta />
        </CascaConta>
      );
    }
    case "papeis":
      return (
        <CascaConta ativo="papeis" subtitulo={SUBTITULO_PAPEIS}>
          <TelaPapeis />
        </CascaConta>
      );
    case "dados":
      return (
        <CascaConta ativo="dados">
          {/* CC-4b (coordenador, 16/12): o título é "Dados", o nome de secoes.ts (antes, "Meus dados" escrito aqui). Mockup
              perfil-04: o cartão dos dados. Embaixo, os blocos já aprovados que o desenho não mostra. */}
          <DadosPessoais />
          <RedesPrivadas />
          <TelefoneVerificacao />
          <DocumentoPessoa />
          <MeuLocalTrabalho />
          <div className="mt-6">
            <DegrausPerfil />
          </div>
          {/* E67b: o cartão final curto — o que a Viva guarda, por quanto tempo, e o caminho para a Privacidade. */}
          <div className="mt-6">
            <SeusDadosRegras />
          </div>
          {/* E1007: a seção da âncora (#documento, #celular) vai para a vista e fica lá enquanto a página assenta. */}
          <RolarAteAncora />
        </CascaConta>
      );
    case "privacidade":
      return (
        <CascaConta ativo="privacidade" trilha>
          {/* Mockup perfil-05: as chaves, "Baixar meus dados" e "Excluir minha conta". E66 (QA 24/10): a lista de segurança
              (e-mail, celular, identidade, LinkedIn, duas etapas, senha) mora na rota própria /dashboard/conta/seguranca. */}
          <TelaPrivacidade />
        </CascaConta>
      );
    case "notificacoes":
      // E176 (parte 2): Notificações é uma página só (/dashboard/notificacoes). O redirect do next.config chega antes.
      redirect("/dashboard/notificacoes");
    case "seguranca":
      // A seção Segurança e verificações tem rota própria. A tela 12 do menu ("documentos-e-verificacao") também tem página
      // própria, que vence esta rota dinâmica; o apelido dela só acende a Segurança no menu da Conta.
      redirect("/dashboard/conta/seguranca");
    case "pagamentos":
      return (
        <CascaConta ativo="pagamentos">
          <PagamentosConta />
        </CascaConta>
      );
    case "ajuda": {
      // E1136: a Caixa de e-mails de teste precisa de saber se a conta é de teste mesmo quando a sessão do navegador
      // não leu o perfil. Lido aqui, com prazo, e passado por contexto; não leu = null (vale a sessão do navegador).
      const contaDeTeste = await comLimite(usuarioDaSessaoServidor(), LIMITE_CASCA_MS)
        .then((u) => (u ? u.isTeste === true : null))
        .catch(() => null);
      return (
        <CascaConta ativo="ajuda">
          <ContaDeTesteDoServidor valor={contaDeTeste}>
            <TelaAjuda />
          </ContaDeTesteDoServidor>
        </CascaConta>
      );
    }
    default:
      notFound();
  }
}
