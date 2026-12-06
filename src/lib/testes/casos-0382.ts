/*
  E1289 / 0382 (ESPEC-E1289-v4, secção 8, acréscimo T; ORDEM-DUET-1674): UMA só tabela de casos para a função
  cancelar_taxa_de_cancelado — a decisão do Daniel: não se cobra a taxa do contrato cancelado sem as duas assinaturas, e a
  cobrança em aberto (pendente ou vencida) cancela-se, numa escrita só, que não se repete; a taxa paga nunca é tocada.
  A mesma lista corre na prova executada da 0382 (tests/e2e/fixtures/prova-0382.ts, no Postgres de verdade) e no gémeo JS
  do banco falso (src/lib/testes/banco-falso.ts, pelo teste e1289-gemeos-0382). A saída esperada fica escrita uma vez:
  um caso que dê uma coisa no SQL e outra no JS deixa a trava vermelha.
*/

export type Taxa0382 = "pendente" | "vencido" | "pago" | "cancelado" | "nenhuma" | "pendente_de_outra_proposta";
export type Caso0382 = {
  nome: string;
  /** O estado do contrato; "nenhum" = o id passado não existe. */
  contrato: "cancelado" | "ativo" | "encerrado_em_acerto" | "nenhum";
  assinaturas: "duas" | "so_dono" | "so_morador" | "nenhuma";
  taxa: Taxa0382;
  /** A origem passada à função (por omissão, "equipe"). */
  origem?: "equipe" | "rotina" | "central";
  esperado: {
    resposta: string;
    /** O status da linha da taxa depois da chamada (null = não há linha). */
    taxa: string | null;
    /** De onde a taxa saiu (cancelada_de), quando foi cancelada AGORA; null nos outros casos. */
    de: string | null;
    /** Quantos eventos taxa_cancelada o contrato tem depois da chamada. */
    eventos: number;
  };
};

const nada = (resposta: string, taxa: string | null) => ({ resposta, taxa, de: null, eventos: 0 });

export const CASOS_0382: Caso0382[] = [
  { nome: "T1 — cancelado sem nenhuma assinatura, taxa pendente: cancela", contrato: "cancelado", assinaturas: "nenhuma", taxa: "pendente", esperado: { resposta: "cancelada", taxa: "cancelado", de: "pendente", eventos: 1 } },
  { nome: "T1 — cancelado só com a do dono, taxa vencida: cancela", contrato: "cancelado", assinaturas: "so_dono", taxa: "vencido", origem: "rotina", esperado: { resposta: "cancelada", taxa: "cancelado", de: "vencido", eventos: 1 } },
  { nome: "T1 — cancelado só com a do morador, taxa pendente, pela Central: cancela", contrato: "cancelado", assinaturas: "so_morador", taxa: "pendente", origem: "central", esperado: { resposta: "cancelada", taxa: "cancelado", de: "pendente", eventos: 1 } },
  { nome: "T2 — taxa paga: nunca é tocada", contrato: "cancelado", assinaturas: "nenhuma", taxa: "pago", esperado: nada("paga", "pago") },
  { nome: "T1 — taxa já cancelada: não escreve outra vez", contrato: "cancelado", assinaturas: "nenhuma", taxa: "cancelado", esperado: nada("ja_cancelada", "cancelado") },
  { nome: "T4 — sem taxa: nada", contrato: "cancelado", assinaturas: "nenhuma", taxa: "nenhuma", esperado: nada("sem_taxa", null) },
  { nome: "T4 — a taxa pendente é de outra proposta: não é tocada", contrato: "cancelado", assinaturas: "nenhuma", taxa: "pendente_de_outra_proposta", esperado: nada("sem_taxa", "pendente") },
  { nome: "T4 — cancelado COM as duas assinaturas: fora da decisão, nada", contrato: "cancelado", assinaturas: "duas", taxa: "pendente", esperado: nada("assinado", "pendente") },
  { nome: "T4 — contrato ativo: nada", contrato: "ativo", assinaturas: "nenhuma", taxa: "pendente", esperado: nada("nao_cancelado", "pendente") },
  { nome: "T4 — contrato encerrado: nada", contrato: "encerrado_em_acerto", assinaturas: "duas", taxa: "vencido", esperado: nada("nao_cancelado", "vencido") },
  { nome: "T4 — o contrato não existe", contrato: "nenhum", assinaturas: "nenhuma", taxa: "nenhuma", esperado: nada("nao_encontrado", null) },
];
