import { avisarDecisoesAtrasadas } from "@/lib/data/aviso-decisao-documento";
import { hrefAvaliarEstadia } from "@/lib/avaliacoes";
import { avisarDocumentosOrfaos } from "@/lib/data/documentos-orfaos-servidor";
import { NextResponse } from "next/server";
import { gerarCartoesAutomaticos } from "@/lib/data/cartoes-servidor";
import { createAdminClient } from "@/lib/supabase/admin";
import { notify, type NotificationEvent } from "@/lib/notifications";
import { hojeEmBrasilia } from "@/lib/checkin";
import { COLUNAS_VERSAO, expirarVencidas, termosDaLinha, type LinhaVersao } from "@/lib/data/propostas-servidor";
import { precoDaProposta } from "@/lib/precos";
import { brl } from "@/lib/notifications/dados-negociacao";
import { STATUS_ABERTOS, calcularTotais, daVez, venceEm24h, type Autor } from "@/lib/propostas/regras";
import { limparSombra } from "@/lib/data/ranking";
import { precisaAvisoConclusao, precisaLembrete24h } from "@/lib/parceiros/pedido";
import { aberturaDoPedido, linhasDoPedido, type EventoPedido, type PedidoParaEmail } from "@/lib/parceiros/email-pedido";
import { blocoDados } from "@/lib/notifications/modelo-email";
import { escaparHtml } from "@/lib/escapar-html";
import { dataHoraBRT } from "@/lib/datas-brasilia";
import {
  avisarRenovacao,
  chaveEnvio,
  detalheAutomacao,
  diasEntre,
  lembreteDeSaida,
  modoSimulado,
  pedirAvaliacao,
  podeReceber,
  type TipoAutomacao,
} from "@/lib/automacoes/regras";
import { COLUNAS_ESTADO_CONTRATO, primeiroPagamentoConfirmado, type LinhaEstadoContrato } from "@/lib/contrato-estado";
import { HREF_ESTADIA } from "@/lib/estadia/estadia";
import { datasDaEstadia } from "@/lib/contrato-blocos";
import { chaveDaJornada, confirmacaoDevida, corpoDaJornada, momentosDeHoje } from "@/lib/estadia/jornada-mensagens";
import { corpoDaChegada } from "@/lib/estadia/emails-chegada";
import { LEMBRETE_DONO_DIAS, instrucoesEfetivas, instrucoesPreenchidas, lembrarDono, liberaHoje, normalizarInstrucoes } from "@/lib/estadia/instrucoes";
import { RETENCAO_OCUPANTES_DIAS, diaDeCorteRetencao, ocupantesVencidos } from "@/lib/estadia/ocupantes";
import { DIAS_APAGAR_CONVIDADO, convidadoVence } from "@/lib/anuncio/chegada-e-pedido";
import { HREF_RENOVAR } from "@/lib/estadia/renovacao";
import { linhaImovel } from "@/lib/notifications/transacionais-estadia";
import { corpoAutomacao, type DadosAutomacao, type TipoCorpoAutomacao } from "@/lib/automacoes/corpo-automacao";
import { rotuloCategoria } from "@/lib/parceiros/regras";
import { fecharConferencia } from "@/lib/fiscal/conferencia-fechamento";
import { conferenciasParaFechar, type ConferenciaAberta } from "@/lib/fiscal/fechamento";
import { congelarAbertasNaAncora, datasDaJanela, horaDeEntrada, horaDeSaida, janelasDosContratos } from "@/lib/data/janela-conferencia";
import { precalcularTempos } from "@/lib/data/tempos";
import { automacaoDaEstadia } from "@/lib/automacao/servidor";
import { rodarEliminacao } from "@/lib/minimizacao/servidor";
import { rodadaSimulada } from "@/lib/minimizacao/regras";
import { integracoesSimuladas } from "@/lib/integracoes";
import { avisosDeRemedicao } from "@/lib/internet-medida-servidor";
import { lembretesDoFunil } from "@/lib/lembretes/servidor";
import { lembretesDeBloco } from "@/lib/estadia/lembrete-bloco-servidor";
import { expirarVisitasVencidas, vesperasDasVisitas } from "@/lib/visitas/avisos-servidor";
import { emSilencio, linhaOutrosRascunhos, rascunhosPorDono } from "@/lib/lembretes/regras";
import { etapasQueFaltam, htmlLembreteRascunho, lembreteRascunhoDevido, linhaEtapasQueFaltam, textoLembreteRascunho } from "@/lib/lembretes/lembrete-rascunho";
import { pendenciasParaPublicar } from "@/lib/anuncio/pendencias-para-publicar";
import { SITE_URL } from "@/lib/site";
import { fatosDosImoveis } from "@/lib/anuncio/prontidao-servidor";
// E1425: o nome do rascunho pela regra única (assunto, texto e a lista dos outros rascunhos do e-mail).
import { nomeDoRascunho } from "@/lib/anuncio/cartao-rascunho";
import { hrefRetomarRascunho, prontidaoAnuncio } from "@/lib/anuncio/prontidao";
import type { DadosDaDecisao } from "@/lib/notifications/regra-push";
import { saidaPeloFim } from "@/lib/texto-do-periodo";

/**
 * Automações por data (ordem d250ea2f, item 5): rascunho de imóvel parado (3 dias, um aviso — Prompt 50), lembrete de saída (3 dias),
 * pedido de avaliação (1 dia após a saída) e aviso de renovação (15 dias antes do fim do bloco). Página da estadia
 * (Prompt 32): instruções de chegada liberadas no D-7 (morador), lembrete das instruções no D-10 (dono), ocupantes
 * apagados 90 dias depois do fim e aditivos vencidos.
 * Cron diário da Vercel (vercel.json) com `Authorization: Bearer <CRON_SECRET>`; sem o segredo, não roda.
 * Cada aviso sai UMA vez por pessoa (automacoes_envios). Conta pausada não recebe; o interruptor do e-mail decide-se no notify() (E1161).
 * `?simular=1` só conta o que sairia: não envia e não marca nada (passe obrigatório antes de ligar de verdade).
 * Trava: sem `AUTOMACOES_ATIVO=1` no ambiente o cron SEMPRE simula, mesmo agendado no vercel.json.
 * Candidatura iniciada e não enviada fica de fora: a candidatura não guarda rascunho no banco.
 */
type Alvo = {
  tipo: TipoAutomacao;
  usuarioId: string;
  refId: string;
  variante?: string;
  url: string;
  detalhe: string;
  subject?: string;
  ctaLabel?: string;
  decisao?: DadosDaDecisao;
  depois?: () => Promise<unknown>;
  /** E209: corpo próprio (abertura) e detalhes em HTML (imóvel, datas, instruções). */
  body?: (nome?: string) => string;
  detailsHtml?: string;
  /** E438: o imóvel e/ou o parceiro do aviso (foto real no topo do e-mail). */
  imovelId?: string | null;
  parceiroId?: string | null;
};

/** E289: assunto, corpo e bloco de dados com os fatos do caso (imóvel, datas, número/prazo), no padrão do E267. */
function comFatos(tipo: TipoCorpoAutomacao, dados: DadosAutomacao): Pick<Alvo, "subject" | "body" | "detailsHtml"> {
  const c = corpoAutomacao(tipo, dados);
  return {
    subject: c.subject ?? undefined,
    body: c.body,
    detailsHtml: c.linhas.length ? blocoDados(c.linhas.map((l) => ({ rotulo: escaparHtml(l.rotulo), valor: escaparHtml(l.valor) }))) : undefined,
  };
}

export async function GET(request: Request) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo) return NextResponse.json({ error: "CRON_SECRET não configurado." }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }
  const admin = createAdminClient();
  if (!admin) return NextResponse.json({ error: "Serviço indisponível." }, { status: 503 });
  const simular = modoSimulado(new URL(request.url).searchParams.get("simular"), process.env.AUTOMACOES_ATIVO);
  const hoje = hojeEmBrasilia(new Date());
  const dia = (n: number) => new Date(Date.parse(hoje) + n * 86_400_000).toISOString().slice(0, 10);
  const alvos: Alvo[] = [];

  // 1) Rascunho de imóvel parado há 24 h (desde a última gravação) → proprietário (E1486 peça 3, mockup aprovado): o
  // lembrete único, com o cartão do rascunho e o botão para o passo exato; a chave de envio garante 1× por rascunho (a
  // mesma chave de antes: um rascunho já avisado não recebe outro). Nunca no silêncio 22h–7h.
  const agoraRascunho = new Date();
  const { data: rascunhos } = await admin
    .from("properties")
    .select("id, owner_id, title, created_at, updated_at")
    .eq("status", "draft")
    .gte("created_at", `${dia(-30)}T00:00:00Z`)
    .limit(500);
  // E203: no máximo 1 e-mail de rascunho por dono por dia. Rascunhos já avisados (chave de envio) saem antes; dos que
  // sobram, o mais recente vai no assunto e no botão e os outros entram na linha "Você também tem…" (e ficam marcados).
  const candidatos = (emSilencio(new Date()) ? [] : (rascunhos ?? []))
    .filter((p) => p.owner_id && lembreteRascunhoDevido((p.updated_at ?? p.created_at) as string, agoraRascunho))
    .map((p) => ({ id: p.id as string, ownerId: p.owner_id as string, titulo: nomeDoRascunho(p.title as string | null, p.created_at as string), criadoEm: p.created_at as string, chave: chaveEnvio("anuncio_incompleto", p.id as string, p.owner_id as string, "3") }));
  // Chave do dia por dono: uma 2ª rodada no mesmo dia (manual + agendada) não manda outro e-mail de rascunho.
  const chaveDoDia = (ownerId: string) => chaveEnvio("anuncio_incompleto", `dia-${hoje}`, ownerId);
  const jaAvisados = new Set<string>();
  if (candidatos.length) {
    const chaves = [...candidatos.map((c) => c.chave), ...new Set(candidatos.map((c) => chaveDoDia(c.ownerId)))];
    const { data: envs } = await admin.from("automacoes_envios").select("chave").in("chave", chaves);
    for (const e of envs ?? []) jaAvisados.add(e.chave as string);
  }
  const pendentes = candidatos.filter((c) => !jaAvisados.has(c.chave) && !jaAvisados.has(chaveDoDia(c.ownerId)));
  for (const { principal, outros } of rascunhosPorDono(pendentes)) {
    const fatos = (await fatosDosImoveis(admin, principal.ownerId, [principal.id]).catch(() => new Map())).get(principal.id);
    const prontidao = fatos ? prontidaoAnuncio(fatos) : null;
    const dados = {
      siteUrl: SITE_URL,
      titulo: principal.titulo,
      linha: linhaEtapasQueFaltam(etapasQueFaltam(prontidao ? pendenciasParaPublicar(prontidao) : { etapas: [] })),
      // O destino único de "Continuar de onde parou" (o 1.º passo que falta).
      href: hrefRetomarRascunho(prontidao, principal.id),
      outros: linhaOutrosRascunhos(outros.map((o) => o.titulo)),
    };
    alvos.push({
      tipo: "anuncio_incompleto",
      usuarioId: principal.ownerId,
      refId: principal.id,
      imovelId: principal.id,
      variante: "3",
      url: dados.href,
      // O botão "Continuar o anúncio" vai no cartão (detailsHtml), na ordem do mockup.
      detailsHtml: htmlLembreteRascunho(dados),
      detalhe: textoLembreteRascunho(dados),
      // Os outros rascunhos do mesmo dono já foram citados: marcados como avisados (não viram e-mail próprio amanhã).
      depois: async () =>
        admin
          .from("automacoes_envios")
          .insert([{ chave: chaveDoDia(principal.ownerId), tipo: "anuncio_incompleto", usuario_id: principal.ownerId }, ...outros.map((o) => ({ chave: o.chave, tipo: "anuncio_incompleto", usuario_id: o.ownerId }))]),
    });
  }

  // 2-4) Contratos ativos assinados pelas duas partes: saída, avaliação e renovação.
  const { data: contratos } = await admin
    .from("contratos")
    .select("id, tenant_id, property_id, properties(owner_id, title, address, city, checkout_before), contrato_blocos(id, fim, status, renovacao_notificada_em)")
    .in("status", ["ativo", "encerrado"])
    .not("assinado_proprietario_em", "is", null)
    .not("assinado_inquilino_em", "is", null)
    .limit(1000);
  type Bloco = { id: string; fim: string; status: string; renovacao_notificada_em: string | null };
  const jaAvaliaram = new Set<string>();
  const { data: avs } = await admin.from("avaliacoes").select("contrato_id, autor_id").gte("criado_em", `${dia(-3)}T00:00:00Z`).limit(2000);
  for (const a of avs ?? []) jaAvaliaram.add(`${a.contrato_id}:${a.autor_id}`);
  for (const c of contratos ?? []) {
    const blocos = ((c.contrato_blocos as Bloco[] | null) ?? []).filter((b) => b.fim);
    if (!blocos.length) continue;
    const prop = c.properties as unknown as { owner_id?: string; title?: string; address?: string | null; city?: string | null; checkout_before?: string | null } | null;
    const imovelEmail = prop ? { id: c.property_id as string, titulo: prop.title, bairro: prop.address, cidade: prop.city } : null;
    const partes = [prop?.owner_id, c.tenant_id as string].filter((u): u is string => !!u);
    // E267: título · bairro, cidade (o "bairro" é o campo público; nunca o endereço exato).
    const imovel = linhaImovel({ id: c.property_id as string, titulo: prop?.title, bairro: prop?.address, cidade: prop?.city }) || undefined;
    const fimFinal = blocos.reduce((m, b) => (b.fim > m ? b.fim : m), "");
    // E1089 (coordenador): `fimFinal` é a última noite gravada; os avisos da saída contam e falam da SAÍDA (o dia seguinte).
    const saidaFinal = saidaPeloFim(fimFinal) || fimFinal;
    if (lembreteDeSaida(saidaFinal, hoje)) {
      // E213-B: a data da saída entra na chave — depois de renovar, o lembrete sai de novo perto da nova saída.
      for (const u of partes) alvos.push({ tipo: "saida_lembrete", usuarioId: u, refId: c.id as string, variante: fimFinal, imovelId: c.property_id as string | null, url: `/dashboard/contratos/${c.id}`, detalhe: detalheAutomacao("saida_lembrete", { imovel, fim: saidaFinal }), ...comFatos("saida_lembrete", { imovel: imovelEmail, data: saidaFinal, horario: prop?.checkout_before }) });
    }
    // E1089: o dia do pedido de avaliação não mudou (o dia da saída, em que o contrato fecha); o texto diz a SAÍDA.
    if (pedirAvaliacao(fimFinal, hoje)) {
      for (const u of partes) {
        if (jaAvaliaram.has(`${c.id}:${u}`)) continue;
        alvos.push({ tipo: "avaliacao_pedido", usuarioId: u, refId: c.id as string, url: hrefAvaliarEstadia(c.id as string, u === prop?.owner_id ? "dono" : "morador"), imovelId: c.property_id as string | null, detalhe: detalheAutomacao("avaliacao_pedido", { imovel, fim: saidaFinal }), ...comFatos("avaliacao_pedido", { imovel: imovelEmail, data: saidaFinal }) });
      }
    }
    for (const b of blocos) {
      if (b.status !== "ativo" || b.renovacao_notificada_em || !avisarRenovacao(b.fim, hoje)) continue;
      partes.forEach((u, i) =>
        alvos.push({
          tipo: "renovacao_aviso",
          usuarioId: u,
          refId: b.id,
          // E222-B: o e-mail abre o fluxo da renovação (o aditivo de prorrogação já preenchido).
          url: HREF_RENOVAR(c.id as string),
          imovelId: c.property_id as string | null,
          // E1089: o aviso fala da SAÍDA do período (o dia seguinte à última noite do bloco); o momento do aviso não muda.
          detalhe: detalheAutomacao("renovacao_aviso", { imovel, fim: saidaPeloFim(b.fim) || b.fim }),
          ...comFatos("renovacao_aviso", { imovel: imovelEmail, data: saidaPeloFim(b.fim) || b.fim }),
          // Marca o bloco só depois do último destinatário.
          depois: i === partes.length - 1 ? async () => admin.from("contrato_blocos").update({ renovacao_notificada_em: new Date().toISOString() }).eq("id", b.id) : undefined,
        })
      );
    }
  }

  // 5) Proposta aberta que vence nas próximas 24 h → quem tem de responder (prompt 27, item 7).
  const agora = new Date();
  const { data: abertas } = await admin
    .from("propostas")
    // E343: a versão inteira (valores), para o e-mail dizer o valor mensal e o total do que o dono decide.
    .select(`id, numero, owner_id, tenant_id, property_id, versao_atual, valida_ate, properties(title, address, city), proposta_versoes(${COLUNAS_VERSAO})`)
    .in("status", STATUS_ABERTOS as string[])
    .gt("valida_ate", agora.toISOString())
    .lte("valida_ate", new Date(agora.getTime() + 86_400_000).toISOString())
    .limit(500);
  for (const p of abertas ?? []) {
    if (!venceEm24h(p.valida_ate as string, agora)) continue;
    const ultima = ((p.proposta_versoes as unknown as (LinhaVersao & { autor: Autor })[] | null) ?? []).find((v) => v.versao === p.versao_atual);
    if (!ultima) continue;
    // E343: o valor mensal e o total do contrato — a MESMA conta da tela e dos e-mails do E202 (precoDaProposta).
    const termosProposta = termosDaLinha(ultima);
    const totProposta = calcularTotais(termosProposta);
    const contaProposta = precoDaProposta({ ...termosProposta, valorMensal: totProposta.valorMensal }).conta ?? brl(totProposta.totalContrato);
    const valoresProposta = { valorMensal: totProposta.valorMensal, totalContrato: totProposta.totalContrato, contaTotal: contaProposta };
    const vez = daVez(ultima.autor);
    const pp = p.properties as unknown as { title?: string | null; address?: string | null; city?: string | null } | null;
    // E344: a linha do imóvel com bairro e cidade, como nos outros e-mails do cron (linhaImovel), não só o título.
    const imovelProposta = pp ? linhaImovel({ id: p.property_id as string, titulo: pp.title, bairro: pp.address, cidade: pp.city }) : "";
    alvos.push({
      tipo: "proposta_vencendo",
      usuarioId: (vez === "owner" ? p.owner_id : p.tenant_id) as string,
      refId: p.id as string,
      variante: String(p.versao_atual),
      url: `/dashboard/propostas/${p.id}`,
      detalhe: detalheAutomacao("proposta_vencendo", { imovel: imovelProposta || undefined, numero: p.numero as string }),
      ...comFatos("proposta_vencendo", { imovel: pp ? { id: p.property_id as string, titulo: pp.title, bairro: pp.address, cidade: pp.city } : null, numero: p.numero as string, ...valoresProposta, prazo: p.valida_ate as string }),
      // 44-SITE (item 2): "Proposta vencendo para o …: responda até hoje/amanhã".
      decisao: { imovel: pp?.title ?? null, prazo: p.valida_ate as string, destinatarioEhParte: true },
      imovelId: p.property_id as string | null,
    });
  }

  // 6) Pedidos de parceiro (Prompt 31b): lembrete do serviço marcado (às duas partes) e entrega há 7 dias sem a
  // confirmação do cliente (só aviso: nada conclui sozinho).
  const { data: pedidosParceiro } = await admin
    .from("parceiro_pedidos")
    .select("id, codigo, categoria, status, cliente_id, parceiro_id, property_id, horario_confirmado, entregue_em, valor_combinado, parceiros(user_id, nome_publico), parceiro_servicos(titulo), properties(title, address, city)")
    .in("status", ["agendado", "entregue"])
    .limit(1000);
  for (const p of pedidosParceiro ?? []) {
    const parceiroUser = (p.parceiros as unknown as { user_id?: string } | null)?.user_id;
    const url = `/dashboard/servicos/pedidos/${p.id}`;
    // E267: o serviço e o imóvel do pedido no corpo (não só o número).
    const pi = p.properties as unknown as { title?: string | null; address?: string | null; city?: string | null } | null;
    const imovelPedido = pi ? linhaImovel({ id: p.property_id as string, titulo: pi.title, bairro: pi.address, cidade: pi.city }) || undefined : undefined;
    const servico = (p.parceiro_servicos as unknown as { titulo?: string | null } | null)?.titulo || rotuloCategoria(p.categoria as string);
    // E267 (vigia 30/10): o lembrete e a conclusão pendente usam o MESMO corpo dos outros e-mails do pedido
    // (aberturaDoPedido + bloco): serviço, imóvel, horário e, para o cliente, o nome público do parceiro.
    const pedidoEmail: PedidoParaEmail = {
      codigo: p.codigo as string,
      servico,
      imovel: pi ? { id: p.property_id as string, titulo: pi.title, bairro: pi.address, cidade: pi.city } : null,
      horarioConfirmado: (p.horario_confirmado as string | null) ?? null,
      valorCombinado: (p.valor_combinado as number | null) ?? null,
    };
    const nomeParceiro = (p.parceiros as unknown as { nome_publico?: string | null } | null)?.nome_publico ?? null;
    const corpoPedido = (ev: EventoPedido, paraCliente: boolean) => {
      const ped = { ...pedidoEmail, outraParte: paraCliente ? nomeParceiro : null };
      const linhas = linhasDoPedido(ev, ped);
      return {
        body: (nome?: string) => aberturaDoPedido(ev, ped, nome),
        detailsHtml: blocoDados(linhas.map((l) => ({ rotulo: escaparHtml(l.rotulo), valor: escaparHtml(l.valor) }))),
      };
    };
    if (precisaLembrete24h(p.status as string, p.horario_confirmado as string | null, agora)) {
      const quando = dataHoraBRT(p.horario_confirmado as string, { semEtiqueta: true });
      for (const quem of [p.cliente_id as string, parceiroUser].filter((x): x is string => !!x)) {
        alvos.push({ tipo: "parceiro_lembrete", usuarioId: quem, refId: p.id as string, imovelId: p.property_id as string | null, parceiroId: quem === p.cliente_id ? (p.parceiro_id as string) : null, variante: String(p.horario_confirmado), url, detalhe: detalheAutomacao("parceiro_lembrete", { numero: p.codigo as string, quando, imovel: imovelPedido, servico }), ...corpoPedido("parceiro_lembrete", quem === p.cliente_id) });
      }
    }
    if (precisaAvisoConclusao(p.status as string, p.entregue_em as string | null, agora)) {
      alvos.push({ tipo: "parceiro_conclusao_pendente", usuarioId: p.cliente_id as string, refId: p.id as string, parceiroId: p.parceiro_id as string, url, detalhe: detalheAutomacao("parceiro_conclusao_pendente", { numero: p.codigo as string, imovel: imovelPedido, servico }), ...corpoPedido("parceiro_conclusao_pendente", true) });
    }
  }

  // 7) Página da estadia (Prompt 32): instruções de chegada liberadas no D-7 (morador; contrato assinado pelas duas
  // partes e 1º pagamento registrado) e lembrete ao dono no D-10 se ainda não preencheu.
  const { data: estadias } = await admin
    .from("contratos")
    .select(`id, property_id, tenant_id, ${COLUNAS_ESTADO_CONTRATO}, properties(title, address, city, owner_id, checkin_after, checkout_before), contrato_blocos(inicio, fim, status)`)
    .eq("status", "ativo")
    .limit(1000);
  for (const c of estadias ?? []) {
    const blocos = ((c.contrato_blocos ?? []) as { inicio: string; fim: string; status: string }[]).filter((b) => b.status !== "nao_aceito");
    const inicio = blocos.map((b) => b.inicio).sort()[0];
    if (!inicio || inicio < hoje || inicio > dia(LEMBRETE_DONO_DIAS)) continue;
    const prop = c.properties as unknown as { title?: string; address?: string | null; city?: string | null; owner_id?: string; checkin_after?: string | null; checkout_before?: string | null } | null;
    const imovel = linhaImovel({ id: c.property_id as string, titulo: prop?.title, bairro: prop?.address, cidade: prop?.city }) || undefined;
    const url = HREF_ESTADIA(c.id as string);
    const condicao = {
      inicio,
      assinadoPelasDuas: !!c.assinado_proprietario_em && !!c.assinado_inquilino_em,
      primeiroPagamento: primeiroPagamentoConfirmado(c.pagamentos_bloco as LinhaEstadoContrato["pagamentos_bloco"]),
    };
    if (liberaHoje(condicao, agora)) {
      // E209: o e-mail leva o imóvel, as datas da estadia e as instruções de chegada no corpo (não só atrás do link).
      // Varredura ampliada: instruções não lidas → o e-mail aponta a página (nunca "o proprietário não preencheu").
      const [{ data: im, error: erroIm }, { data: ck, error: erroCk }] = await Promise.all([
        admin.from("imovel_instrucoes_chegada").select("*").eq("property_id", c.property_id as string).maybeSingle(),
        admin.from("contratos_checkin").select("instrucoes").eq("contrato_id", c.id as string).maybeSingle(),
      ]);
      const ckl = ck as { instrucoes?: string | null } | null;
      const instrucoes = erroIm || erroCk ? ("sem_leitura" as const) : instrucoesEfetivas(im ? normalizarInstrucoes(im as Record<string, unknown>) : null, ckl?.instrucoes);
      const estadia = {
        imovel: { id: c.property_id as string, titulo: prop?.title, bairro: prop?.address, cidade: prop?.city },
        entrada: inicio,
        // E1089: a linha "Saída" do e-mail é o dia da SAÍDA (o dia seguinte à última noite gravada).
        saida: saidaPeloFim(blocos.map((b) => b.fim).sort().at(-1)) || null,
        // E1230 (ORDENS-DUET 1207 e 1300): a hora do leitor único (as instruções do contrato), sem o recurso do anúncio;
        // E1240, fatia 2: a saída com a hora de saída das instruções; sem ela, "horário a combinar com o proprietário".
        horarioEntrada: await horaDeEntrada(admin, c.id as string),
        horarioSaida: await horaDeSaida(admin, c.id as string),
      };
      const corpo = corpoDaChegada(estadia, instrucoes, true, detalheAutomacao("estadia_instrucoes_liberadas", { imovel, fim: inicio }));
      alvos.push({
        tipo: "estadia_instrucoes_liberadas",
        usuarioId: c.tenant_id as string,
        refId: c.id as string,
        imovelId: c.property_id as string,
        url: `${url}#instrucoes`,
        detalhe: corpo.texto,
        detailsHtml: corpo.html,
        depois: async () => admin.from("contrato_eventos").insert({ contrato_id: c.id, tipo: "instrucoes_liberadas", dados: { inicio } }),
      });
    }
    if (prop?.owner_id && diasEntre(hoje, inicio) === LEMBRETE_DONO_DIAS) {
      // Varredura ampliada: sem ler as instruções, o lembrete não sai (nunca cobrar o que já foi preenchido).
      const [{ data: im, error: erroIm }, { data: ck, error: erroCk }] = await Promise.all([
        admin.from("imovel_instrucoes_chegada").select("*").eq("property_id", c.property_id as string).maybeSingle(),
        admin.from("contratos_checkin").select("instrucoes").eq("contrato_id", c.id as string).maybeSingle(),
      ]);
      const efetivas = instrucoesEfetivas(im ? normalizarInstrucoes(im as Record<string, unknown>) : null, (ck as { instrucoes?: string } | null)?.instrucoes);
      if (!erroIm && !erroCk && lembrarDono(inicio, instrucoesPreenchidas(efetivas), agora)) {
        alvos.push({ tipo: "estadia_instrucoes_pendentes", usuarioId: prop.owner_id, refId: c.id as string, imovelId: c.property_id as string, url: `${url}#instrucoes`, detalhe: detalheAutomacao("estadia_instrucoes_pendentes", { imovel, fim: inicio }), ...comFatos("estadia_instrucoes_pendentes", { imovel: { id: c.property_id as string, titulo: prop.title, bairro: prop.address, cidade: prop.city }, data: inicio, horario: prop.checkin_after }) });
      }
    }
  }

  // 8) Jornada de mensagens da estadia (E663): confirmação (logo após a assinatura das duas partes), chegada, semana da
  // saída e meio da estadia longa. As datas saem dos blocos ATUAIS: remarcou por aditivo (E652), recalcula e reenvia nas
  // datas novas (a data entra na chave). O D-7 das instruções (bloco 7) segue o mesmo, sem duplicar.
  for (const c of estadias ?? []) {
    const datas = datasDaEstadia(c.contrato_blocos as { inicio: string; fim: string; status: string }[] | null);
    if (!datas || !c.assinado_proprietario_em || !c.assinado_inquilino_em) continue;
    const prop = c.properties as unknown as { title?: string; address?: string | null; city?: string | null; owner_id?: string; checkin_after?: string | null; checkout_before?: string | null } | null;
    const dadosCorpo = { ...datas, imovel: { id: c.property_id as string, titulo: prop?.title, bairro: prop?.address, cidade: prop?.city }, horario: prop?.checkin_after, horarioSaida: prop?.checkout_before };
    const assinadoEm = [c.assinado_proprietario_em as string, c.assinado_inquilino_em as string].sort().at(-1);
    const doDia = momentosDeHoje({ ...datas, hoje });
    // D-7, chegada, semana da saída e meio só com o 1º pagamento (a mesma condição do D-7 das instruções).
    const pago = primeiroPagamentoConfirmado(c.pagamentos_bloco as LinhaEstadoContrato["pagamentos_bloco"]);
    // E759: a confirmação sai também quando a estadia fica confirmada (assinada + 1º pagamento) antes de começar.
    const hojeMomentos = confirmacaoDevida({ assinadoEm, hoje, pago, entrada: datas.entrada }) ? (["jornada_confirmacao", ...doDia] as const) : doDia;
    for (const momento of hojeMomentos) {
      if (momento !== "jornada_confirmacao" && !pago) continue;
      const paraDono = momento === "jornada_chegada" || momento === "jornada_semana_saida";
      const quem = [c.tenant_id as string, ...(paraDono && prop?.owner_id ? [prop.owner_id] : [])];
      for (const u of quem) {
        alvos.push({
          tipo: momento,
          usuarioId: u,
          refId: c.id as string,
          variante: chaveDaJornada(momento, datas),
          imovelId: c.property_id as string,
          url: HREF_ESTADIA(c.id as string),
          detalhe: corpoDaJornada(momento, dadosCorpo).texto,
        });
      }
    }
  }

  const contagem: Record<string, number> = {};
  for (const a of alvos) {
    const { data: perfil } = await admin.from("profiles").select("email, full_name, pausada_em").eq("id", a.usuarioId).maybeSingle();
    if (!podeReceber(perfil as { pausada_em?: string | null } | null)) continue;
    if (simular) {
      contagem[a.tipo] = (contagem[a.tipo] ?? 0) + 1;
      continue;
    }
    // Marca ANTES de enviar: se o envio falhar, melhor perder um aviso do que mandar dois.
    const { error } = await admin.from("automacoes_envios").insert({ chave: chaveEnvio(a.tipo, a.refId, a.usuarioId, a.variante), tipo: a.tipo, usuario_id: a.usuarioId });
    if (error) continue; // chave repetida (já enviado) ou falha: não envia
    await notify({
      event: a.tipo as NotificationEvent,
      email: (perfil!.email as string | null) ?? undefined,
      name: (perfil!.full_name as string) ?? undefined,
      userId: a.usuarioId,
      pushUrl: a.url,
      detailsText: a.detalhe,
      ...(a.detailsHtml ? { detailsHtml: a.detailsHtml } : {}),
      ...(a.body ? { body: a.body } : {}),
      ...(a.subject ? { subject: a.subject } : {}),
      ...(a.ctaLabel ? { ctaLabel: a.ctaLabel } : {}),
      ...(a.decisao ? { decisao: a.decisao } : {}),
      imovelId: a.imovelId,
      parceiroId: a.parceiroId,
      // E444: o objeto do aviso no sino (a proposta, o contrato…), para marcar "resolvido" quando a ação for feita.
      refId: a.refId,
    }).catch(() => null);
    if (a.depois) await a.depois().catch(() => null);
    contagem[a.tipo] = (contagem[a.tipo] ?? 0) + 1;
  }
  // Propostas (prompt 17): validade vencida → "Expirada" (a leitura também expira, esta é a rede diária).
  const propostasExpiradas = await expirarVencidas(admin);
  // Documentos (rota rápida dos e-mails, item 3b): decisões que esperam há mais de 2 h porque o admin deixou outro
  // documento do mesmo imóvel na fila — sai o resumo do que já foi decidido, um por imóvel, uma vez só.
  const documentosAvisados = simular
    ? ((await admin.rpc("decisoes_documento_atrasadas", { p_horas: 2 })).data as unknown[] | null)?.length ?? 0
    : await avisarDecisoesAtrasadas(admin, 2);
  // Rede de segurança (Prompt 35A, item 1): documento no bucket há mais de 2 h sem linha na fila → aviso à equipe
  // com o dono e a data (uma vez por arquivo). Não apaga nada; no simulado só conta.
  const documentosSemFila = await avisarDocumentosOrfaos(admin, agora, simular);
  // Cartões compartilháveis: cartão-postal depois da saída e cartão de todo anúncio publicado (nunca no simulado).
  const cartoes = simular ? null : await gerarCartoesAutomaticos(admin, hoje).catch(() => null);
  // Ordem dos imóveis (Prompt 33): o modo sombra guarda 30 dias, sem dados pessoais (nunca no simulado).
  const sombraApagada = simular ? 0 : await limparSombra(admin).catch(() => 0);
  // Avaliações de pedido de parceiro: publicam 14 dias depois da conclusão, mesmo sem a outra parte (nunca no simulado).
  const avaliacoesParceiro = simular ? 0 : Number((await admin.rpc("publicar_avaliacoes_parceiro")).data ?? 0) || 0;
  // E679-B: a conduta do avaliador é cega; publica as que venceram os 14 dias do laudo sem a outra parte (nunca no simulado).
  if (!simular) await admin.rpc("publicar_conduta_avaliador").then(() => null, () => null);
  // E565: a faixa da taxa conta só os ativos de verdade (calendário confirmado nos últimos 30 dias): o calendário que
  // vence não muda nenhuma linha, então a rotina diária recalcula a faixa_dono de todos (a queda abre a janela de 30 dias).
  const faixasAtualizadas = simular ? 0 : await admin.rpc("atualizar_faixas_dos_donos").then((r) => Number(r.data ?? 0) || 0, () => 0);
  // Página da estadia (Prompt 32): ocupantes apagados RETENCAO_OCUPANTES_DIAS depois do fim do contrato; aditivos sem
  // resposta em 7 dias vencem (nada muda no contrato). Na simulação, só conta.
  const estadia = await manutencaoDaEstadia(admin, agora, simular).catch(() => ({ ocupantesApagados: 0, aditivosVencidos: 0, convidadosApagados: 0 }));
  // Documentos (Prompt 56, D5): a conferência de entrada e a de saída fecham quando a janela de 48 h do tipo encerra
  // (hash de fechamento + CND, registrando quem não respondeu). Na simulação, só conta.
  const conferenciasFechadas = await fecharConferenciasVencidas(admin, agora, simular).catch(() => 0);
  // Tempo até o trabalho (Prompt 37): destinos cadastrados ativos — pares que faltam ou com +30 dias (endereço digitado não entra).
  // Na simulação, só conta.
  const tempos = await precalcularTempos(admin, simular).catch(() => ({ temposCalculados: 0, temposFaltando: 0 }));
  // Viva rodando automático (Prompt 38): limpeza/lavanderia da saída em até 5 dias (ou o aviso ao dono sem parceiro),
  // sugestões ao morador em até 7 dias da entrada e da saída, e o aviso de 24 h sem resposta. Na simulação, só conta.
  const automatico = await automacaoDaEstadia(admin, agora, simular).catch(() => ({ automaticos: 0, sugestoesMorador: 0, semResposta: 0 }));
  // Internet medida (Prompt 57): "Meça de novo a internet" ao dono aos ~5,5 meses, uma vez por medição.
  const internet = await avisosDeRemedicao(admin, agora, simular).catch(() => ({ avisosInternet: 0 }));
  // Prompt 50: verificação parada 24 h (aviso com a causa), parceiro sem resposta no prazo da parceria (7 dias) e chamado fora da
  // promessa (alertas à equipe). Uma vez cada; nunca no silêncio 22h–7h. Na simulação, só conta.
  const lembretes50 = await lembretesDoFunil(admin, agora, simular).catch(() => null);
  // E205-B2: bloco renovado (2 em diante) que começa em até 3 dias sem pagamento registrado → lembrete ao morador.
  const lembretesBloco = await lembretesDeBloco(admin, agora, simular).catch(() => 0);
  // E205-B (d): pedidos de visita com todos os horários vencidos → "cancelado" (motivo "expirou") + e-mail aos dois;
  // véspera das visitas confirmadas nas próximas 24 h. `simular`: só conta.
  const visitasExpiradas = await expirarVisitasVencidas(admin, agora, { simular }).catch(() => 0);
  const visitasVespera = await vesperasDasVisitas(admin, agora, simular).catch(() => 0);
  // Minimização (Prompt 58): a rotina única de eliminação. Fase 1 apaga de verdade só com ELIMINACAO_ATIVA=1 (ou no
  // laboratório); fora disso, o relatório "o que seria apagado hoje" sai sem apagar nada.
  const eliminacao = await rodarEliminacao(admin, agora, rodadaSimulada({ pedidoSimular: simular, laboratorio: integracoesSimuladas(), chaveAtiva: process.env.ELIMINACAO_ATIVA })).catch(() => ({ eliminados: 0, simulados: 0, falhas: 1 }));
  return NextResponse.json({ ok: true, simulado: simular, cartoes, enviados: contagem, propostasExpiradas, documentosAvisados, documentosSemFila, sombraApagada, avaliacoesParceiro, faixasAtualizadas, ...estadia, conferenciasFechadas, ...tempos, ...automatico, ...internet, lembretes50, visitasExpiradas, visitasVespera, eliminacao });
}

/** Retenção dos ocupantes (90 dias depois do fim) e aditivos vencidos. `simular`: só conta, não apaga nem muda nada. */
async function manutencaoDaEstadia(admin: NonNullable<ReturnType<typeof createAdminClient>>, agora: Date, simular: boolean) {
  const corte = diaDeCorteRetencao(agora);
  const { data: comOcupantes } = await admin.from("contrato_ocupantes").select("contrato_id, contratos(contrato_blocos(fim, status))").limit(2000);
  const vencidos = new Set<string>();
  for (const o of (comOcupantes ?? []) as unknown as { contrato_id: string; contratos: { contrato_blocos: { fim: string; status: string }[] | null } | null }[]) {
    const fim = (o.contratos?.contrato_blocos ?? []).filter((b) => b.status !== "nao_aceito").map((b) => b.fim).sort().at(-1);
    if (fim && fim < corte && ocupantesVencidos(fim, agora)) vencidos.add(o.contrato_id);
  }
  const { data: abertos } = await admin.from("contrato_aditivos").select("id, contrato_id").eq("status", "proposto").lt("expira_em", agora.toISOString());
  // 61-B: convidados da estadia apagados DIAS_APAGAR_CONVIDADO depois do fim (inventário do 58). Sem a 0225, nada.
  const { data: comConvidados } = await admin.from("estadia_convidados").select("contrato_id, contratos(contrato_blocos(fim, status))").limit(2000);
  const convidadosVencidos = new Set<string>();
  for (const o of (comConvidados ?? []) as unknown as { contrato_id: string; contratos: { contrato_blocos: { fim: string; status: string }[] | null } | null }[]) {
    const fim = (o.contratos?.contrato_blocos ?? []).filter((b) => b.status !== "nao_aceito").map((b) => b.fim).sort().at(-1);
    const vence = convidadoVence(fim ? `${fim}T00:00:00Z` : null);
    if (vence && vence <= agora) convidadosVencidos.add(o.contrato_id);
  }
  if (simular) return { ocupantesApagados: vencidos.size, aditivosVencidos: abertos?.length ?? 0, convidadosApagados: convidadosVencidos.size };
  for (const id of convidadosVencidos) {
    await admin.from("estadia_convidados").delete().eq("contrato_id", id);
    await admin.from("contrato_eventos").insert({ contrato_id: id, tipo: "convidados_apagados", dados: { retencao_dias: DIAS_APAGAR_CONVIDADO } });
  }
  for (const id of vencidos) {
    await admin.from("contrato_ocupantes").delete().eq("contrato_id", id);
    await admin.from("contrato_eventos").insert({ contrato_id: id, tipo: "ocupantes_apagados", dados: { retencao_dias: RETENCAO_OCUPANTES_DIAS } });
  }
  for (const a of (abertos ?? []) as { id: string; contrato_id: string }[]) {
    const { data } = await admin.from("contrato_aditivos").update({ status: "expirado" }).eq("id", a.id).eq("status", "proposto").select("id");
    if (data?.length) await admin.from("contrato_eventos").insert({ contrato_id: a.contrato_id, tipo: "aditivo_expirado", dados: { aditivo: a.id } });
  }
  return { ocupantesApagados: vencidos.size, aditivosVencidos: abertos?.length ?? 0, convidadosApagados: convidadosVencidos.size };
}

/** Conferências abertas (entrada e saída) com a janela de 48 h encerrada → fecha. `simular`: só conta. */
async function fecharConferenciasVencidas(admin: NonNullable<ReturnType<typeof createAdminClient>>, agora: Date, simular: boolean): Promise<number> {
  // E1238 (ORDENS-DUET 1207 e 1269): primeiro CONGELA o prazo das abertas que já passaram a âncora (o momento da entrada,
  // ou da saída) com a hora vigente das instruções; depois fecha pelo prazo gravado — sem ele, pelo cálculo vivo. A
  // coluna do anúncio não entra; nada fecha antes da entrada. Em `simular`, nada se grava.
  const { data } = await admin
    .from("conferencias")
    .select("id, tipo, contrato_id, prazo_em, contratos(contrato_blocos(inicio, fim, status))")
    .is("fechada_em", null)
    .limit(500);
  type Linha = {
    id: string;
    tipo: "entrada" | "saida";
    contrato_id: string;
    prazo_em: string | null;
    contratos: { contrato_blocos: { inicio: string; fim: string; status: string | null }[] | null } | null;
  };
  const linhas = (data ?? []) as unknown as Linha[];
  const janelas = await janelasDosContratos(admin, [...new Set(linhas.map((c) => c.contrato_id))]);
  const comDatas = linhas.map((c) => ({ ...c, datas: datasDaJanela(c.contratos?.contrato_blocos ?? [], janelas.get(c.contrato_id)?.hora ?? null, janelas.get(c.contrato_id)?.horaSaida ?? null) }));
  const congelados = simular ? null : await congelarAbertasNaAncora(admin, comDatas, agora);
  const abertas: ConferenciaAberta[] = comDatas.map((c) => ({
    id: c.id,
    tipo: c.tipo,
    datas: c.datas,
    prazoGravado: congelados ? (congelados.get(`${c.contrato_id}:${c.tipo}`) ?? null) : (c.prazo_em ?? null),
  }));
  const vencidas = conferenciasParaFechar(abertas, agora);
  if (simular) return vencidas.length;
  let n = 0;
  for (const c of vencidas) if ((await fecharConferencia(admin, c.id, "janela_encerrada")).fechou) n += 1;
  return n;
}
