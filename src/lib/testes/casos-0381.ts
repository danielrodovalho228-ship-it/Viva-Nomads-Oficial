/*
  E1289 / 0381 (ESPEC-E1289-v3, trava X2): UMA só tabela de casos para as duas funções da 0381 — a encerrar_contrato
  refeita (sem as duas assinaturas devolve 'nao_assinado' e não mexe em nada) e a nova cancelar_contrato_pela_equipe.
  A mesma lista corre na prova executada da 0381 (tests/e2e/fixtures/prova-0381.ts, no Postgres de verdade) e nos gémeos
  JS do banco falso (src/lib/testes/banco-falso.ts, pelo teste e1289-gemeos-0381). A saída esperada fica escrita uma vez:
  um caso que dê uma coisa no SQL e outra no JS deixa a trava vermelha.
*/

/** O motivo do evento e do pedido quando a equipe cancela (frase do coordenador, ORDEM-DUET-1646). */
export const MOTIVO_CANCELADO_PELA_EQUIPE = "cancelado pela equipe antes das assinaturas";
/** O motivo do gatilho da 0380 (o contrato saiu de ativo por outro caminho com um pedido aberto). */
export const MOTIVO_OUTRO_CAMINHO = "o contrato foi encerrado por outro caminho";

export type Assinaturas = "duas" | "so_dono" | "so_morador" | "nenhuma";
export type Dinheiro = "pagamento" | "pagamento_anulado" | "acerto" | "taxa_paga" | "taxa_pendente" | "taxa_vencida" | "taxa_paga_de_outra_proposta";
/** O pedido do caso: passado à função, ou "aberto_no_contrato" (existe, aberto, mas a função corre sem pedido). */
export type PedidoDoCaso = "aberto" | "em_conducao" | "concluido" | "de_outro_contrato" | "aberto_no_contrato";

export type Caso0381 = {
  nome: string;
  funcao: "encerrar" | "cancelar";
  assinaturas: Assinaturas;
  status?: string;
  dinheiro?: Dinheiro;
  pedido?: PedidoDoCaso;
  /** O contrato não existe (a função recebe um id que não está na tabela). */
  semContrato?: true;
  esperado: {
    resposta: string;
    contrato: string | null;
    canceladoPor: string | null;
    pedido: string | null;
    pedidoMotivo: string | null;
    /** Os tipos de evento do contrato depois da chamada, por ordem alfabética. */
    eventos: string[];
  };
};

const nada = (status = "ativo", pedido: string | null = null) => ({ contrato: status, canceladoPor: null, pedido, pedidoMotivo: null, eventos: [] as string[] });
const cancelado = (pedido: string | null, pedidoMotivo: string | null, eventos = ["contrato_cancelado"]) => ({
  resposta: "cancelado",
  contrato: "cancelado",
  canceladoPor: "admin",
  pedido,
  pedidoMotivo,
  eventos,
});

export const CASOS_0381: Caso0381[] = [
  // ── encerrar_contrato (0380 + a guarda das assinaturas) ──
  { nome: "encerrar: nenhuma assinatura, pedido aberto", funcao: "encerrar", assinaturas: "nenhuma", pedido: "aberto", esperado: { resposta: "nao_assinado", ...nada("ativo", "aberto") } },
  { nome: "encerrar: só o dono assinou, sem pedido", funcao: "encerrar", assinaturas: "so_dono", esperado: { resposta: "nao_assinado", ...nada() } },
  { nome: "encerrar: só o morador assinou, pedido em condução", funcao: "encerrar", assinaturas: "so_morador", pedido: "em_conducao", esperado: { resposta: "nao_assinado", ...nada("ativo", "em_conducao") } },
  { nome: "encerrar: as duas assinaturas, pedido aberto", funcao: "encerrar", assinaturas: "duas", pedido: "aberto", esperado: { resposta: "encerrado", contrato: "encerrado_em_acerto", canceladoPor: null, pedido: "concluido", pedidoMotivo: null, eventos: [] } },
  { nome: "encerrar: as duas assinaturas, sem pedido", funcao: "encerrar", assinaturas: "duas", esperado: { resposta: "encerrado", ...nada("encerrado_em_acerto") } },
  {
    nome: "encerrar: não assinado e já cancelado, pedido aberto (o 'não ativo' vem antes)",
    funcao: "encerrar",
    assinaturas: "nenhuma",
    status: "cancelado",
    pedido: "aberto",
    esperado: { resposta: "sem_efeito", contrato: "cancelado", canceladoPor: null, pedido: "sem_efeito", pedidoMotivo: "o contrato já não estava ativo: cancelado", eventos: ["encerramento_sem_efeito"] },
  },
  { nome: "encerrar: não assinado, pedido já concluído", funcao: "encerrar", assinaturas: "nenhuma", pedido: "concluido", esperado: { resposta: "ja_resolvido", ...nada("ativo", "concluido") } },

  // ── cancelar_contrato_pela_equipe ──
  { nome: "cancelar: nenhuma assinatura, sem dinheiro, pedido aberto", funcao: "cancelar", assinaturas: "nenhuma", pedido: "aberto", esperado: cancelado("concluido", MOTIVO_CANCELADO_PELA_EQUIPE) },
  { nome: "cancelar: só o dono assinou, sem pedido", funcao: "cancelar", assinaturas: "so_dono", esperado: cancelado(null, null) },
  { nome: "cancelar: só o morador assinou, pedido em condução", funcao: "cancelar", assinaturas: "so_morador", pedido: "em_conducao", esperado: cancelado("concluido", MOTIVO_CANCELADO_PELA_EQUIPE) },
  { nome: "cancelar: um pagamento não anulado", funcao: "cancelar", assinaturas: "nenhuma", dinheiro: "pagamento", pedido: "aberto", esperado: { resposta: "com_dinheiro", ...nada("ativo", "aberto") } },
  { nome: "cancelar: um acerto de caução", funcao: "cancelar", assinaturas: "nenhuma", dinheiro: "acerto", esperado: { resposta: "com_dinheiro", ...nada() } },
  { nome: "cancelar: a taxa de serviço paga", funcao: "cancelar", assinaturas: "so_dono", dinheiro: "taxa_paga", esperado: { resposta: "com_dinheiro", ...nada() } },
  { nome: "cancelar: o pagamento anulado não conta", funcao: "cancelar", assinaturas: "nenhuma", dinheiro: "pagamento_anulado", esperado: cancelado(null, null) },
  { nome: "cancelar: a taxa pendente não conta", funcao: "cancelar", assinaturas: "nenhuma", dinheiro: "taxa_pendente", esperado: cancelado(null, null) },
  { nome: "cancelar: a taxa vencida não conta", funcao: "cancelar", assinaturas: "nenhuma", dinheiro: "taxa_vencida", esperado: cancelado(null, null) },
  { nome: "cancelar: a taxa paga de outra proposta não conta", funcao: "cancelar", assinaturas: "nenhuma", dinheiro: "taxa_paga_de_outra_proposta", esperado: cancelado(null, null) },
  { nome: "cancelar: as duas assinaturas", funcao: "cancelar", assinaturas: "duas", pedido: "aberto", esperado: { resposta: "assinado", ...nada("ativo", "aberto") } },
  { nome: "cancelar: o contrato já não está ativo", funcao: "cancelar", assinaturas: "nenhuma", status: "encerrado_sem_renovacao", esperado: { resposta: "nao_ativo", ...nada("encerrado_sem_renovacao") } },
  { nome: "cancelar: o pedido é de outro contrato", funcao: "cancelar", assinaturas: "nenhuma", pedido: "de_outro_contrato", esperado: { resposta: "nao_encontrado", ...nada("ativo", "aberto") } },
  { nome: "cancelar: o pedido já está concluído", funcao: "cancelar", assinaturas: "nenhuma", pedido: "concluido", esperado: { resposta: "ja_resolvido", ...nada("ativo", "concluido") } },
  { nome: "cancelar: o contrato não existe", funcao: "cancelar", assinaturas: "nenhuma", semContrato: true, esperado: { resposta: "nao_encontrado", contrato: null, canceladoPor: null, pedido: null, pedidoMotivo: null, eventos: [] } },
  {
    nome: "cancelar: sem pedido, com um pedido aberto no contrato (o gatilho da 0380 fecha-o)",
    funcao: "cancelar",
    assinaturas: "nenhuma",
    pedido: "aberto_no_contrato",
    esperado: cancelado("sem_efeito", MOTIVO_OUTRO_CAMINHO, ["contrato_cancelado", "encerramento_sem_efeito"]),
  },
];
