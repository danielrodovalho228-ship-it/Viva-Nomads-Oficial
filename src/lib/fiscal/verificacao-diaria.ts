import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { emitirDoPagamentoComRegistro, pagamentosConfirmadosSemDocumento } from "@/lib/fiscal/emitir";

/*
  E1460 fatia 1 — a verificação diária dos documentos (ordem de construção do documento fiscal, classe B). Cada pagamento
  confirmado tem o seu documento (recibo de aluguel ou comprovante da caução), gerado no servidor depois da resposta da
  confirmação (contratos-actions.ts, confirmarPagamento). A confirmação é o pedido: grava-se numa só escrita e a geração
  nunca a desfaz. Esta verificação apanha os confirmados há mais de 1 hora sem documento, tenta outra vez e, se algum
  continuar sem documento, FALHA (cadeado 1). A falha de cada tentativa fica na fila "Documentos com falha" do admin.
*/

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

/** Quanto tempo a geração depois da resposta tem antes de a verificação a contar como em falta. */
export const JANELA_DO_DOCUMENTO_MS = 60 * 60 * 1000;
/** Quantos pagamentos uma rodada tenta (os mais antigos primeiro; o resto fica para a do dia seguinte e conta como falha). */
export const LIMITE_DA_VERIFICACAO = 200;

export interface ResultadoDaVerificacao {
  ok: boolean;
  encontrados: number;
  emitidos: number;
  semDocumento: number;
  /** Pista 3: havia mais em falta do que o limite da rodada; o resto fica para o dia seguinte e conta como falha. */
  foraDaRonda?: boolean;
  erro?: string;
}

type Emitir = (pagamentoId: string) => Promise<{ ok: boolean }>;

export async function verificarDocumentosDosPagamentos(admin: Admin, agora = new Date(), emitir: Emitir = emitirDoPagamentoComRegistro): Promise<ResultadoDaVerificacao> {
  const confirmadosAte = new Date(agora.getTime() - JANELA_DO_DOCUMENTO_MS).toISOString();
  let ids: string[];
  try {
    // Pista 3: lê um a mais que o limite. Sem isso, com 201 em falta e os 200 da rodada gerados, a verificação passava e
    // o 201.º ficava sem documento com o cadeado verde.
    ids = await pagamentosConfirmadosSemDocumento(admin, LIMITE_DA_VERIFICACAO + 1, { confirmadosAte });
  } catch (e) {
    // Leitura que falha nunca passa: sem saber, não se diz que está tudo feito.
    return { ok: false, encontrados: 0, emitidos: 0, semDocumento: 0, erro: e instanceof Error ? e.message : "leitura falhou" };
  }
  const foraDaRonda = ids.length > LIMITE_DA_VERIFICACAO;
  ids = ids.slice(0, LIMITE_DA_VERIFICACAO);
  let emitidos = 0;
  for (const id of ids) {
    const r = await emitir(id).catch(() => ({ ok: false }));
    if (r.ok) emitidos++;
  }
  const semDocumento = ids.length - emitidos;
  return { ok: semDocumento === 0 && !foraDaRonda, encontrados: ids.length, emitidos, semDocumento, ...(foraDaRonda ? { foraDaRonda } : {}) };
}
