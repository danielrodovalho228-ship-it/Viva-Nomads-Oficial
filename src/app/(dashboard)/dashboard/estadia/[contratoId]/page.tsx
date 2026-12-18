import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CheckCircle2, Circle } from "lucide-react";
import { PageTitle, Panel } from "@/components/dashboard/primitives";
import { Avatar } from "@/components/ui/avatar";
import { ButtonLink } from "@/components/ui/button";
import { carregarEstadia } from "@/lib/data/estadia";
import { HREF_ESTADIA, textoEntrada, textoSaida } from "@/lib/estadia/estadia";
import { HREF_CHAMADOS, TEXTO_PORTA, portaDosChamados } from "@/lib/chamados-estadia/regras";
import { acoesDaEstadia, encerrarDaEstadia, mensagemDaEstadia, type ContratoDaEstadia } from "@/lib/estadia/acoes";
import { lembretesDeEntrega } from "@/lib/estadia/lembretes-entrega";
import { InstrucoesEmBlocos } from "@/components/estadia/instrucoes-em-blocos";
import { ROTULO_STATUS_ENCERRAMENTO, rotuloMotivo } from "@/lib/estadia/encerramento";
import { AcoesEstadia } from "@/components/estadia/acoes-estadia";
import { CartaoAjudaMudanca, CartaoDepoisDaSaida } from "@/components/automacao/cartoes-estadia";
import { depoisDaSaida, sugestaoMorador } from "@/lib/automacao/estadia";
import { AditivoPendente, ConvidarOcupante, EditorInstrucoes, ListaPortaria, NotasPrivadas } from "./estadia-tela";
import { carregarVisaoConvidado, convidadosParaOMorador } from "@/lib/data/estadia-convidados";
import { hrefVisaoConvidado, limiteConvidados } from "@/lib/anuncio/chegada-e-pedido";
import { CalendarioMes, LegendaCalendario } from "@/components/calendario/calendario-mes";
import { ValorDiretoAoProprietario } from "@/components/contexto/cabecalho-contexto";
import { marcasDaEstadia, mesesDaEstadia } from "@/lib/calendario/grade";
import Link from "next/link";
import { LinhaDoTempoEstadia } from "@/components/contrato/linha-do-tempo-estadia";
import { LocalEstadia } from "@/components/estadia/local-estadia";
import { AoChegar } from "@/components/estadia/ao-chegar";
import { aoChegar } from "@/lib/estadia/chegada";
import { hrefDaChegada, TEXTOS_CHEGADA } from "@/lib/estadia/chegada-tela";
import { estadiaSequenciaAtiva } from "@/lib/flags";
import { hrefsDaVistoriaNaEstadia } from "@/lib/estadia/abertura-conferencia";
import { montarLinhaDoTempo } from "@/lib/estadia-linha-tempo";
import { HREF_CONFIRMADA } from "@/lib/estadia/confirmacao";
import { aditivoEmTela } from "@/lib/estadia/aditivo-em-tela";
import { localDaEstadia } from "@/lib/data/estadia-local";
import { VoltarLista } from "@/components/ui/voltar-lista";
import { AbrirVistoriaNoApp } from "@/components/estadia/abrir-vistoria-no-app";
import { contaDoPilotoDaVistoriaNaSessao } from "@/lib/vistoria-guiada/ponte-app-servidor";
import { createAdminClient } from "@/lib/supabase/admin";
import { avisoDaHoraDeEntrada } from "@/lib/data/aviso-hora-entrada";
import { AvisoHoraEntrada } from "@/components/estadia/aviso-hora-entrada";

export const metadata: Metadata = {
  title: "Estadia",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Página da estadia (Prompt 32, referência: a tela de reserva do anfitrião). A mesma URL para o dono e o morador;
 * cada papel vê a própria visão. Junta o que estava em Contratos, Locações e Fechamento (as telas continuam e apontam
 * para cá). Quem não é parte do contrato vê 404.
 * Prompt 41 (adendo da estadia): um primário só, "Mensagem", no cartão de status; o resto das ações mora no cogumelo
 * "Ações desta estadia"; "Encerrar contrato" fica no fim da página, em texto vermelho (a confirmação é na /encerrar).
 * A lista sai de src/lib/estadia/acoes.ts.
 */
export default async function EstadiaPage({ params }: { params: Promise<{ contratoId: string }> }) {
  const { contratoId } = await params;
  if (!UUID_RE.test(contratoId)) notFound();
  const e = await carregarEstadia(contratoId);
  if (!e) {
    // 61-B: o convidado do morador não é parte do contrato; abre a visão de leitura dele.
    if (await carregarVisaoConvidado(contratoId)) redirect(hrefVisaoConvidado(contratoId));
    notFound();
  }
  const dono = e.papel === "proprietario";
  const contrato: ContratoDaEstadia = {
    id: e.id,
    fase: e.topo.fase,
    conversaId: e.conversaId,
    imovelId: e.imovel.id,
    cidade: e.imovel.cidade,
    instrucoesLiberadas: e.instrucoes.liberadas,
  };
  const mensagem = mensagemDaEstadia(contrato);
  const encerrar = encerrarDaEstadia(e.papel, contrato);
  const aberto = aditivoEmTela(e.aditivos);
  const assinados = e.aditivos.filter((a) => a.status === "assinado");
  const admin = createAdminClient();
  const [depois, sugestao, local, convidados, avisoHora] = await Promise.all([
    dono ? depoisDaSaida(e.id, e.imovel.id) : Promise.resolve(null),
    !dono && e.topo.fase !== "encerrada" ? sugestaoMorador(e.periodo, e.imovel.cidade) : Promise.resolve(null),
    // Prompt 61-A: o endereço exato só com o contrato assinado pelas duas partes; antes, a região aproximada.
    localDaEstadia(e.imovel.id, e.assinadoPorAmbos),
    // 61-B: só o morador vê e mexe nos convidados (sem a 0225, null e o bloco some).
    e.podeEditarOcupantes ? convidadosParaOMorador(e.id) : Promise.resolve(null),
    // E1230, a cura da entrada (decisão do Gerente, 23:52 CST): o contrato sem hora e o anúncio com hora → um aviso ao
    // dono, com a ligação para as instruções de entrada do contrato. Nada se copia; a hora da estadia continua a do contrato.
    dono && admin
      ? avisoDaHoraDeEntrada(admin, { contratoId: e.id, propertyId: e.imovel.id, papel: e.papel, status: e.status, horaDoContrato: e.periodo.checkinAfter ?? null, blocos: e.blocos, agora: new Date() })
      : Promise.resolve(null),
  ]);
  // E1230 (ORDENS-DUET 1207 e 1300): a linha do tempo com a hora de entrada das instruções do contrato (o leitor único,
  // a mesma da âncora do E1238; o morador só a vê depois das duas assinaturas); a saída sem hora. Nada recalculado aqui.
  // Vistoria guiada (teste do piloto): o pedido ao app só com a chave do piloto (VISTORIA_CONTAS_PILOTO, a mesma do app).
  // Sem a chave, null e nada novo se desenha.
  const contaVistoria = await contaDoPilotoDaVistoriaNaSessao();
  const etapas = montarLinhaDoTempo({
    inicio: e.periodo.inicio,
    fim: e.periodo.fim,
    checkinAfter: e.periodo.checkinAfter ?? null,
    // E1240, fatia 2: a hora de saída das instruções do contrato (já com a porta das duas assinaturas).
    horaSaida: e.periodo.horaSaida ?? null,
    // E1238: o prazo de cada conferência, pronto do servidor (o gravado, ou a regra com a hora das instruções).
    prazoEntradaEm: e.periodo.prazoEntradaEm ?? null,
    prazoSaidaEm: e.periodo.prazoSaidaEm ?? null,
  });

  // Check-in, tela 1: o bloco "Ao chegar" (o prazo da conferência de entrada, do servidor, e a entrada para ela).
  // §29, fatia 1: a ligação para "A sua chegada", só com a chave (até o Daniel ver na prévia), o morador e as duas assinaturas.
  const hrefChegada = hrefDaChegada({ contratoId: e.id, papel: e.papel, assinadoPorAmbos: e.assinadoPorAmbos }, estadiaSequenciaAtiva());
  const chegada = aoChegar({ papel: e.papel, assinadoPorAmbos: e.assinadoPorAmbos, status: e.status, contratoId: e.id, prazoEntradaEm: e.periodo.prazoEntradaEm ?? null }, new Date());

  return (
    <div data-testid="pagina-estadia" data-papel={e.papel} className="space-y-4">
      {/* E176: "← <lista>" no topo — o morador volta às estadias; o dono, aos contratos. */}
      {e.papel === "proprietario" ? <VoltarLista href="/dashboard/contratos" rotulo="Contratos" /> : <VoltarLista href="/dashboard/locacoes" rotulo="Minha estadia" />}
      <PageTitle title={e.imovel.titulo} subtitle={`Contrato ${e.numero}`} />

      <Panel className="flex flex-col gap-4 sm:flex-row sm:items-center" data-testid="estadia-topo">
        {e.imovel.foto && (
          // eslint-disable-next-line @next/next/no-img-element -- foto do anúncio, já reduzida no envio
          <img src={e.imovel.foto} alt={`Foto de ${e.imovel.titulo}`} className="aspect-[4/3] w-full rounded-xl object-cover sm:w-48" />
        )}
        <div className="min-w-0 space-y-1">
          <p className="font-title text-xl font-semibold text-ink" data-testid="estadia-topo-texto">
            {e.topo.texto}
          </p>
          <p className="text-sm text-ink" data-testid="estadia-entrada">{textoEntrada(e.periodo)}</p>
          <p className="text-sm text-ink" data-testid="estadia-saida">{textoSaida(e.periodo)}</p>
          <p className="text-xs text-muted">Horário de Brasília.</p>
          {avisoHora && <AvisoHoraEntrada aviso={avisoHora} />}
          {hrefChegada && (
            <Link href={hrefChegada} className="area-de-toque-44 block text-sm text-forest underline underline-offset-2" data-testid="estadia-ver-chegada">
              {TEXTOS_CHEGADA.verChegada}
            </Link>
          )}
          {e.assinadoPorAmbos && (
            <Link href={HREF_CONFIRMADA(e.id)} className="area-de-toque-44 text-sm text-forest underline underline-offset-2" data-testid="estadia-ver-confirmacao">
              Ver a confirmação da estadia
            </Link>
          )}
          {/* Check-in, tela 6: depois do fim da estadia, o acerto de saída (a conta da caução, a devolução e o termo). */}
          {e.topo.fase === "encerrada" && (
            <Link href={`${HREF_ESTADIA(e.id)}/acerto`} className="area-de-toque-44 block text-sm text-forest underline underline-offset-2" data-testid="estadia-ver-acerto">
              Ver o acerto de saída
            </Link>
          )}
          <div className="pt-2">
            {/* O único primário da tela (Prompt 41). */}
            <ButtonLink href={mensagem.href} variant="primary" size="sm" data-testid="estadia-acao-mensagem">
              {mensagem.rotulo}
            </ButtonLink>
          </div>
        </div>
      </Panel>

      {/* Zeus, item 4: as etapas da vistoria levam à sua abertura, para as duas partes, nos estados em que ela abre. */}
      <LinhaDoTempoEstadia etapas={etapas} semMensagens hrefPorEtapa={hrefsDaVistoriaNaEstadia({ contratoId: e.id, assinadoPorAmbos: e.assinadoPorAmbos, status: e.status })} />

      {chegada && <AoChegar bloco={chegada} />}

      {contaVistoria && <AbrirVistoriaNoApp conta={contaVistoria} />}

      {(e.periodo.inicio || e.periodo.fim) && (
        // Prompt 43, item 4: o calendário da estadia usa a mesma grade do calendário do imóvel e da agenda do parceiro.
        <Panel title="Calendário da estadia" data-testid="estadia-calendario">
          <LegendaCalendario marcas={["entrada", "periodo", "saida"]} />
          <div className="grid gap-4 sm:grid-cols-2">
            {mesesDaEstadia(e.periodo.inicio, e.periodo.fim).map(({ ano, mes }) => (
              <CalendarioMes
                key={`${ano}-${mes}`}
                tipo="estadia"
                ano={ano}
                mes={mes}
                marcas={marcasDaEstadia(e.periodo.inicio, e.periodo.fim)}
              />
            ))}
          </div>
        </Panel>
      )}

      {local && <LocalEstadia local={local} imovelId={e.imovel.id} />}

      {e.encerramento && (
        <Panel title="Pedido de encerramento" data-testid="estadia-encerramento">
          <p className="text-sm text-ink">
            {ROTULO_STATUS_ENCERRAMENTO[e.encerramento.status] ?? "Pedido recebido"} · {rotuloMotivo(e.encerramento.motivo)}
          </p>
          <p className="mt-1 text-sm text-muted">A Viva conduz o encerramento com vocês. Nenhum valor foi calculado pela plataforma.</p>
        </Panel>
      )}

      {aberto && <AditivoPendente aditivo={aberto} papel={e.papel} />}

      {e.topo.fase !== "encerrada" && (
        <Panel title="Antes da entrada" data-testid="estadia-checklist">
          <ul className="space-y-3">
            {e.checklist.map((i) => (
              <li key={i.chave} className="flex items-start gap-3" data-testid={`checklist-${i.chave}`} data-feito={i.feito ? "sim" : "nao"}>
                {i.feito ? <CheckCircle2 className="mt-1 h-5 w-5 shrink-0 text-forest" aria-hidden /> : <Circle className="mt-1 h-5 w-5 shrink-0 text-muted" aria-hidden />}
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink">{i.rotulo}</span>
                  <span className="block text-sm text-muted">{i.detalhe}</span>
                  {/* ORDEM-DUET-1048: a ação de confirmar no mesmo item (o morador, no estado do meio). */}
                  {i.acao && (
                    <Link href={i.acao.href} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-forest underline" data-testid={`checklist-${i.chave}-acao`}>
                      {i.acao.rotulo}
                    </Link>
                  )}
                </span>
              </li>
            ))}
          </ul>
          {/* E662: lembretes do dono — não são itens do checklist, não bloqueiam nada. */}
          {dono && (
            <div className="mt-4 border-t border-line pt-4" data-testid="estadia-lembretes">
              <h3 className="font-title text-base font-semibold text-ink">Lembretes (opcional)</h3>
              <ul className="mt-2 space-y-3">
                {lembretesDeEntrega({ instrucaoSaidaPreenchida: !!(e.instrucoes.campos?.instrucao_saida ?? "").trim() }).map((l) => (
                  <li key={l.chave} data-testid={`lembrete-${l.chave}`}>
                    <span className="block text-sm font-semibold text-ink">{l.rotulo}</span>
                    <span className="block text-sm text-muted">{l.texto}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
      )}

      {/* Prompt 38: o dono vê o que a Viva pediu para depois da saída; o morador, a sugestão de parceiros (D-7). */}
      {depois && <CartaoDepoisDaSaida dados={depois} propertyId={e.imovel.id} />}
      {sugestao && <CartaoAjudaMudanca dados={sugestao} />}

      {/* Prompt 55-E2: o dono programa mensagens a partir de modelos (7 dias antes, entrada, saída). */}
      {dono && e.topo.fase !== "encerrada" && (
        <Panel title="Mensagens programadas" data-testid="estadia-programadas">
          <p className="text-sm text-muted">
            Escreva agora e a mensagem sai sozinha na conversa da estadia: 7 dias antes da entrada, no dia da entrada e no dia da saída. Nada sai entre 22h e 7h.
          </p>
          <div className="mt-3">
            <ButtonLink href={`${HREF_ESTADIA(e.id)}/mensagens`} variant="secondary" size="sm" data-testid="estadia-abrir-programadas">
              Programar mensagens
            </ButtonLink>
          </div>
        </Panel>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Quem vai morar" data-testid="estadia-moradores">
          <div className="flex items-center gap-3">
            <Avatar photoUrl={e.morador.foto ?? undefined} name={e.morador.nome} size={48} />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-ink">{e.morador.nome}</p>
              <p className="text-xs text-muted">Morador principal</p>
            </div>
          </div>
          <ul className="mt-3 space-y-1 text-sm text-ink" data-testid="estadia-ocupantes">
            {e.ocupantes.map((o) => (
              <li key={o.id}>
                {o.nome}
                {o.relacao ? <span className="text-muted"> · {o.relacao}</span> : null}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            {e.ocupantes.length} de {e.ocupantesPrevistos} ocupantes preenchidos.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {e.podeEditarOcupantes && (
              <ButtonLink href={`${HREF_ESTADIA(e.id)}/ocupantes`} variant="secondary" size="sm" data-testid="estadia-preencher-ocupantes">
                Preencher ocupantes
              </ButtonLink>
            )}
            {e.ocupantes.length > 0 && <ListaPortaria contratoId={e.id} />}
          </div>
          {convidados && <ConvidarOcupante contratoId={e.id} inicial={convidados} limite={limiteConvidados(e.ocupantesPrevistos)} />}
        </Panel>

        <Panel title="Valores" data-testid="estadia-valores">
          <dl className="space-y-3">
            {e.valores.map((v) => (
              <div key={v.chave} data-testid={`valor-${v.chave}`}>
                <dt className="text-sm font-semibold text-ink">
                  {v.rotulo}: {v.valor.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </dt>
                <dd className="text-sm text-muted">{v.detalhe}</dd>
              </div>
            ))}
          </dl>
          <ValorDiretoAoProprietario className="mt-3 text-sm text-muted" />
        </Panel>
      </div>

      {/* E1470 F1: a porta dos chamados — só com a estadia a decorrer (antes da entrada, Mensagens e a vistoria). */}
      {portaDosChamados({ fase: e.topo.fase, papel: e.papel }).aberta && (
        <Panel title="Chamados" data-testid="estadia-chamados">
          <p className="text-sm text-ink">{TEXTO_PORTA[e.papel]}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {e.papel === "inquilino" && (
              <ButtonLink href={`${HREF_CHAMADOS(e.id)}/novo`} variant="secondary" size="sm" data-testid="estadia-abrir-chamado">
                Abrir chamado
              </ButtonLink>
            )}
            <ButtonLink href={HREF_CHAMADOS(e.id)} variant="tertiary" size="sm" data-testid="estadia-ver-chamados">
              {e.papel === "inquilino" ? "Meus chamados" : "Ver chamados"}
            </ButtonLink>
          </div>
        </Panel>
      )}

      <Panel title="Instruções de chegada" id="instrucoes" data-testid="estadia-instrucoes">
        {dono ? (
          <EditorInstrucoes propertyId={e.imovel.id} contratoId={e.id} inicial={e.instrucoes.campos ?? {}} comoEntrarDoContrato={e.instrucoes.comoEntrarDoContrato} />
        ) : e.instrucoes.liberadas && e.instrucoes.campos ? (
          <InstrucoesEmBlocos campos={e.instrucoes.campos} testid="instrucoes-liberadas" />
        ) : (
          <p className="text-sm text-muted" data-testid="instrucoes-bloqueadas">
            {e.instrucoes.texto || "O proprietário ainda não publicou as instruções."}
          </p>
        )}
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Documentos" data-testid="estadia-documentos">
          <p className="text-sm text-ink">
            {e.documentos === 0 ? "Nenhum recibo ou comprovante emitido ainda." : `${e.documentos} ${e.documentos === 1 ? "documento" : "documentos"} deste contrato.`}
          </p>
          <ButtonLink href={dono ? `/dashboard/contratos#contrato-${e.id}` : `/dashboard/locacoes#contrato-${e.id}`} variant="tertiary" size="sm" className="mt-2">
            Ver recibos e comprovantes
          </ButtonLink>
        </Panel>

        <Panel title="Suas notas" data-testid="estadia-notas">
          <NotasPrivadas contratoId={e.id} inicial={e.nota} />
        </Panel>
      </div>

      {assinados.length > 0 && (
        <Panel title="Histórico do contrato" data-testid="estadia-historico">
          <ul className="space-y-1 text-sm text-ink">
            {assinados.map((a) => (
              <li key={a.id}>
                {a.historico}
                {a.taxa && <span className="block text-xs text-muted">{a.taxa.base}</span>}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {encerrar && (
        // Destrutivo = texto vermelho, nunca primário; a confirmação é na própria página /encerrar (motivo → consequências → confirmar).
        <div className="border-t border-divisor pt-4" data-testid="estadia-fim">
          <ButtonLink href={encerrar.href} variant="destructive" size="sm" data-testid="estadia-acao-encerrar">
            {encerrar.rotulo}
          </ButtonLink>
        </div>
      )}

      <AcoesEstadia acoes={acoesDaEstadia(e.papel, contrato)} />
    </div>
  );
}
