/**
 * E1161 — a dica do interruptor "Avisos por e-mail" (Conta › Notificações), dita pela mesma regra que o notify() aplica
 * (emailTemInterruptor, matriz-notificacoes.ts). Texto aprovado pelo coordenador na ORDEM-DUET-1738.
 * NOMES_DA_DICA liga cada nome da dica a eventos de exemplo da matriz: a trava (e1161-regra.test.ts) prova que os nomes
 * desligáveis têm interruptor e que os de "chegam sempre" não têm — o ecrã e a matriz dizem o mesmo.
 */
export const DICA_EMAIL =
  "Mensagens, perguntas de interessados, lembretes e atualizações dos seus pedidos. Decisões, contrato, pagamentos e avisos de segurança chegam sempre por e-mail. Ligado por padrão. Os avisos no app sempre aparecem.";

export const NOMES_DA_DICA = {
  desligaveis: {
    Mensagens: ["new_message", "chamado_respondido"],
    "perguntas de interessados": ["new_lead"],
    lembretes: ["checkin_lembrete", "visita_vespera"],
    "atualizações dos seus pedidos": ["pedido_confirmado", "pedido_encerrado", "pedido_moderado"],
  },
  sempre: {
    Decisões: ["candidatura_nova", "proposta_recebida", "manutencao_nova", "candidatura_aceita"],
    contrato: ["contrato_cancelado", "contract_status", "estadia_remarcada", "estadia_encerramento_pedido"],
    pagamentos: ["parcela_lembrete", "caucao_devolucao_devida"],
    "avisos de segurança": ["emergencia_chegada", "verification_ready"],
  },
} as const satisfies { desligaveis: Record<string, readonly string[]>; sempre: Record<string, readonly string[]> };
