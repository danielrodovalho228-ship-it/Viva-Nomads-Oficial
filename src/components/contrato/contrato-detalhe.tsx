import { notFound } from "next/navigation";
import Link from "@/components/ui/link";
import { HREF_ESTADIA } from "@/lib/estadia/estadia";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { getContratoParaAssinar } from "@/lib/data/contrato-assinar-actions";
import { conferenciasDoContrato } from "@/lib/data/conferencia-actions";
import { tipoAcessoDoContrato } from "@/lib/data/contrato-acesso";
import { DICAS_CONFERENCIA_CAMERAS, ITEM_CONFERENCIA_CAMERAS, LEMBRETE_SENHA_ENTRADA, mostrarChecklistCameras, mostrarLembreteSenha } from "@/lib/anuncio/privacidade";
import { instrucoesDoContrato } from "@/lib/data/checkin-actions";
import { motivoFaltamInstrucoes, podeEditarInstrucoes, podeNaoConsegui } from "@/lib/checkin";
import { dataBR } from "@/lib/utils";
import { tomDoSelo } from "@/lib/contrato-estado";
import { MSG_ENTRADA_PASSOU_SEM_ASSINAR } from "@/lib/contrato-assinar";
import { AssinarContrato } from "./assinar-contrato";
import { AvisoAssinatura } from "./aviso-assinatura";
import { CheckinContrato } from "./checkin-contrato";
import { LinhaDoTempoEstadia } from "./linha-do-tempo-estadia";
import { ConferenciaContrato } from "./conferencia-contrato";
import { PendenciasConforto } from "@/components/conforto/pendencias-conforto";
import { pendenciasDoContrato } from "@/lib/data/conforto-actions";
import { meuCartaoPostal } from "@/lib/data/cartoes-actions";
import { CartaoCompartilhar } from "@/components/cartoes/cartao-compartilhar";
import { VoltarLista } from "@/components/ui/voltar-lista";
import { ButtonLink } from "@/components/ui/button";
import { situacaoDaRenovacao } from "@/lib/data/renovacao-contrato";
import { numerosDoContrato } from "@/lib/data/pedido-orcamento-actions";
import { linhaNumerosDoContrato } from "@/lib/pedido-ref";
import { HREF_RENOVAR, ROTULO_RENOVAR, TEXTO_NO_MAXIMO } from "@/lib/estadia/renovacao";
import { MSG_TELAS_CONTRATO_SEM_LEITURA, lerTelasDoContrato } from "@/lib/data/contrato-telas-servidor";
import { documentosDosContratos } from "@/lib/data/documentos-actions";
import { AssinaturasDoContrato, DocumentosDoContrato, EntradaDoContrato, type DadosTelasDoContrato } from "./telas-do-contrato";

const PREFIXO_INICIO = "Início da estadia:";

/**
 * Detalhe do contrato para as DUAS partes (ordens 0fd301f0 e f375fdc1): o inquilino chega por
 * /dashboard/locacoes/[id] e o proprietário por /dashboard/contratos/[id]. A leitura passa pelo RLS;
 * quem não é parte (ou id inexistente) recebe 404.
 */
export async function ContratoDetalhe({
  id,
  voltarHref,
  voltarRotulo,
}: {
  id: string;
  voltarHref: string;
  voltarRotulo: string;
}) {
  const c = await getContratoParaAssinar(id);
  if (!c) notFound();
  // Conferência de entrada e de saída: só com contrato em andamento ou encerrado e assinado pelas duas partes.
  const mostraConferencia = ["ativo", "concluido", "encerrado_sem_renovacao"].includes(c.status) && !!c.assinadoProprietarioEm && !!c.assinadoInquilinoEm;
  const conferencia = mostraConferencia ? await conferenciasDoContrato(c.id) : null;
  // Prompt 59: pendências do padrão mínimo (o morador marcou "não confere" na entrada).
  const pendencias = mostraConferencia ? await pendenciasDoContrato(c.id) : null;
  const lembreteSenha =
    c.papel === "inquilino" && c.status === "ativo" && mostraConferencia
      ? mostrarLembreteSenha({
          papel: c.papel,
          tipoAcesso: await tipoAcessoDoContrato(c.id),
          status: c.status,
          assinadoPelasDuasPartes: !!c.assinadoProprietarioEm && !!c.assinadoInquilinoEm,
        })
      : false;
  // Check-in garantido: instruções de entrada (dono preenche; inquilino vê após as duas assinaturas) e "Não consegui entrar".
  const dadosCheckin = { status: c.status, papel: c.papel, assinadoProprietarioEm: c.assinadoProprietarioEm, assinadoInquilinoEm: c.assinadoInquilinoEm };
  const checkin = c.status === "ativo" ? await instrucoesDoContrato(c.id) : null;
  // Cartão-postal pós-estadia (cartões compartilháveis, T1): só para o morador, depois da saída.
  const postal = c.papel === "inquilino" ? await meuCartaoPostal(c.id) : null;
  // E222-B: renovar = aditivo de prorrogação já preenchido (um caminho só). Contrato ativo e assinado pelas duas partes.
  const renovacao = await situacaoDaRenovacao(c.id);
  // E440: pedido do morador (VN-PD) e orçamento (ORC). Leitura que falha não some calada: a linha diz que não carregou.
  const numeros = await numerosDoContrato(c.id).catch(() => "falhou" as const);
  // Proposta e contrato, fatia 2: assinaturas, prazo e lembrete, a entrada e os documentos. Leitura que falha: aviso.
  const telas = await lerTelasDoContrato(c.id).catch(() => "falhou" as const);
  const dadosTelas: DadosTelasDoContrato | null =
    telas && telas !== "falhou"
      ? { ...telas, contratoId: c.id, status: c.status, assinadoProprietarioEm: c.assinadoProprietarioEm, assinadoInquilinoEm: c.assinadoInquilinoEm, fechada: c.assinaturaFechada }
      : null;
  const docsDoContrato = dadosTelas
    ? await documentosDosContratos([c.id])
        .then((r) => (r[c.id] && !r[c.id].falhou ? r[c.id] : ("falhou" as const)))
        .catch(() => "falhou" as const)
    : null;
  return (
    <>
      <VoltarLista href={voltarHref} rotulo={voltarRotulo} />
      <PageTitle title={c.imovel} />
      <p className="-mt-2 mb-2">
        {/* Prompt 32: a página da estadia junta o que estava espalhado em Contratos, Locações e Fechamento. */}
        <Link href={HREF_ESTADIA(c.id)} className="text-sm font-semibold text-forest underline" data-testid="contrato-abrir-estadia">
          Abrir a página da estadia
        </Link>
      </p>
      <p className="mb-4">
        <span className={`inline-block rounded-full px-3 py-1 text-xs font-medium ${tomDoSelo(c.estado)}`} data-testid="contrato-selo" data-chave={c.estado.chave}>
          {c.estado.selo}
        </span>
      </p>
      {postal?.ok && (
        <Panel className="mb-4 p-4" data-testid="cartao-postal-painel">
          <h2 className="font-title text-base font-semibold text-ink">Seu cartão-postal da estadia</h2>
          <p className="mt-1 text-sm text-muted">Uma lembrança para compartilhar no WhatsApp, com um QR para o imóvel. Mostra a cidade e o mês/ano; seu nome só se você quiser.</p>
          <div className="mt-4">
            <CartaoCompartilhar inicial={postal.valor} />
          </div>
        </Panel>
      )}
      <Panel id="contrato" className="scroll-mt-24 p-4">
        <h2 className="font-title text-base font-semibold text-ink">Contrato</h2>
        {numeros === "falhou" ? (
          <p className="mt-2 text-sm text-red-700" data-testid="contrato-numeros-falhou">Não foi possível carregar o número do pedido e do orçamento agora.</p>
        ) : (
          numeros &&
          linhaNumerosDoContrato(numeros.pedido, numeros.orcamento) && (
            <p className="mt-2 text-sm text-muted [overflow-wrap:anywhere]" data-testid="contrato-numeros">
              {linhaNumerosDoContrato(numeros.pedido, numeros.orcamento)}
            </p>
          )
        )}
        <ul className="mt-3 space-y-2 text-sm text-ink" data-testid="contrato-resumo">
          {c.resumo.map((linha) => (
            // O número do contrato (UUID) e a data não têm espaço: sem isto estouram a tela a 360 px.
            <li key={linha} className="[overflow-wrap:anywhere]" data-testid={linha.startsWith(PREFIXO_INICIO) ? "contrato-inicio-estadia" : undefined}>
              {linha}
            </li>
          ))}
        </ul>
        {/* E249: o resumo assinado já traz "Início da estadia" (F37); a linha avulsa fica só para o contrato assinado
            antes dela entrar no resumo — antes a data aparecia duas vezes no mesmo cartão. */}
        {c.inicioEstadia && !c.resumo.some((l) => l.startsWith(PREFIXO_INICIO)) && (
          <p className="mt-3 text-sm font-medium text-ink" data-testid="contrato-inicio-estadia">
            Início da estadia: {dataBR(c.inicioEstadia)}
          </p>
        )}
        {telas === "falhou" && (
          <p className="mt-4 text-sm text-red-700" role="status" data-testid="contrato-telas-falhou">
            {MSG_TELAS_CONTRATO_SEM_LEITURA}
          </p>
        )}
        {dadosTelas && <AssinaturasDoContrato d={dadosTelas} />}
        <AvisoAssinatura contratoId={c.id} aviso={c.aviso} />
        {/* E1065: o que a página já sabe (o proprietário ainda sem as instruções de entrada) vai junto do botão do código. */}
        {!c.euAssinei && c.status === "ativo" && (
          // E1283 (lote 58): passada a âncora da entrada sem as duas assinaturas, a frase no lugar do botão de assinar.
          c.assinaturaFechada ? (
            <p role="status" className="mt-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800" data-testid="contrato-assinatura-fechada">
              {MSG_ENTRADA_PASSOU_SEM_ASSINAR}
            </p>
          ) : (
            <AssinarContrato contratoId={c.id} faltamInstrucoes={!!checkin && motivoFaltamInstrucoes({ papel: c.papel, preenchidas: checkin.preenchidas }) !== null} />
          )
        )}
        {renovacao && (
          <div id="renovar" className="mt-4 scroll-mt-24 border-t border-line pt-4" data-testid="contrato-renovacao" data-cabe={renovacao.cabe ? "1" : "0"}>
            {renovacao.cabe ? (
              <>
                <p className="text-sm text-muted">
                  Quer ficar mais tempo? A renovação é um aditivo de prorrogação, assinado pelas duas partes. Cabem mais {renovacao.renovacao.mesesQueCabem}{" "}
                  {renovacao.renovacao.mesesQueCabem === 1 ? "mês" : "meses"} até o máximo da estadia.
                </p>
                <ButtonLink href={HREF_RENOVAR(c.id)} variant="secondary" size="sm" className="mt-2" data-testid="contrato-renovar">
                  {ROTULO_RENOVAR}
                </ButtonLink>
              </>
            ) : (
              <p className="text-sm font-medium text-ink" data-testid="contrato-renovacao-maximo">
                {TEXTO_NO_MAXIMO}
              </p>
            )}
          </div>
        )}
      </Panel>
      {dadosTelas && <EntradaDoContrato d={dadosTelas} />}
      {lembreteSenha && (
        <Panel className="mt-4 p-4" data-testid="lembrete-senha-entrada">
          <h2 className="font-title text-base font-semibold text-ink">Antes de entrar</h2>
          <p className="mt-1 text-sm text-ink">{LEMBRETE_SENHA_ENTRADA}</p>
        </Panel>
      )}
      {checkin && (
        <Panel id="checkin-painel" className="mt-4 scroll-mt-24 p-4" data-testid="checkin-painel">
          <h2 className="font-title text-base font-semibold text-ink">Check-in: instruções de entrada</h2>
          <div className="mt-3">
            <CheckinContrato contratoId={c.id} info={checkin} podeEditar={podeEditarInstrucoes(dadosCheckin)} podeNaoConsegui={podeNaoConsegui(dadosCheckin)} />
          </div>
        </Panel>
      )}
      <LinhaDoTempoEstadia etapas={c.linhaDoTempo} hrefConferencia={conferencia ? "#conferencia" : undefined} />
      {dadosTelas && docsDoContrato && <DocumentosDoContrato d={dadosTelas} docs={docsDoContrato} />}
      {(c.assinadoProprietarioEm || c.assinadoInquilinoEm) && (
        <Panel className="mt-4 p-4">
          <h2 className="font-title text-base font-semibold text-ink">Pacote de provas</h2>
          <p className="mt-1 text-sm text-muted">
            Um PDF com o resumo do contrato, o código de cada assinatura, os pagamentos marcados e as respostas da vistoria, em ordem de data.
          </p>
          <a
            href={`/api/contrato/${c.id}/provas`}
            data-testid="baixar-provas"
            className="mt-3 inline-flex min-h-11 w-full items-center justify-center rounded-xl border border-sage-200 bg-white px-4 text-sm font-medium text-forest hover:bg-sage-100 sm:w-auto"
          >
            Baixar pacote de provas (PDF)
          </a>
        </Panel>
      )}
      {conferencia && (
        // PROP-5: a conferência mora aqui, dentro do contrato (o atalho /dashboard/contratos#conferencia chega nesta seção).
        <Panel id="conferencia" className="mt-4 scroll-mt-24 p-4" data-testid="contrato-conferencia">
          <h2 className="font-title text-base font-semibold text-ink">Vistoria de entrada e saída</h2>
          <p className="mt-1 text-sm text-muted">Fotos e itens por cômodo, confirmados ou contestados pelas duas partes. É a base para conversar sobre a Caução.</p>
          {mostrarChecklistCameras({ papel: c.papel, status: c.status }) && (
            <div className="mt-4 rounded-lg bg-sage-100 p-3 text-sm text-ink" data-testid="checklist-cameras">
              <p className="font-medium">{ITEM_CONFERENCIA_CAMERAS}</p>
              <ul className="mt-1 list-disc space-y-1 pl-4 text-muted">
                {DICAS_CONFERENCIA_CAMERAS.map((d) => (
                  <li key={d}>{d}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="mt-4">
            <ConferenciaContrato contratoId={c.id} statusContrato={c.status} dados={conferencia} />
          </div>
        </Panel>
      )}
      {/* Leitura falha: aviso no lugar do painel (nunca "sem pendências" por engano). */}
      {pendencias && pendencias.pendencias === null && (
        <p className="mt-4 rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink" role="status" data-testid="pendencias-conforto-indisponivel">
          Não foi possível carregar as pendências do padrão mínimo agora. Recarregue a página em instantes.
        </p>
      )}
      {pendencias?.pendencias && pendencias.pendencias.length > 0 && (
        <Panel className="mt-4 scroll-mt-24 p-4" id="pendencias-conforto">
          <h2 className="font-title text-base font-semibold text-ink">Pendências do padrão mínimo</h2>
          <p className="mt-1 text-sm text-muted">
            O que o morador marcou como não confere na entrada. O proprietário corrige em até 72 horas ou contesta; a contestação é decidida pelo
            atendimento da Viva.
          </p>
          <PendenciasConforto papel={pendencias.papel} pendencias={pendencias.pendencias} />
        </Panel>
      )}
    </>
  );
}
