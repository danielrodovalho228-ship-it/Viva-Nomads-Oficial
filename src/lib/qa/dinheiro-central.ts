import "server-only";
import { MSG_QA_SEM_DINHEIRO } from "./observador-regras";
import { recusaContaQa } from "./conta-qa";

/*
  E1246 REABERTO (ORDEM-DUET 1471) — a guarda das decisões de DINHEIRO da Central (anularRegistroPelaCentral e
  decidirDevolucaoPelaCentral), logo depois do ehAdmin: a conta de QA — qa_admin, qa_leitor, ou a conta que entrou pela
  porta de QA (qa_entradas) — é recusada sempre, com a mensagem literal. A leitura das três marcas vive numa função só
  (conta-qa.ts, recusaContaQa), a mesma do encerramento (E1275). Falha fechada: sem conseguir ler, recusa.
*/
export { MSG_QA_SEM_DINHEIRO };

export async function recusaQaNoDinheiro(userId: string | null | undefined): Promise<string | null> {
  return recusaContaQa(userId, MSG_QA_SEM_DINHEIRO);
}
