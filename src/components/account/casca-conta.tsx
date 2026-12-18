"use client";

import Link from "@/components/ui/link";
import { VoltarCelular } from "@/components/ui/voltar-celular";
import { VoltarLista } from "@/components/ui/voltar-lista";
import { LINHA_FECHAMENTO_CONTA } from "@/lib/conta/secoes";
import { itemDaSecao, subtelaDaConta, type SecaoConta, type SubtelaId } from "@/lib/conta/secoes";
import { cn } from "@/lib/utils";
import { COR_DO_FIM, LETRA_DO_FIM } from "@/components/menu-unico/tela-do-fim";
import { CASCA_SOMBRA_CARTOES, TITULO_TELA_CONTA } from "@/lib/conta/visual-mockup";

/**
 * A1 — a casca das telas da Conta (mockups perfil-01..08): fundo clean (E166; antes, areia); no celular, "‹ Conta" volta ao
 * menu e o título fica no topo. Cura da casca (SEQ): sem a barra lateral "Conta" (estacionada em nav-lateral-conta.tsx);
 * a navegação da Conta é o grupo Conta do menu único, que marca a tela atual. Um H1 por tela
 * (o nome da seção). `lateral` (opcional) é a coluna da direita no computador (ex.: o espelho do Perfil).
 */
export function CascaConta({
  ativo,
  titulo,
  subtitulo,
  children,
  topoDireita,
  trilha,
  subtela,
  provisoria,
  cabecaDoMenu,
}: {
  ativo: SecaoConta;
  /** H1 das telas próprias do menu (as constantes TITULO_* delas, lidas de secoes.ts); sem ele, o nome da seção. */
  titulo?: string;
  subtitulo?: string;
  children: React.ReactNode;
  /** No Perfil, o título e o subtítulo ficam na coluna da direita (acima do espelho), como no desenho. */
  topoDireita?: boolean;
  /** "Conta › <seção>" acima do título no computador (mockup perfil-05). */
  trilha?: boolean;
  /**
   * Tela dentro de uma seção (ex.: Sair da Viva, em Privacidade): E176 — "← <seção>" no topo, em toda largura. CC-4c
   * (seguimento da casca, 16/12): é o id da sub-tela em secoes.ts (SUBTELAS_CONTA), de onde vêm o título e a secção mãe
   * do voltar; a página não escreve nenhum dos dois.
   */
  subtela?: SubtelaId;
  /**
   * E972 (ORDEM-DUET-2169): a casca do carregamento (loading.tsx) — o mesmo desenho, mas só desenho: inert e aria-hidden,
   * sem data-testid, sem data-conta-casca e sem H1. Enquanto a página chega pelo streaming ela convive com a casca real,
   * e o leitor de tela, o clique e as specs só podem achar UMA Conta (no lab, com o piloto, eram duas).
   */
  provisoria?: boolean;
  /**
   * Cura TD-1 da Pista 4 (#4768): as telas próprias do menu da Conta (mockup menu-destinos-celular.html, telas 10 a 13)
   * levam a cabeça do mockup — "← Conta" à esquerda, o título de 21 px alinhado à esquerda (LETRA_DO_FIM, COR_DO_FIM),
   * sem subtítulo no ecrã (fica para o leitor de tela) e sem a linha de fechamento. As seções antigas da Conta seguem
   * com a cabeça delas (a família da linha 694 da matriz, relatada ao Gerente).
   */
  cabecaDoMenu?: boolean;
}) {
  const daSubtela = subtela ? subtelaDaConta(subtela) : null;
  // CC-4c: o voltar da sub-tela vai à secção mãe dela (a da fonte, não a que a página diz).
  const atual = itemDaSecao(daSubtela ? daSubtela.mae : ativo);
  const tid = (id: string) => (provisoria ? undefined : id);
  const Titulo = provisoria ? "p" : "h1";
  // Um título de tela só (o do topo; o lateral é o do Perfil): a cabeça do menu muda a letra, não o elemento.
  const tituloDaTela = (
    <Titulo className={cabecaDoMenu ? cn("font-title font-semibold", COR_DO_FIM.tinta, LETRA_DO_FIM.titulo) : cn(TITULO_TELA_CONTA, "px-12 text-center lg:px-0 lg:text-left")} data-testid={tid("conta-h1")}>
      {daSubtela?.rotulo ?? titulo ?? atual.rotulo}
    </Titulo>
  );
  const cabecalho = cabecaDoMenu ? (
    <header className="min-w-0" data-testid={tid("conta-cabecalho")}>
      <Link
        href="/dashboard/conta"
        className="mb-1 inline-flex min-h-11 items-center gap-1 text-[13.5px] font-semibold text-voltar-fim hover:underline"
        data-testid={tid("conta-voltar-menu")}
      >
        ← Conta
      </Link>
      {tituloDaTela}
      {subtitulo && <p className="sr-only">{subtitulo}</p>}
    </header>
  ) : (
    <header className={cn("min-w-0", topoDireita && "xl:hidden")} data-testid={tid("conta-cabecalho")}>
      {/* E176 (parte 2): o padrão único de voltar nas filhas da Conta — "← <seção>" no topo, celular e computador. */}
      {subtela && <VoltarLista href={atual.href} rotulo={atual.rotulo} />}
      {trilha && (
        <nav aria-label="Trilha" className="mb-1 hidden text-base text-muted lg:block" data-testid={tid("conta-trilha")}>
          <Link href="/dashboard/conta" className="hover:text-forest">
            Conta
          </Link>
          <span aria-hidden> › </span>
          <span aria-current={provisoria ? undefined : "page"}>{atual.rotulo}</span>
        </nav>
      )}
      {/* Celular (mockups): a seta de voltar e o título na mesma linha, o título centralizado. */}
      <div className="relative flex min-h-11 items-center justify-center lg:justify-start">
        {/* E69: volta para onde a pessoa estava; aberta direto, para a Conta (ou a seção, numa subtela). Ter título
            próprio não faz da tela uma subtela ("Meus dados" é a seção Dados). */}
        {!subtela && <VoltarCelular padrao="/dashboard/conta" rotulo="Conta" className="absolute left-0" />}
        {tituloDaTela}
      </div>
      {subtitulo && <p className="mt-1 text-center text-sm text-muted lg:text-left">{subtitulo}</p>}
    </header>
  );
  return (
    // Cura da casca da Conta (SEQ-1 a SEQ-11; MU-1, MU-4, MU-5): sem a barra lateral "CONTA", em todas as larguras; a
    // navegação da Conta vive só no menu único (o grupo Conta). A coluna antiga está estacionada em nav-lateral-conta.tsx.
    <div className={cn("grid gap-6", CASCA_SOMBRA_CARTOES)}
      {...(provisoria ? { inert: true, "aria-hidden": true, "data-conta-casca-provisoria": true } : { "data-conta-casca": true, "data-secao": ativo })}
    >
      <div className="min-w-0">
        {!topoDireita && <div className="mb-6">{cabecalho}</div>}
        {topoDireita && <div className="mb-6 xl:hidden">{cabecalho}</div>}
        {children}
        {!provisoria && !cabecaDoMenu && <FechamentoConta />}
      </div>
    </div>
  );
}

/**
 * E75 (padrão de fechamento, 24/10): toda tela da Conta e o menu terminam numa linha institucional curta, logo
 * depois do último cartão — sem altura forçada nem vão bege embaixo.
 */
export function FechamentoConta() {
  return (
    <p className="mt-8 text-center text-xs text-muted" data-testid="conta-fechamento">
      {LINHA_FECHAMENTO_CONTA}
    </p>
  );
}

/** Título e subtítulo da seção para a coluna da direita (Perfil no computador). */
export function TituloSecaoLateral({ ativo, subtitulo }: { ativo: SecaoConta; subtitulo: string }) {
  return (
    <header className="hidden xl:block" data-testid="conta-cabecalho-lateral">
      {/* No computador o H1 do Perfil fica aqui (o do topo some a partir de 1280 px, onde a coluna da direita aparece): um H1 visível por largura. */}
      <h1 className={TITULO_TELA_CONTA} data-testid="conta-h1-lateral">
        {itemDaSecao(ativo).rotulo}
      </h1>
      <p className="mt-1 text-sm text-muted">{subtitulo}</p>
    </header>
  );
}
