/*
  #4563, ponto 8 (decisão do Gerente, 12/12): o aceite DEPOIS da 0390 sem a cópia dos valores do aceite. PURO.

  A 0390 guarda, no aceite da candidatura sem proposta, a cópia dos valores do anúncio (valores_do_aceite). Um aceite
  anterior à 0390 não tem cópia por natureza e segue o caminho de antes (os valores do anúncio). Um aceite POSTERIOR sem
  cópia é o caso raro: não regista contrato, a tela pede ao proprietário que aceite a candidatura outra vez e cria-se um
  alerta no admin com o erro registado.

  A separação é pelo momento do aceite (leads.accepted_at) comparado com a MARCA abaixo. Momento ausente ou ilegível =
  posterior: fecha-se a porta, nunca se abre.
*/

/**
 * A hora em que a migração 0390 ficou aplicada e registada em produção: a linha "0390: aplicada e registrada" do job
 * "producao" da Action "Aplicar migrações em produção" (run 48918424292, depois da fusão do #4563). Constante única.
 */
export const MARCA_0390_EM_PRODUCAO = "2026-12-12T02:20:45.087Z";

/** O aceite é posterior à marca da 0390? Sem momento, momento ilegível ou na própria marca: sim (fecha a porta). */
export function aceiteDepoisDaMarca(aceitoEm: unknown): boolean {
  const t = typeof aceitoEm === "string" && aceitoEm.trim() ? Date.parse(aceitoEm) : Number.NaN;
  if (!Number.isFinite(t)) return true;
  return t >= Date.parse(MARCA_0390_EM_PRODUCAO);
}

/** PROPOSTA DE TEXTO. O que a tela do fecho mostra ao proprietário. */
export const MSG_ACEITE_SEM_COPIA =
  "Os valores do aceite desta candidatura não ficaram guardados, por isso o contrato não foi gerado. Aceite a candidatura outra vez em Interessados para continuar.";

/** O assunto do alerta no admin (avisos_daniel). */
export const ASSUNTO_ALERTA_ACEITE_SEM_COPIA = "Aceite sem a cópia dos valores (contrato não registado)";

/** O corpo do alerta: a candidatura, o momento do aceite e o erro registado (sem dados pessoais). */
export function corpoDoAlertaAceiteSemCopia(leadId: string, aceitoEm: string | null | undefined, erro: string, desfeito: boolean): string {
  const momento = aceitoEm === undefined ? "ilegível" : aceitoEm === null ? "ausente" : aceitoEm;
  const desfecho = desfeito
    ? "A candidatura voltou a esperar a decisão do proprietário, que é convidado a aceitá-la outra vez."
    : "A candidatura NÃO foi desfeita (momento do aceite ilegível, contrato já existente ou falha ao desfazer): conferir à mão.";
  return `A candidatura ${leadId} foi aceite depois da 0390 (marca ${MARCA_0390_EM_PRODUCAO}) sem a cópia dos valores do aceite. Momento do aceite: ${momento}. Erro: ${erro}. O contrato não foi registado. ${desfecho}`.slice(0, 1000);
}
