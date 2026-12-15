"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { vistaDoFechamento, voltarDoAssistente } from "@/lib/fechamento/vista";
import { PageTitle, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { useDashDemo } from "@/lib/demo/demo-mode";
import { SAMPLE_PROPERTIES } from "@/lib/properties";
import { COMMISSION_BY_PLAN } from "@/lib/constants";
import type { FechamentoContexto } from "@/lib/data/leads-actions";
import type { LinhaDoFecho } from "@/lib/fechamento/fechos-do-dono";
import { SUBTITULO_FECHOS } from "@/lib/fechamento/verificacoes-do-fecho";
import { ClosingFlow } from "./closing-flow";
import { SeusFechamentos, TEXTOS_FECHOS } from "./seus-fechamentos";

/**
 * Contexto de DEMONSTRAÇÃO (admin, modo demo): candidatura aceita fictícia, com
 * o selo "Exemplo". Nunca aparece em conta real. consistency-ignore: persona de
 * demonstração, renderizada só sob o gate demo.
 */
const SAMPLE_CTX: FechamentoContexto = {
  leadId: "demo",
  property: SAMPLE_PROPERTIES.find((p) => p.id === "ube-001") ?? SAMPLE_PROPERTIES[0],
  tenantName: "Ana Carvalho", // consistency-ignore: persona de demonstração
  planoId: "essential",
  planoNome: "Essencial",
  comissaoRate: COMMISSION_BY_PLAN.essential,
  acceptedAt: "2026-01-15",
  contractNumber: "CTR-2026-0042", // consistency-ignore: nº de contrato de demonstração
};

/**
 * Fronteira demo/real do fechamento:
 *  - modo demonstração (admin) → fluxo completo sobre a candidatura de exemplo;
 *  - conta real COM candidatura aceita → fluxo sobre os dados reais herdados;
 *  - conta real SEM candidatura aceita → o fechamento NÃO existe: guarda que
 *    aponta para os interessados (fim do imóvel-amostra fixo).
 */
/** E1090: os fechos do dono, já na ordem (a regra pura decide), e a linha que o assistente mostra agora. */
export interface FechosDaPagina {
  linhas: LinhaDoFecho[];
  foraDoTeto: number;
  /** A chave da linha que o assistente aberto mostra. */
  atual: string | null;
  /** R9: o `?c=` pedido não é um fechamento deste dono. */
  naoEncontrado: boolean;
  /** Caso 12: há candidaturas aceitas, mas nenhuma por fechar. */
  temAceitas: boolean;
}

export function ClosingClient({ realCtx, fechos = null, pedido = false }: { realCtx: FechamentoContexto | null; fechos?: FechosDaPagina | null; pedido?: boolean }) {
  const demo = useDashDemo();
  const pathname = usePathname() ?? "/dashboard/fechamento";

  // R11: a demonstração do admin fica como está — o exemplo fixo, sem lista.
  // F0-2 (Pista 4, 14/12): o mesmo voltar do assistente — dentro de Ferramentas, nenhum "← Interessados" a mais.
  if (demo) return <ClosingFlow ctx={SAMPLE_CTX} demo voltar={voltarDoAssistente(pathname)} />;

  // E1472 (7): lista OU detalhe, nunca empilhados (antes a lista ficava por cima do assistente). O `?c=` pedido abre o
  // detalhe; sem ele, com dois fechamentos ou mais, a lista; com um só, o detalhe.
  const linhas = fechos?.linhas.length ?? 0;
  const vista = vistaDoFechamento({ pedido, linhas, naoEncontrado: fechos?.naoEncontrado ?? false, temContexto: Boolean(realCtx), listaPrimeiro: pathname.startsWith("/dashboard/ferramentas/") });

  if (vista === "detalhe" && realCtx)
    return (
      <>
        {linhas > 1 && (
          <Link href={pathname} className="mb-3 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline underline-offset-4" data-testid="fechamento-ver-lista">
            Ver todos os fechamentos
          </Link>
        )}
        {/* E1201: uma instância por estadia (candidatura + proposta). "Abrir fechamento" na lista navega no cliente
            para a mesma página; sem a key, o estado do fecho anterior (a data de início, que vai ao contrato, o prazo,
            os ocupantes, o passo, o "gerado"…) atravessava para o novo. */}
        <ClosingFlow key={`${realCtx.leadId}:${realCtx.proposta?.id ?? ""}`} ctx={realCtx} demo={false} voltar={voltarDoAssistente(pathname)} />
      </>
    );
  if (vista === "lista" && fechos)
    return (
      <>
        <PageTitle title="Fechamento" subtitle={SUBTITULO_FECHOS} />
        {/* Só a lista: nenhuma linha está "aberta agora" (o assistente não está na tela), e o link fica no mesmo caminho. */}
        <SeusFechamentos linhas={fechos.linhas} foraDoTeto={fechos.foraDoTeto} atual={null} naoEncontrado={fechos.naoEncontrado} base={pathname} />
      </>
    );

  // Caso 12 (R10): há aceitas, mas todas voltaram ao dono (pré-aceitação expirada, sem contrato) — não é "nenhuma aceita".
  if (fechos?.temAceitas)
    return (
      <>
        <PageTitle title="Fechamento" subtitle="O fechamento começa quando você aceita um candidato — ele herda o imóvel, as partes e os valores da candidatura." />
        <EmptyState
          ilustracao="contrato"
          title={TEXTOS_FECHOS.semPorFecharTitulo}
          text={TEXTOS_FECHOS.semPorFecharTexto}
          action={
            <ButtonLink href="/dashboard/leads" variant="primary">
              Ver interessados
            </ButtonLink>
          }
        />
      </>
    );

  return (
    <>
      <PageTitle
        title="Fechamento"
        subtitle="O fechamento começa quando você aceita um candidato — ele herda o imóvel, as partes e os valores da candidatura."
      />
      <EmptyState
        ilustracao="escolha"
        title="Nenhuma candidatura aceita ainda"
        text="Aceite um interessado em Interessados para iniciar o fechamento. Cada contrato nasce de uma candidatura aceita — nada de dados de exemplo."
        action={
          <ButtonLink href="/dashboard/leads" variant="primary">
            Ver interessados
          </ButtonLink>
        }
      />
    </>
  );
}
