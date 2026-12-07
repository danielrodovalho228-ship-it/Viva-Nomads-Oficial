import type { Metadata } from "next";
import { dataBRT } from "@/lib/datas-brasilia";
import { HREF_CONTRATO_DA_ESTADIA } from "@/lib/estadia/estadia";
import Link from "next/link";
import { FileSignature, MessageSquare } from "lucide-react";
import { PageTitle, Panel, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { listMinhasCandidaturas, type MinhaCandidatura } from "@/lib/data/leads-actions";
import { DocumentosInquilino } from "@/components/documentos-inquilino";
import { PROXIMO_PASSO_CANDIDATURA, type RotuloCandidatura } from "@/lib/candidaturas/status";
import { VinculoMorador } from "@/components/triagem/vinculo-morador";
import { triagemVinculoAtiva } from "@/lib/triagem/chave";
import { PedirOrcamento } from "@/components/candidaturas/pedir-orcamento";
import { numeroPublicoPedido, podePedirOrcamento } from "@/lib/pedido-ref";
import { NotaDiasUteis } from "@/components/ui/nota-dias-uteis";

export const metadata: Metadata = {
  title: "Minhas candidaturas",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const TOM: Record<RotuloCandidatura["tom"], string> = {
  neutro: "bg-slate-100 text-muted",
  andamento: "bg-blue-50 text-blue-700",
  sucesso: "bg-emerald-100 text-emerald-700",
  encerrado: "bg-slate-100 text-muted",
};

/** E440 + E1088: o cartão mostra o "Pedir orçamento" pela MESMA regra do servidor (aceito, sem orçamento em aberto,
    e todos os contratos da candidatura assinados pelos dois, ou nenhum; o cancelado não conta). */
const podePedir = (c: MinhaCandidatura) =>
  podePedirOrcamento({ situacao: c.situacao.chave, temOrcamentoAberto: c.temOrcamentoAberto, contratos: c.contratosDoPedido }) && !!numeroPublicoPedido(c.id);

export default async function CandidaturasPage() {
  const [candidaturas, triagemLigada] = await Promise.all([listMinhasCandidaturas({ exigir: true }), triagemVinculoAtiva()]);

  return (
    <>
      <PageTitle
        title="Minhas candidaturas"
        subtitle="Acompanhe suas candidaturas do envio até a resposta: o proprietário responde em até 1 dia útil. A conversa segue sempre pela plataforma."
      />
      {/* Prompt 52 (chave TRIAGEM_VINCULO_ATIVA): o comprovante de vínculo, no degrau da candidatura aceita. */}
      {triagemLigada && <VinculoMorador />}

      {candidaturas.length === 0 ? (
        <EmptyState
          icon={FileSignature}
          title="Você ainda não se candidatou"
          text="Quando você se candidatar a um imóvel, o acompanhamento aparece aqui — enviada, em análise e a resposta do proprietário."
          action={
            <ButtonLink href="/buscar" variant="primary">
              Explorar imóveis
            </ButtonLink>
          }
        />
      ) : (
        <div className="grid gap-3">
          {candidaturas.map((c) => (
            <Panel key={c.id} id={`candidatura-${c.id}`} className="scroll-mt-24" data-testid="candidatura-item">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="font-title text-base font-semibold text-ink">{c.propertyTitle}</h3>
                  {c.enviadaEm && (
                    <p className="text-xs text-muted">
                      Enviada em {dataBRT(c.enviadaEm)}
                      {c.reenviada && (
                        <span className="ml-2 rounded-full bg-sage-100 px-2 py-1 font-semibold text-forest" data-testid="candidatura-reenviada">
                          Reenviada
                        </span>
                      )}
                    </p>
                  )}
                  {c.reenviada && c.primeiroEnvioEm && (
                    <p className="text-xs text-muted">Enviada pela primeira vez em {dataBRT(c.primeiroEnvioEm)}</p>
                  )}
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${TOM[c.situacao.tom]}`}
                  >
                    {c.situacao.label}
                  </span>
                  {c.situacao.chave === "aceita" && (
                    <Link
                      href="/dashboard/mensagens"
                      className="inline-flex items-center gap-2 text-sm font-medium text-forest hover:underline"
                    >
                      <MessageSquare className="h-4 w-4" /> Conversar
                    </Link>
                  )}
                </div>
              </div>
              {/* E314 (QA 31/10): em aberto, o cartão diz o que acontece agora e o próximo passo (padrão do "Aceita"). */}
              {PROXIMO_PASSO_CANDIDATURA[c.situacao.chave] && (
                <div className="mt-3 border-t border-sage-200 pt-3 text-sm" data-testid="candidatura-proximo-passo">
                  <p className="text-ink">{PROXIMO_PASSO_CANDIDATURA[c.situacao.chave]!.agora}</p>
                  {/* E1196: só o "Em análise" cita "1 dia útil"; o `de` deixa o "Enviada" sem a nota. */}
                  <NotaDiasUteis de={[PROXIMO_PASSO_CANDIDATURA[c.situacao.chave]!.agora]} />
                  <p className="mt-1 text-muted">{PROXIMO_PASSO_CANDIDATURA[c.situacao.chave]!.proximo}</p>
                  <Link
                    href={PROXIMO_PASSO_CANDIDATURA[c.situacao.chave]!.acao.href}
                    className="mt-2 inline-flex items-center gap-2 font-medium text-forest hover:underline"
                    data-testid="candidatura-proximo-passo-acao"
                  >
                    <MessageSquare className="h-4 w-4" /> {PROXIMO_PASSO_CANDIDATURA[c.situacao.chave]!.acao.rotulo}
                  </Link>
                </div>
              )}
              {/* E440: pedido aceito e ainda sem contrato — o número do pedido e "Pedir orçamento" (o servidor confere o resto). */}
              {podePedir(c) && <PedirOrcamento leadId={c.id} numeroPedido={numeroPublicoPedido(c.id)!} />}
              {/* E440: nos outros casos, o número do pedido em si, citável desde o envio (o mesmo do e-mail e do contrato). */}
              {!podePedir(c) && numeroPublicoPedido(c.id) && (
                <p className="mt-3 text-xs text-muted" data-testid="candidatura-numero-pedido-cartao">
                  Pedido nº <strong className="text-ink">{numeroPublicoPedido(c.id)}</strong>
                </p>
              )}
              {c.contrato && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-sage-100 px-3 py-2 text-sm text-forest" data-testid="candidatura-contrato">
                  <span className="min-w-0">
                    Contrato: <strong data-testid="candidatura-contrato-status">{c.contrato.status}</strong>
                  </span>
                  <Link href={HREF_CONTRATO_DA_ESTADIA(c.contrato.id)} className="font-medium underline" data-testid="candidatura-contrato-abrir">
                    Ver contrato
                  </Link>
                </div>
              )}
              {c.situacao.chave === "aceita" && (
                <div className="mt-4 border-t border-sage-200 pt-4">
                  <DocumentosInquilino leadId={c.id} modo="inquilino" />
                </div>
              )}
            </Panel>
          ))}
        </div>
      )}
    </>
  );
}
