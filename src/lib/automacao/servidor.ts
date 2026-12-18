import { datasDaEstadia } from "@/lib/contrato-blocos";
import type { SupabaseClient } from "@supabase/supabase-js";
import { notify } from "@/lib/notifications";
import { parceiroPodeReceberServico } from "@/lib/parceiros/regras";
import { blocoDados } from "@/lib/notifications/modelo-email";
import { aberturaEstadia, linhasEstadia, type DadosEstadiaEmail, type EventoEstadia } from "@/lib/notifications/transacionais-estadia";
import { escaparHtml } from "@/lib/escapar-html";
import { HREF_ESTADIA } from "@/lib/estadia/estadia";
import { hojeEmBrasilia } from "@/lib/checkin";
import { MENSAGENS_AUTOMATICAS } from "@/lib/parceiros/pedido";
import { agendaDoParceiro, avisar, evento, mensagem, novoCodigo } from "@/lib/parceiros/pedido-servidor";
import {
  DIAS_ANTES_LIMPEZA,
  DIAS_ANTES_SUGESTAO,
  horariosNaJanela,
  pedidosDoEvento,
  quandoBrasilia,
  semResposta,
  STATUS_NAO_ACEITOS,
  type Acao,
  type ContratoDoEvento,
  type Evento,
  type ItemReparo,
  type Janela,
  type Vinculo,
} from "./pedidos-do-evento";
import { chaveAvisoLimpezaDono, chaveRemarcada, chaveSaidaSemParceiro, chaveSugestaoMorador, decidirRemarcacao, MSG_SAIDA_MUDOU, textoReagendamento } from "./remarcacao";
import { saidaPeloFim } from "@/lib/texto-do-periodo";

/*
  "Viva rodando automático" (Prompt 38) — o lado do servidor: lê o contrato e os vínculos, pede à regra pura o que o
  evento gera e grava. Roda sem sessão (cron e eventos da estadia), com o cliente de serviço. Nunca lança: quem chama
  segue o fluxo dele. Cada pedido é um pedido normal do 31b; nenhum dinheiro passa pela Viva.
*/

type Admin = SupabaseClient;

export interface ContextoAutomacao extends ContratoDoEvento {
  ownerId: string;
  tenantId: string;
  status: string;
  inicio: string | null;
  /**
   * E1089: a última noite gravada (o maior `fim` dos blocos válidos). Só para as chaves de "uma vez" dos avisos, que já
   * levavam esta data — assim nenhum aviso já enviado sai de novo. Tudo o mais (janela, régua, textos) usa `saida`.
   */
  ultimaNoite: string;
}

type Bloco = { inicio: string; fim: string; status: string | null };
const validos = (bs: Bloco[] | null | undefined) => (bs ?? []).filter((b) => b.status !== "nao_aceito");

/**
 * Contrato com a saída, os horários do anúncio e a próxima entrada no mesmo imóvel.
 * E1089 (coordenador): o maior `fim` dos blocos válidos é a ÚLTIMA NOITE; a SAÍDA é o dia seguinte (entrada + dias). A
 * janela da limpeza, a régua dos 5 e dos 7 dias e os textos contam da saída.
 */
export async function contratoDoEvento(admin: Admin, contratoId: string): Promise<ContextoAutomacao | null> {
  const { data, error } = await admin
    .from("contratos")
    .select("id, property_id, tenant_id, status, properties(owner_id, checkout_before, checkin_after), contrato_blocos(inicio, fim, status)")
    .eq("id", contratoId)
    .maybeSingle();
  // Achado 97: a falha LANÇA (quem chama registra) — nunca "sem contrato" nem "sem próxima entrada" por engano.
  if (error) throw new Error("Não foi possível ler o contrato da automação.");
  const c = data as unknown as {
    id: string;
    property_id: string;
    tenant_id: string;
    status: string;
    properties: { owner_id: string; checkout_before: string | null; checkin_after: string | null } | null;
    contrato_blocos: Bloco[] | null;
  } | null;
  if (!c?.properties) return null;
  const blocos = validos(c.contrato_blocos);
  const ultimaNoite = datasDaEstadia(c.contrato_blocos)?.fim;
  const saida = ultimaNoite ? saidaPeloFim(ultimaNoite) : "";
  if (!ultimaNoite || !saida) return null;
  const { data: outros, error: erroOutros } = await admin
    .from("contratos")
    .select("id, contrato_blocos(inicio, fim, status)")
    .eq("property_id", c.property_id)
    .eq("status", "ativo")
    .neq("id", c.id)
    .limit(20);
  // Sem os outros contratos, a próxima entrada sumiria e a janela da limpeza passaria do check-in do próximo morador.
  if (erroOutros) throw new Error("Não foi possível ler a próxima entrada do imóvel.");
  const entradas = ((outros ?? []) as unknown as { contrato_blocos: Bloco[] | null }[])
    .map((o) => validos(o.contrato_blocos).map((b) => b.inicio).sort()[0])
    .filter((d): d is string => !!d && d >= saida)
    .sort();
  return {
    id: c.id,
    propertyId: c.property_id,
    saida,
    ultimaNoite,
    checkoutBefore: c.properties.checkout_before,
    proximaEntrada: entradas[0] ? { data: entradas[0], checkinAfter: c.properties.checkin_after } : null,
    ownerId: c.properties.owner_id,
    tenantId: c.tenant_id,
    status: c.status,
    inicio: blocos.map((b) => b.inicio).sort()[0] ?? null,
  };
}

export async function vinculosDoImovelAdmin(admin: Admin, propertyId: string): Promise<Vinculo[]> {
  const { data, error } = await admin
    .from("imovel_parceiros")
    .select("id, categoria, parceiro_id, servico_id, modo, status, instrucoes")
    .eq("property_id", propertyId)
    .in("status", ["pendente", "ativo"]);
  // Leitura falha não vira "sem parceiro": avisaria o dono "saída sem parceiro" (chave única gasta) e deixaria a
  // remarcação e o reparo da conferência sem pedido. Lança: aoEventoDaEstadia avisa a equipe (P2).
  if (error) throw new Error(`vínculos do imóvel não lidos (${error.message})`);
  return ((data ?? []) as { id: string; categoria: Vinculo["categoria"]; parceiro_id: string; servico_id: string | null; modo: Vinculo["modo"]; status: Vinculo["status"]; instrucoes: string | null }[]).map(
    (v) => ({ id: v.id, categoria: v.categoria, parceiroId: v.parceiro_id, servicoId: v.servico_id, modo: v.modo, status: v.status, instrucoes: v.instrucoes }),
  );
}

/**
 * Aviso ao dono ou ao morador. O silêncio (22h–7h) é decidido no notify() pela regra única do Prompt 44.
 * E267: com `dados`, o corpo nomeia o imóvel e a data (aberturaEstadia + bloco).
 */
async function aviso(admin: Admin, destino: string, ev: EventoEstadia, url: string, dados: DadosEstadiaEmail, imovelId?: string) {
  try {
    const { data } = await admin.from("profiles").select("email, full_name").eq("id", destino).maybeSingle();
    const d = data as { email: string | null; full_name: string | null } | null;
    const linhas = linhasEstadia(ev, dados);
    await notify({
      event: ev,
      email: d?.email ?? undefined,
      name: d?.full_name ?? undefined,
      userId: destino,
      pushUrl: url,
      imovelId,
      body: (nome?: string) => aberturaEstadia(ev, dados, nome),
      detailsHtml: blocoDados(linhas.map((l) => ({ rotulo: escaparHtml(l.rotulo), valor: escaparHtml(l.valor) }))),
      detailsText: linhas.map((l) => `${l.rotulo}: ${l.valor}`).join("\n"),
    });
  } catch {
    /* aviso é complemento */
  }
}

/** Um aviso por chave (automacoes_envios): o cron pode rodar de novo sem repetir. */
async function avisoUmaVez(admin: Admin, chave: string, tipo: string, destino: string, ev: EventoEstadia, url: string, dados: DadosEstadiaEmail, imovelId?: string): Promise<boolean> {
  const { error } = await admin.from("automacoes_envios").insert({ chave, tipo, usuario_id: destino });
  if (error) return false;
  await aviso(admin, destino, ev, url, dados, imovelId);
  return true;
}

/** E267: o imóvel como o e-mail mostra (título · bairro, cidade; nunca o endereço exato). */
async function imovelParaEmail(admin: Admin, propertyId: string): Promise<DadosEstadiaEmail["imovel"]> {
  const { data } = await admin.from("properties").select("title, address, city").eq("id", propertyId).maybeSingle();
  const p = data as { title: string | null; address: string | null; city: string | null } | null;
  return p ? { id: propertyId, titulo: p.title, bairro: p.address, cidade: p.city } : null;
}

type PedidoAuto = { id: string; cliente_id: string; parceiro_id: string; status: string; aguardando_dono: boolean; descricao: string | null; parceiros: { user_id: string } | null };

/** O pedido vai ao parceiro: as mensagens do 31b e o aviso de pedido novo (o silêncio é decidido no notify()). */
export async function enviarAoParceiro(admin: Admin, p: PedidoAuto): Promise<void> {
  if (!p.parceiros) return;
  await mensagem(admin, p, p.cliente_id, MENSAGENS_AUTOMATICAS.boas_vindas);
  if (p.descricao) await mensagem(admin, p, p.cliente_id, p.descricao);
  await avisar(admin, p.parceiros.user_id, "parceiro_pedido_novo", p.id);
}

async function textoComServico(admin: Admin, servicoId: string | null, descricao: string): Promise<string> {
  if (!servicoId) return descricao;
  const { data } = await admin.from("parceiro_servicos").select("titulo, preco_base, unidade").eq("id", servicoId).maybeSingle();
  const s = data as { titulo: string; preco_base: number | string | null; unidade: string | null } | null;
  if (!s) return descricao;
  const preco = s.preco_base == null ? "" : ` (a partir de ${Number(s.preco_base).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}${s.unidade ? ` ${s.unidade}` : ""})`;
  return `${descricao}\nServiço: ${s.titulo}${preco}.`;
}

async function horariosDoPedido(admin: Admin, parceiroId: string, janela: Janela | null, agora: Date): Promise<{ horarios: string[]; aviso: string }> {
  if (!janela) return { horarios: [], aviso: "" };
  const r = horariosNaJanela(janela, await agendaDoParceiro(admin, parceiroId), agora);
  return { horarios: r.horarios, aviso: r.foraDaAgenda ? "\nFora da sua agenda: proponha outro horário." : "" };
}

export interface CriarAutomatico {
  ctx: Pick<ContextoAutomacao, "id" | "propertyId" | "ownerId">;
  acao: Extract<Acao, { tipo: "criar" }>;
  agora: Date;
}

/** Cria o pedido automático. A 2ª tentativa com a mesma chave não cria outro (devolve null). */
export async function criarPedidoAutomatico(admin: Admin, { ctx, acao, agora }: CriarAutomatico): Promise<{ id: string } | null> {
  const { data: parc } = await admin.from("parceiros").select("id, user_id, status, tipo_pessoa").eq("id", acao.parceiroId).maybeSingle();
  const parceiro = parc as { id: string; user_id: string; status: string; tipo_pessoa: string | null } | null;
  if (!parceiro || parceiro.status !== "publicado") return null;
  // E648: parceiro com CPF (cadastro legado) não recebe serviço até apresentar CNPJ.
  if (!parceiroPodeReceberServico(parceiro.tipo_pessoa)) return null;
  const { horarios, aviso: foraDaAgenda } = await horariosDoPedido(admin, parceiro.id, acao.janela, agora);
  const descricao = (await textoComServico(admin, acao.servicoId, acao.descricao)) + foraDaAgenda;
  let criado: { id: string } | null = null;
  for (let tentativa = 0; tentativa < 3 && !criado; tentativa++) {
    const { data, error } = await admin
      .from("parceiro_pedidos")
      .insert({
        codigo: novoCodigo(),
        parceiro_id: parceiro.id,
        cliente_id: ctx.ownerId,
        servico_id: acao.servicoId,
        property_id: ctx.propertyId,
        categoria: acao.categoria,
        descricao: descricao.slice(0, 2000),
        horarios_propostos: horarios,
        origem: "automatico",
        chave_automacao: acao.chave,
        gatilho: acao.gatilho,
        vinculo_id: acao.vinculoId || null,
        contrato_id: ctx.id,
        janela_inicio: acao.janela?.inicio ?? null,
        janela_fim: acao.janela?.fim ?? null,
        aguardando_dono: acao.aguardandoDono,
        enviado_em: acao.aguardandoDono ? null : agora.toISOString(),
      })
      .select("id")
      .single();
    if (!error && data) criado = data as { id: string };
    else if (error?.code === "23505" && /chave_automacao/.test(error.message ?? "")) return null; // já existe: idempotente
    else if (error?.code !== "23505") {
      console.error("[automação] pedido:", error?.code, error?.message);
      return null;
    }
  }
  if (!criado) return null;
  await evento(admin, criado.id, null, "solicitado", { automatico: true, gatilho: acao.gatilho, aguardando_dono: acao.aguardandoDono });
  // E267: com o serviço, o imóvel, o parceiro e a janela (o bloco do pedido).
  if (acao.aguardandoDono) await avisar(admin, ctx.ownerId, "pedido_auto_confirmar", criado.id);
  else await enviarAoParceiro(admin, { id: criado.id, cliente_id: ctx.ownerId, parceiro_id: parceiro.id, status: "solicitado", aguardando_dono: false, descricao, parceiros: { user_id: parceiro.user_id } });
  return criado;
}

const COLS_AUTO = "id, cliente_id, parceiro_id, status, aguardando_dono, descricao, servico_id, chave_automacao, gatilho, parceiros(user_id)";

type PedidoComChave = PedidoAuto & { servico_id: string | null; chave_automacao: string };

/**
 * E213-B: a saída ficou a mais de 5 dias e o pedido ainda não tem aceite (ou o parceiro recusou a nova data): cancela,
 * e a chave ganha o sufixo ":remarcado:<ts>" (o padrão da troca de parceiro). O cron refaz no D-5 com a chave original.
 */
export async function cancelarPorRemarcacao(admin: Admin, p: PedidoComChave, agora: Date, motivo: "saida_remarcada" | "nova_data_recusada" = "saida_remarcada", novaSaida?: string | null): Promise<boolean> {
  const { data: ok } = await admin
    .from("parceiro_pedidos")
    .update({ status: "cancelado", chave_automacao: chaveRemarcada(p.chave_automacao, agora.getTime()), atualizado_em: agora.toISOString() })
    .eq("id", p.id)
    .eq("status", p.status)
    .select("id");
  if (!ok?.length) return false;
  await evento(admin, p.id, null, "cancelar", { motivo });
  if (!p.aguardando_dono && p.parceiros) {
    await mensagem(admin, p, p.cliente_id, MSG_SAIDA_MUDOU);
    // E267: o e-mail diz o imóvel, o serviço, o motivo e a nova data da saída.
    await avisar(admin, p.parceiros.user_id, "pedido_auto_cancelado", p.id, { fato: { cancelamento: { motivo, novaSaida } } });
  }
  return true;
}

/**
 * Remarcação (aditivo assinado), pela regra pura decidirRemarcacao: sem aceite e a nova saída a até 5 dias → a janela
 * e o texto novos na mesma chave; sem aceite e longe → cancela com o sufixo (o cron refaz no D-5); já aceito →
 * reagendamento: volta a "aceito" com os horários da janela nova e o parceiro confirma ou recusa a nova data.
 */
async function atualizarPedido(admin: Admin, acao: Extract<Acao, { tipo: "atualizar" }>, saida: string, agora: Date): Promise<boolean> {
  // Varredura ampliada: a leitura que falha LANÇA (aoEventoDaEstadia avisa a equipe); nunca "nada a fazer" calado.
  const { data, error: erroPedido } = await admin.from("parceiro_pedidos").select(COLS_AUTO).eq("chave_automacao", acao.chave).maybeSingle();
  if (erroPedido) throw new Error("Não foi possível ler o pedido automático para remarcar.");
  const p = data as unknown as PedidoComChave | null;
  if (!p) return false;
  const decisao = decidirRemarcacao(p.status, saida, hojeEmBrasilia(agora));
  if (decisao === "nada") return false;
  if (decisao === "cancelar_remarcado") return cancelarPorRemarcacao(admin, p, agora, "saida_remarcada", saida);
  const { horarios, aviso: fora } = await horariosDoPedido(admin, p.parceiro_id, acao.janela, agora);
  const descricao = (await textoComServico(admin, p.servico_id, acao.descricao)) + fora;
  const comum = { descricao, horarios_propostos: horarios, janela_inicio: acao.janela.inicio, janela_fim: acao.janela.fim, atualizado_em: agora.toISOString() };
  // Reagendamento: o horário confirmado antes deixa de valer; o valor combinado fica como está.
  const mudanca = decisao === "reagendar" ? { ...comum, status: "aceito", horario_confirmado: null } : comum;
  const { data: ok } = await admin.from("parceiro_pedidos").update(mudanca).eq("id", p.id).eq("status", p.status).select("id");
  if (!ok?.length) return false;
  const janela = { inicio: quandoBrasilia(acao.janela.inicio), fim: quandoBrasilia(acao.janela.fim) };
  if (decisao === "reagendar") {
    await evento(admin, p.id, null, "reagendamento", { janela_inicio: acao.janela.inicio, janela_fim: acao.janela.fim, de: p.status });
    if (p.parceiros) {
      await mensagem(admin, p, p.cliente_id, textoReagendamento(janela));
      await avisar(admin, p.parceiros.user_id, "pedido_auto_atualizado", p.id, { fato: { reagendado: true } });
    }
    return true;
  }
  await evento(admin, p.id, null, "remarcado", { janela_inicio: acao.janela.inicio, janela_fim: acao.janela.fim });
  if (!p.aguardando_dono && p.parceiros) {
    await mensagem(admin, p, p.cliente_id, `A estadia foi remarcada. Nova janela: entre ${janela.inicio} e ${janela.fim}.`);
    await avisar(admin, p.parceiros.user_id, "pedido_auto_atualizado", p.id);
  }
  return true;
}

/**
 * Encerramento: cancela a limpeza e a lavanderia automáticas ainda não aceitas (solicitado/orçado). O reparo apontado
 * na conferência de saída continua: é do imóvel, não da estadia.
 */
async function cancelarAutomaticos(admin: Admin, contratoId: string, agora: Date): Promise<number> {
  const { data, error: erroPedidos } = await admin
    .from("parceiro_pedidos")
    .select(COLS_AUTO)
    .eq("contrato_id", contratoId)
    .eq("origem", "automatico")
    .in("gatilho", ["saida_limpeza", "saida_lavanderia"])
    .in("status", STATUS_NAO_ACEITOS as unknown as string[]);
  if (erroPedidos) throw new Error("Não foi possível ler os pedidos automáticos para cancelar.");
  let n = 0;
  for (const p of (data ?? []) as unknown as PedidoAuto[]) {
    const { data: ok } = await admin.from("parceiro_pedidos").update({ status: "cancelado", atualizado_em: agora.toISOString() }).eq("id", p.id).eq("status", p.status).select("id");
    if (!ok?.length) continue;
    n += 1;
    await evento(admin, p.id, null, "cancelar", { motivo: "contrato_encerrado" });
    if (!p.aguardando_dono && p.parceiros) {
      await mensagem(admin, p, p.cliente_id, "O contrato do imóvel foi encerrado e este pedido foi cancelado.");
      await avisar(admin, p.parceiros.user_id, "pedido_auto_cancelado", p.id, { fato: { cancelamento: { motivo: "contrato_encerrado" } } });
    }
  }
  return n;
}

export interface Resultado {
  criados: number;
  atualizados: number;
  cancelados: number;
  avisos: number;
}

/** Grava o que a regra pura decidiu. */
/** Aviso P2 ao Daniel (sem dado pessoal): a automação de um evento único falhou; a equipe confere à mão. */
async function avisarFalhaAutomacao(admin: Admin, tipo: string, contratoId: string): Promise<void> {
  await admin
    .from("avisos_daniel")
    .insert({
      assunto: `Automação da estadia falhou (${tipo})`,
      corpo: `Os pedidos automáticos de parceiro do contrato ${contratoId} podem não ter sido atualizados ou cancelados. Confira em Admin → Serviços.`,
      prioridade: "P2",
    })
    .then(undefined, () => {});
}

export async function executarAcoes(admin: Admin, ctx: ContextoAutomacao, acoes: Acao[], agora: Date): Promise<Resultado> {
  const r: Resultado = { criados: 0, atualizados: 0, cancelados: 0, avisos: 0 };
  for (const a of acoes) {
    try {
      switch (a.tipo) {
        case "criar":
          if (await criarPedidoAutomatico(admin, { ctx, acao: a, agora })) r.criados += 1;
          break;
        case "atualizar":
          if (await atualizarPedido(admin, a, ctx.saida, agora)) r.atualizados += 1;
          break;
        case "cancelar_automaticos":
          r.cancelados += await cancelarAutomaticos(admin, a.contratoId, agora);
          break;
        case "avisar_dono_sem_vinculo": {
          // E1089: o texto do e-mail fala da SAÍDA; a chave de "uma vez" segue com a última noite gravada (não muda).
          const dados = { imovel: await imovelParaEmail(admin, ctx.propertyId), saida: ctx.saida };
          if (await avisoUmaVez(admin, chaveSaidaSemParceiro(ctx.id, ctx.ownerId, ctx.ultimaNoite), "saida_sem_parceiro", ctx.ownerId, "saida_sem_parceiro", "/parceiros/buscar?categoria=limpeza", dados, ctx.propertyId)) r.avisos += 1;
          break;
        }
        case "avisar_dono_limpeza": {
          // §35: só ao dono (e-mail e sino), uma vez por estadia; o botão leva à página da estadia.
          const dados = { imovel: await imovelParaEmail(admin, ctx.propertyId), saida: ctx.saida };
          if (await avisoUmaVez(admin, chaveAvisoLimpezaDono(ctx.id, ctx.ownerId), "saida_limpeza_dono", ctx.ownerId, "saida_limpeza_dono", HREF_ESTADIA(ctx.id), dados, ctx.propertyId)) r.avisos += 1;
          break;
        }
        case "sugerir_morador": {
          const dados = { imovel: await imovelParaEmail(admin, ctx.propertyId), entrada: ctx.inicio, saida: ctx.saida, momento: a.momento };
          if (await avisoUmaVez(admin, chaveSugestaoMorador(ctx.id, ctx.tenantId, a.momento, a.momento === "saida" ? ctx.ultimaNoite : ctx.inicio), "sugestao_parceiros_morador", ctx.tenantId, "sugestao_parceiros_morador", `${HREF_ESTADIA(ctx.id)}#ajuda-mudanca`, dados, ctx.propertyId))
            r.avisos += 1;
          break;
        }
      }
    } catch (e) {
      console.error("[automação]", a.tipo, e instanceof Error ? e.message : e);
      // Correção do #2261: remarcar e cancelar são de evento único (sem nova tentativa) → a equipe fica sabendo.
      // Criar não avisa: o cron diário tenta de novo e a chave da automação torna a criação idempotente.
      if (a.tipo === "atualizar" || a.tipo === "cancelar_automaticos") await avisarFalhaAutomacao(admin, a.tipo, ctx.id);
    }
  }
  return r;
}

/** Evento da estadia → pedidos. Nunca lança. */
export async function aoEventoDaEstadia(admin: Admin, contratoId: string, ev: Evento, agora = new Date()): Promise<Resultado | null> {
  try {
    const ctx = await contratoDoEvento(admin, contratoId);
    if (!ctx) return null;
    const vinculos = await vinculosDoImovelAdmin(admin, ctx.propertyId);
    return await executarAcoes(admin, ctx, pedidosDoEvento(ev, vinculos, ctx), agora);
  } catch (e) {
    console.error("[automação] evento:", ev.tipo, e instanceof Error ? e.message : e);
    // O evento é único (sem nova tentativa): a equipe fica sabendo para conferir os pedidos do parceiro à mão.
    await avisarFalhaAutomacao(admin, ev.tipo, contratoId);
    return null;
  }
}

/** Conferência de SAÍDA fechada: os itens do dono marcados "precisa de reparo" viram o pedido de manutenção. */
export async function aoFecharConferencia(admin: Admin, conferenciaId: string): Promise<void> {
  try {
    const { data: c } = await admin.from("conferencias").select("id, tipo, contrato_id").eq("id", conferenciaId).maybeSingle();
    if (!c || c.tipo !== "saida") return;
    const { data } = await admin
      .from("conferencia_itens")
      .select("comodo, descricao, foto_path")
      .eq("conferencia_id", conferenciaId)
      .eq("parte", "proprietario")
      .eq("precisa_reparo", true)
      .order("criado_em");
    const linhas = (data ?? []) as { comodo: string; descricao: string; foto_path: string | null }[];
    if (!linhas.length) return;
    // Agrupa por cômodo e descrição (cada foto é uma linha na conferência).
    const itens = new Map<string, ItemReparo>();
    for (const l of linhas) {
      const k = `${l.comodo}\u0000${l.descricao}`;
      const it = itens.get(k) ?? { comodo: l.comodo, descricao: l.descricao, fotos: [] };
      if (l.foto_path) it.fotos.push(l.foto_path);
      itens.set(k, it);
    }
    await aoEventoDaEstadia(admin, c.contrato_id as string, { tipo: "conferencia_saida_fechada", itensReparo: [...itens.values()] });
  } catch (e) {
    console.error("[automação] conferência:", e instanceof Error ? e.message : e);
  }
}

/**
 * Passo diário do cron: saída em até 5 dias (limpeza/lavanderia ou o aviso ao dono), sugestões ao morador em até 7
 * dias da entrada e da saída e o aviso de 24 h sem resposta. A chave de idempotência segura a 2ª rodada. `simular`:
 * só conta.
 */
export async function automacaoDaEstadia(admin: Admin, agora: Date, simular: boolean): Promise<{ automaticos: number; sugestoesMorador: number; semResposta: number }> {
  const hoje = hojeEmBrasilia(agora);
  const dia = (n: number) => new Date(Date.parse(hoje) + n * 86_400_000).toISOString().slice(0, 10);
  const out = { automaticos: 0, sugestoesMorador: 0, semResposta: 0 };
  const { data } = await admin
    .from("contratos")
    .select("id, assinado_proprietario_em, assinado_inquilino_em, contrato_blocos(inicio, fim, status)")
    .eq("status", "ativo")
    .limit(2000);
  for (const c of (data ?? []) as unknown as { id: string; assinado_proprietario_em: string | null; assinado_inquilino_em: string | null; contrato_blocos: Bloco[] | null }[]) {
    if (!c.assinado_proprietario_em || !c.assinado_inquilino_em) continue;
    const blocos = validos(c.contrato_blocos);
    const inicio = datasDaEstadia(blocos)?.entrada;
    // E1089 (coordenador): as réguas contam da SAÍDA — o dia seguinte à última noite gravada.
    const ultimaNoite = datasDaEstadia(blocos)?.fim;
    const saida = ultimaNoite ? saidaPeloFim(ultimaNoite) : "";
    const eventos: Evento[] = [];
    if (saida && saida > hoje && saida <= dia(DIAS_ANTES_LIMPEZA)) eventos.push({ tipo: "saida_em_5_dias" });
    if (inicio && inicio > hoje && inicio <= dia(DIAS_ANTES_SUGESTAO)) eventos.push({ tipo: "entrada_em_7_dias" });
    if (saida && saida > hoje && saida <= dia(DIAS_ANTES_SUGESTAO)) eventos.push({ tipo: "saida_em_7_dias" });
    for (const ev of eventos) {
      if (simular) {
        if (ev.tipo === "saida_em_5_dias") out.automaticos += 1;
        else out.sugestoesMorador += 1;
        continue;
      }
      const r = await aoEventoDaEstadia(admin, c.id, ev, agora);
      if (!r) continue;
      if (ev.tipo === "saida_em_5_dias") out.automaticos += r.criados;
      else out.sugestoesMorador += r.avisos;
    }
  }
  // 24 h sem resposta do parceiro: o dono é avisado uma vez e pode trocar com 1 toque.
  const { data: parados } = await admin
    .from("parceiro_pedidos")
    .select("id, cliente_id, status, enviado_em")
    .eq("origem", "automatico")
    .eq("status", "solicitado")
    .eq("aguardando_dono", false)
    .is("sem_resposta_avisado_em", null)
    .lte("enviado_em", new Date(agora.getTime() - 24 * 3_600_000).toISOString())
    .limit(500);
  for (const p of (parados ?? []) as { id: string; cliente_id: string; status: string; enviado_em: string }[]) {
    if (!semResposta(p.enviado_em, p.status, agora)) continue;
    if (simular) {
      out.semResposta += 1;
      continue;
    }
    const { data: marcou } = await admin.from("parceiro_pedidos").update({ sem_resposta_avisado_em: agora.toISOString() }).eq("id", p.id).is("sem_resposta_avisado_em", null).select("id");
    if (!marcou?.length) continue;
    await evento(admin, p.id, null, "sem_resposta", {});
    await avisar(admin, p.cliente_id, "pedido_auto_sem_resposta", p.id);
    out.semResposta += 1;
  }
  return out;
}
