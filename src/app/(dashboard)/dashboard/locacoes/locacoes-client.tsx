"use client";

import { useAuthStore } from "@/lib/store";
import { contaConfirmada, soDaConta } from "@/lib/sessao/lista-da-conta";
import { useMemo } from "react";
import Link from "@/components/ui/link";
import { HREF_ESTADIA, HREF_CONTRATO_DA_ESTADIA } from "@/lib/estadia/estadia";
import { CircleDollarSign } from "lucide-react";
import { PageTitle, Panel, EmptyState } from "@/components/dashboard/primitives";
import { ButtonLink } from "@/components/ui/button";
import { Avatar } from "@/components/ui/avatar";
import type { SeloEstadia } from "@/lib/data/locacoes-selo";
import { AvaliacaoForm } from "@/components/avaliacao-form";
import { ancoraAvaliacao } from "@/lib/avaliacoes";
import { useDemoMode, DemoBadge } from "@/lib/demo/demo-mode";
import { useExemplos } from "@/lib/demo/usar-exemplos";
import type { DemoContract } from "@/lib/demo/seed";
import type { LocacaoView } from "@/lib/data/contratos-actions";
import type { documentosDosContratos } from "@/lib/data/documentos-actions";
import { AvisoDocumentosFalhou, ConfirmarPagamentos, DevolucaoCaucaoInquilino, ListaDocumentos } from "@/components/documentos/documentos-contrato";
import { formatBRL } from "@/lib/utils";
import { RespostaDosDescontos } from "@/components/caucao/descontos-morador";
import { DisputaDaCaucao } from "@/components/caucao/disputa-caucao";
import type { DevolucaoNosItensView } from "@/lib/caucao/devolucao-itens";
import type { DisputaView } from "@/lib/caucao/disputa";
import type { DescontosView } from "@/lib/caucao/resposta";
import { estadoDoContratoUnico, tomDoSelo } from "@/lib/contrato-estado";
import { estadoCaucao } from "@/lib/caucao-estado";

/** Locações de DEMONSTRAÇÃO (a partir do seed) para o piloto/testes. */
function buildDemoLocacoes(exemplos: readonly DemoContract[]): LocacaoView[] {
  // Demonstração: assinada e com o 1º pagamento confirmado, pelo mesmo estado das locações reais.
  const estado = estadoDoContratoUnico(
    { status: "ativo", assinado_proprietario_em: "2026-01-01", assinado_inquilino_em: "2026-01-01", pagamentos_bloco: [{ tipo: "aluguel", confirmado_pelo_inquilino: true }] },
    "inquilino",
  );
  return exemplos.map((c, i) => ({
    id: `demo-loc-${i}`,
    propertyId: `demo-prop-${i}`,
    propertyTitle: c.imovel,
    ownerId: `demo-owner-${i}`,
    aluguelMensal: c.valorMes,
    status: "ativo",
    etapa: estado.etapa ?? "em_vigencia",
    estado,
    criadoEm: c.inicio,
    podeAvaliar: false,
    encerradoEm: null,
    minhaAvaliacao: null,
    pagamentos: [],
    anuladosPendentes: [],
    caucao: estadoCaucao({ blocos: [{ caucao: c.valorMes, caucaoStatus: "comprovada" }], pagamentos: [] }),
  }));
}

export function LocacoesClient({
  locacoes: real,
  extras = {},
  selos = {},
  descontos = {},
  disputas = {},
  devolucoes = {},
}: {
  locacoes: LocacaoView[];
  extras?: Awaited<ReturnType<typeof documentosDosContratos>>;
  /** Selo do anfitrião por contrato (foto/iniciais + primeiro nome); sem entrada → "Sua estadia". */
  selos?: Record<string, SeloEstadia>;
  /** E1261 PR 2: os descontos do parecer de cada contrato, para a resposta item a item. */
  descontos?: Record<string, DescontosView>;
  /** E1261 PR 3: a disputa de cada contrato. */
  disputas?: Record<string, DisputaView>;
  devolucoes?: Record<string, DevolucaoNosItensView>;
}) {
  const { on: demoOn } = useDemoMode();
  // E980: os exemplos chegam sob demanda (só com a demonstração ligada).
  const exemplos = useExemplos(demoOn);
  const demoLocacoes = useMemo(() => buildDemoLocacoes(exemplos?.DEMO_CONTRACTS ?? []), [exemplos]);
  // E680: a lista é da conta para quem o servidor a montou; com outra conta no navegador ela não aparece.
  const contaDoNavegador = useAuthStore((s) => contaConfirmada(s));
  const locacoes = demoOn ? demoLocacoes : soDaConta(real, contaDoNavegador);

  return (
    <>
      <PageTitle
        title="Minha estadia"
        subtitle="Suas estadias, em andamento e encerradas, e a avaliação do proprietário."
        action={demoOn ? <DemoBadge /> : undefined}
      />

      {locacoes.length === 0 ? (
        <EmptyState
          ilustracao="chaves"
          title="Você ainda não tem estadias"
          text="Quando você fechar uma estadia, ela aparece aqui, e você poderá avaliar o proprietário ao final. Comece buscando um imóvel mobiliado."
          action={
            <ButtonLink href="/buscar" variant="gold">
              Buscar imóveis
            </ButtonLink>
          }
        />
      ) : (
        <div className="space-y-4">
          {locacoes.map((l) => (
            <Panel key={l.id} className="p-4" id={`contrato-${l.id}`} data-testid="locacao-cartao" data-contrato={l.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-title text-lg font-semibold text-ink">
                    {demoOn ? (
                      l.propertyTitle
                    ) : (
                      <Link href={HREF_CONTRATO_DA_ESTADIA(l.id)} className="hover:underline" data-testid="locacao-titulo">
                        {l.propertyTitle}
                      </Link>
                    )}
                  </h2>
                  {!demoOn && (
                    <p
                      className="mt-1 inline-flex max-w-full items-center gap-2 text-xs font-medium text-forest"
                      data-testid="locacao-selo"
                      aria-label={selos[l.id] ? `Proprietário: ${selos[l.id].rotulo}` : "Sua estadia"}
                    >
                      <Avatar name={selos[l.id]?.rotulo ?? "Sua estadia"} size={20} photoUrl={selos[l.id]?.fotoUrl ?? undefined} />
                      <span className="min-w-0 truncate">{selos[l.id]?.rotulo ?? "Sua estadia"}</span>
                    </p>
                  )}
                  <p className="mt-1 inline-flex items-center gap-1 text-xs text-muted">
                    <CircleDollarSign className="h-3.5 w-3.5" /> {formatBRL(l.aluguelMensal)}/mês
                  </p>
                  {/* L2-B item 12: valor e estado da caução, pela mesma função dos Contratos e da Garantias. */}
                  {l.caucao.chave !== "sem_caucao" && (
                    <p className="mt-1 text-xs text-muted" data-testid="locacao-caucao" data-chave={l.caucao.chave}>
                      Caução{l.caucao.valor > 0 ? ` ${formatBRL(l.caucao.valor)}` : ""} · {l.caucao.rotulo}
                    </p>
                  )}
                </div>
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${tomDoSelo(l.estado)}`}
                  data-testid="locacao-etapa"
                  data-chave={l.estado.chave}
                >
                  {l.estado.selo}
                </span>
              </div>

              {/* Confirmar pagamentos → recibo; documentos; devolução da caução. */}
              {!demoOn && (
                <>
                  <ConfirmarPagamentos pagamentos={l.pagamentos} anulados={l.anuladosPendentes} />
                  {extras[l.id]?.falhou ? (
                    <AvisoDocumentosFalhou />
                  ) : (
                    <>
                      {/* E1261 PR 2: a resposta aos descontos vem antes da devolução. */}
                      {!demoOn && descontos[l.id] && <RespostaDosDescontos view={descontos[l.id]} />}
                      {/* E1261 PR 3: a disputa — as propostas, o resultado, o fim e o dossiê. */}
                      {!demoOn && disputas[l.id] && <DisputaDaCaucao view={disputas[l.id]} />}
                      <DevolucaoCaucaoInquilino acerto={extras[l.id]?.acerto ?? null} itens={demoOn ? null : (devolucoes[l.id] ?? null)} />
                      <ListaDocumentos documentos={extras[l.id]?.documentos ?? []} recibos={extras[l.id]?.recibos ?? []} />
                    </>
                  )}
                </>
              )}

              {!demoOn && (
                <ButtonLink href={HREF_CONTRATO_DA_ESTADIA(l.id)} variant="secondary" className="mt-4" data-testid="locacao-ver-contrato">
                  {l.etapa === "aguardando_assinatura" && l.status === "ativo" ? "Ver e assinar contrato" : "Ver contrato"}
                </ButtonLink>
              )}
              {/* Prompt 32: a página da estadia (datas, checklist, ocupantes, instruções de chegada e alterações). */}
              {!demoOn && (
                <ButtonLink href={HREF_ESTADIA(l.id)} variant="outline" className="ml-3 mt-4" data-testid="locacao-abrir-estadia">
                  Abrir a página da estadia
                </ButtonLink>
              )}

              {/* Inquilino avalia o proprietário — só na janela de avaliação (fim da estadia). */}
              {(l.podeAvaliar || demoOn) && (
              // E346: âncora do e-mail "Avaliar a estadia".
              <div id={ancoraAvaliacao(l.id)} className="scroll-mt-24">
              <AvaliacaoForm
                contratoId={l.id}
                alvoId={l.ownerId}
                papelAutor="inquilino"
                abrirLabel="Avaliar o proprietário"
                titulo="Como foi sua experiência com este proprietário?"
                placeholder="Comentário (opcional) — comunicação, o imóvel como anunciado, suporte…"
                demo={demoOn}
                encerradoEm={l.encerradoEm}
                // E719: o estado real da minha avaliação (publicada tira o "aguardando").
                minhaAvaliacao={demoOn ? null : l.minhaAvaliacao}
              />
              </div>
              )}
            </Panel>
          ))}
        </div>
      )}
    </>
  );
}
