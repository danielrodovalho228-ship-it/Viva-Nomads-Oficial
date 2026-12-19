/*
  Texto de cada evento de notificação (assunto, frase, imagem, botão e destino) — PURO,
  sem imports "@/…", para teste unitário. Ordem d250ea2f, item 2.
*/
import { PRAZO_RESPOSTA_PARCERIA } from "../parceiros/regras.ts";
import { TEXTOS_LEMBRETE_RASCUNHO } from "../lembretes/lembrete-rascunho.ts";
import { AVISO_EXPIRACAO_DIAS } from "../vistoria/laudo.ts";
import { corpoVistoria, type EventoVistoria } from "../vistoria/corpo-email.ts";
import { ASSUNTO_SEM_AVALIADOR } from "../vistoria/rotulos-do-pedido.ts";
import { corpoDoAvisoDaFila } from "../vistoria/rotulos-da-fila.ts";
import { TEXTOS_SEM_TAXA } from "../fechamento/contratos-sem-taxa.ts";

/**
 * E1158 (21; ORDEM-DUET-659): o corpo de cada e-mail da avaliação está escrito UMA vez, em vistoria/corpo-email.ts. O
 * modelo desta matriz (o e-mail que sai sem os fatos do pedido) é esse mesmo corpo com o imóvel em falta — antes era
 * uma segunda redação, escrita à mão aqui, e as duas já divergiam.
 */
const semFatos = (ev: EventoVistoria) => corpoVistoria(ev, { imovel: null }).body;
/** Eventos que disparam notificação no funil (sem isso o funil vaza). */
export type NotificationEvent =
  | "new_lead" // proprietário recebe um interessado
  | "new_message" // nova mensagem no chat (proprietário OU inquilino)
  | "application_received" // candidatura recebida
  | "candidatura_aceita" // proprietário aceitou a candidatura → inquilino
  | "saved_search_match" // alerta de busca salva do inquilino
  | "verification_ready" // laudo CAF pronto
  | "contract_status" // status do contrato
  | "contrato_sem_taxa" // E1205: contrato com proposta e sem a taxa reservada há 30 min → proprietário
  | "contrato_assinar_antes_entrada" // E1283: 24 h antes da entrada, o contrato ainda sem a assinatura desta parte → a parte em falta
  | "contrato_cancelado" // E1283: a entrada passou sem as duas assinaturas e a rotina cancelou o contrato → as duas partes
  | "subscription_status" // status da assinatura
  // Pedido de Moradia (Fase 4)
  | "pedido_novo_cidade" // (legado) novo pedido na cidade → proprietários
  | "pedido_compativel" // pedido compatível com um imóvel do dono → proprietário
  | "pedido_resumo" // resumo diário dos pedidos compatíveis além do limite → proprietário
  | "pedido_imovel_novo" // imóvel compatível publicado depois → inquilino
  | "resumo_semanal" // E375-B: resumo da semana (novos para o pedido/busca e favoritos que baixaram de valor) → morador
  | "pedido_resposta" // proprietário respondeu → inquilino
  | "pedido_aceito" // inquilino aceitou para conversa → proprietário
  | "pedido_expirando" // pedido expira em 3 dias → inquilino
  | "pedido_moderado" // pedido ocultado pela moderação → inquilino
  | "pedido_confirmado" // E402: o morador publicou ou editou o pedido de moradia → confirmação ao próprio morador
  | "pedido_confirmar_telefone" // chave SMS_ATIVO ligada: 7 dias para confirmar o telefone → inquilino (Prompt 30)
  | "pedido_encerrado" // o inquilino excluiu o pedido que você respondeu → proprietário (Prompt 30)
  // Verificação do documento do imóvel (anti-fraude) → proprietário
  | "documento_aprovado"
  | "documento_recusado"
  | "documento_recebido" // novo documento na fila → admin
  // Checklist de qualificação revisado pela equipe → proprietário
  | "checklist_aprovado"
  | "checklist_recusado"
  // Atendimento (chamados) — assunto específico vem em `subject` (com o número)
  | "chamado_aberto" // → quem abriu
  | "chamado_respondido" // → quem abriu
  | "chamado_resolvido" // → quem abriu (com a nota de 1 a 5)
  | "chamado_equipe" // P1/P2, aprovação, prazo em risco → admins
  // Prompt 44 (item 3): alertas operacionais por push, só para admins com "receber alertas operacionais".
  | "alerta_backup_falhou" // a cópia noturna (Resiliência 2) falhou → admins
  | "alerta_email_falhou" // o envio de e-mail falhou (Resend) → admins
  | "alerta_codigo_comprimento" // E1287: o código de acesso saiu com o comprimento errado → admins
  | "alerta_ocupacao_busca" // E1298: a leitura da ocupação da busca falhou → admins (só push + central)
  | "alerta_vitrine_teste" // ORDEM-2045: a leitura das contas de teste falhou; a vitrine fica só com os exemplos → admins (só push + central)
  | "alerta_vigia_sem_chave" // ORDEM-2054: a vigia da suíte falhou em produção sem o GITHUB_WATCHDOG_TOKEN → admins (só push + central)
  | "alerta_vigia_validade" // ORDEM-2055: o GITHUB_WATCHDOG_TOKEN está perto de expirar → admins (só push + central)
  | "manutencao_nova" // inquilino abriu manutenção → proprietário
  | "manutencao_atrasada" // prazo da manutenção vencido → proprietário
  | "manutencao_atualizada" // status da ordem mudou → a outra parte
  | "manutencao_mensagem" // nova mensagem dentro da ordem → a outra parte
  // Prompt 59: prazo de solução da manutenção e padrão mínimo de conforto
  | "manutencao_prazo" // resolver até / prazo perto / vencido / reaberta → proprietário (e o morador sabe do aviso)
  | "conforto_prazo" // confirme o padrão mínimo até [data] / anúncio saiu da busca → proprietário
  | "nivel_prova_celular" // FOTO-NA-HORA-B: link de uso único para fotografar o item do nível pelo celular → dono
  | "nivel_prova_vencida" // FOTO-NA-HORA-B: prova anterior à regra venceu sem foto da câmera; o item deixou de contar → dono
  | "conforto_pendencia" // item do padrão mínimo que não confere (e o que aconteceu com ele) → as partes
  | "checkin_lembrete" // entrada em 2 dias / amanhã → proprietário e inquilino
  | "emergencia_chegada" // E664: o morador chegou e pediu para falar agora → proprietário (urgente, sem contato)
  // Automações por data (cron /api/cron/automacoes, ordem d250ea2f item 5)
  | "anuncio_incompleto" // rascunho parado há 24 h → proprietário (E1486 peça 3: o lembrete único, botão para o passo exato)
  | "verificacao_parada" // Prompt 50: verificação iniciada e não concluída em 24 h → a pessoa (causa da última tentativa)
  | "parceiro_sem_resposta" // Prompt 50 / E791: solicitação de parceiro sem resposta no prazo da parceria (PRAZO_RESPOSTA_PARCERIA) → equipe
  | "chamado_fora_promessa" // Prompt 50: chamado sem 1ª resposta de uma pessoa em 24 h → equipe
  | "verificacao_analise_humana" // Prompt 50: 2ª reprovação automática da verificação → equipe (fila de documentos)
  | "saida_lembrete" // saída em 3 dias → proprietário e inquilino
  | "avaliacao_pedido" // 1 dia após a saída → proprietário e inquilino
  | "bloco_inicio_lembrete" // E205-B2: bloco renovado (2 em diante) começa em até 3 dias sem pagamento registrado → morador
  | "renovacao_aviso" // 15 dias antes do fim do bloco → proprietário e inquilino
  // Propostas (prompt 17)
  | "proposta_recebida" // proposta ou contraproposta nova → a outra parte
  | "proposta_respondida" // proposta aceita ou recusada → a outra parte
  | "proposta_vencendo" // 24 h antes de vencer → quem tem de responder (prompt 27, cron de automações)
  // Visitas (prompt 23): vídeo e presencial, sempre pela plataforma
  | "visita_pedida" // morador pediu → proprietário
  | "visita_pedida_morador" // E424: morador pediu → cópia ao próprio morador (horários e próximos passos)
  | "visita_confirmada" // horário confirmado → a outra parte
  | "visita_remarcada" // proprietário propôs outro horário → morador
  | "visita_cancelada" // cancelada ou recusada (com motivo) → a outra parte
  | "visita_expirada" // E205-B: todos os horários passaram sem confirmação → o pedido vira "cancelado" (motivo "expirou") → as duas partes
  | "visita_vespera" // E205-B: ~24 h antes da visita confirmada (ou na hora, se confirmada com menos de 24 h) → as duas partes
  | "proposta_aceita" // E205-B: aceite → dono ("Preparar o contrato") e morador (linha do tempo)
  | "proposta_recusada" // E205-B: recusa → a outra parte (motivo, quando houver)
  | "boas_vindas" // E205-B: uma vez, na primeira entrada (tela de intenção) → a própria pessoa
  // Candidatura e contrato (prompt 23): nunca e-mail de "recusada"
  | "anuncio_compartilhar" // contrato assinado pelas duas partes → proprietário: o cartão do anúncio para compartilhar (push)
  | "candidatura_nova" // candidatura recebida → proprietário (contrato pronto/assinado: contract_status, prompt 24)
  // Parceiros (prompt 31a)
  | "parceria_recebida" // pedido de parceria recebido → quem pediu
  | "parceria_recusada" // pedido de parceria recusado (com o motivo) → quem pediu
  | "parceria_convite" // a equipe abriu o pedido pela pessoa (suporte) → a pessoa completa e confirma
  | "parceria_equipe" // pedido novo, novo link pedido → admins
  // Contratação de parceiros (Prompt 31b)
  | "parceiro_pedido_novo" // pedido de orçamento novo → parceiro
  | "parceiro_orcamento_recebido" // o parceiro orçou → cliente
  | "parceiro_pedido_recusado" // L2-B item 17: o parceiro recusou → cliente (motivo + pedir a outro parceiro)
  | "parceiro_orcamento_aceito" // o cliente aceitou → parceiro
  | "parceiro_horario_confirmado" // horário confirmado → as duas partes
  | "parceiro_lembrete" // lembrete do dia anterior → as duas partes
  | "parceiro_entrega_feita" // o parceiro marcou a entrega → cliente
  | "parceiro_conclusao_pendente" // entrega há 7 dias sem confirmação → cliente (nada conclui sozinho)
  | "parceiro_avaliacao" // serviço concluído → as duas partes avaliam
  // Página da estadia (Prompt 32)
  | "estadia_instrucoes_liberadas" // D-7, com o contrato assinado e o 1º pagamento → morador
  | "estadia_convite_ocupante" // 61-B: o morador convidou quem vai morar junto → o convidado (só leitura)
  | "estadia_instrucoes_pendentes" // D-10 sem instruções de chegada → proprietário
  | "jornada_confirmacao" // E663: contrato assinado pelas duas partes → morador (pede os documentos pela plataforma)
  | "jornada_d7" // E759: 7 dias antes da entrada → morador (instruções de chegada na página da estadia)
  | "jornada_chegada" // E663: dia da entrada → as duas partes
  | "jornada_semana_saida" // E663: uma semana antes da saída → as duas partes
  | "jornada_meio_estadia" // E663: meio de estadia longa (60+ dias) → morador (tudo certo? algo quebrou? avaliação parcial)
  | "estadia_aditivo_proposto" // proposta de alteração → a outra parte (7 dias para responder)
  | "estadia_aditivo_respondido" // aceita (assinar) ou recusada → quem propôs
  | "estadia_remarcada" // aditivo assinado pelas duas partes: blocos e datas mudaram → as duas partes
  | "estadia_encerramento_pedido" // pedido de encerramento → a outra parte (a Viva conduz)
  | "estadia_encerramento_equipe" // pedido de encerramento novo → admins
  | "parcela_lembrete" // E1247 passo 2: lembrete da parcela mensal (5 e 3 dias antes) → morador; ref = a parcela
  | "parcela_registrada" // E1247 passo 2: o morador registrou o pagamento da parcela → proprietário; ref = a parcela
  | "pre_aceite_prazo" // E1247 passo 2, PR 2: o lembrete de 24 h e 6 h da pré-aceitação → os dois; ref = a proposta
  | "pre_aceite_expirou" // E1247 passo 2, PR 2: a janela terminou e a candidatura volta ao dono → os dois; ref = a proposta
  | "pre_aceite_perdeu_vez" // E1247 passo 2, PR 2: outra pessoa concluiu o contrato antes → os dois; ref = a proposta
  | "pre_aceite_encerrado" // E1247 passo 2, PR 2: a 3.ª expiração encerrou a candidatura → os dois; ref = a proposta
  | "caucao_devolucao_registrada" // E1248: o dono registrou a devolução da caução → morador (5 dias para responder); ref = o contrato
  | "caucao_devolucao_lembrete" // E1248: as últimas 24 horas para responder → morador (crítico); ref = o contrato
  | "caucao_devolucao_contestada" // E1248: o morador contestou, com o motivo → dono; ref = o contrato
  | "caucao_devolucao_sem_resposta" // E1248: confirmada por falta de resposta → os dois; ref = o contrato
  | "caucao_devolucao_devida" // E1247 passo 2, PR 3: a liberação integral (regime dos itens) → os dois; ref = o contrato
  | "caucao_devolucao_atrasada" // E1247 passo 2, PR 3: a devolução passou do dia 30 → dono (crítico); ref = o contrato
  | "caucao_parecer_pedido" // E1261 PR 1, aviso 1: a saída confirmada, no regime dos itens → dono; ref = o contrato
  | "caucao_parecer_lembrete" // E1261 PR 1, aviso 2: as últimas 24 horas do parecer → dono (crítico); ref = o contrato
  | "caucao_descontos_pedidos" // E1261 PR 1, aviso 5: o parecer com desconto → morador (os 5 dias contam dele); ref = o contrato
  | "caucao_resposta_lembrete" // E1261 PR 2, aviso 6: as últimas 24 horas da resposta → morador (crítico); ref = o contrato
  | "caucao_respostas_do_morador" // E1261 PR 2, aviso 7: o morador enviou as respostas → dono; ref = o contrato
  | "caucao_descontos_valendo" // E1261 PR 2, aviso 8: o fim da janela sem envio → os dois; ref = o contrato
  | "caucao_desconto_retirado" // E1261 PR 2, aviso 15: o dono retirou um desconto → morador; ref = o contrato
  | "caucao_proposta_acordo" // E1261 PR 3, aviso 9: uma proposta de acordo → a outra parte; ref = o contrato
  | "caucao_acordo_registrado" // E1261 PR 3, aviso 10: o acordo aceito → os dois; ref = o contrato
  | "caucao_proposta_recusada" // E1261 PR 3, aviso 11: a proposta recusada (com contraproposta) → quem propôs; ref = o contrato
  | "caucao_resultado_registrado" // E1261 PR 3, aviso 12: o resultado externo registrado → a outra parte; ref = o contrato
  | "caucao_proposta_sem_efeito" // E1261 PR 3, lote 35: a retirada subiu o piso acima da proposta aberta → os dois; ref = o contrato
  | "caucao_arquivamento_aviso" // E1261 PR 3, aviso 13: 83 dias sem movimento na disputa → os dois; ref = o contrato
  | "caucao_disputa_arquivada" // E1261 PR 3, aviso 14: a disputa arquivada aos 90 dias → os dois; ref = o contrato
  | "caucao_devolucao_decidida" // E1248: a Central decidiu a contestação → os dois; ref = o contrato
  | "caucao_comprovante_pedido" // E1248: a equipe pede o comprovante da devolução → dono; ref = o contrato
  | "caucao_comprovante_lembrete" // E1248: as últimas 24 horas para anexar o comprovante → dono (crítico); ref = o contrato
  // Viva rodando automático (Prompt 38)
  | "vinculo_parceiro_convite" // o dono convidou o parceiro como fixo do imóvel → parceiro
  | "vinculo_parceiro_resposta" // o parceiro aceitou ou recusou o convite → dono
  | "foto_perfil_removida" // FOTO-PERFIL-B: a equipe removeu a foto do perfil pela fila (motivo da lista fechada) → a pessoa
  | "parceiro_selo_nota_removido" // FISCAL-PARCEIRO-B: denúncia procedente tirou o selo "Emite nota fiscal" → parceiro
  | "pedido_auto_confirmar" // pedido automático no modo "confirmar" → dono (1 toque)
  | "pedido_auto_sem_resposta" // parceiro sem resposta em 24 h → dono (pode trocar)
  | "pedido_auto_atualizado" // estadia remarcada: janela nova → parceiro
  | "pedido_auto_cancelado" // contrato encerrado: pedido cancelado → parceiro
  | "saida_sem_parceiro" // saída em 5 dias sem limpeza vinculada → dono
  | "saida_limpeza_dono" // §35: saída em 5 dias, serviços de parceiros desligados → dono (combinar a limpeza)
  | "sugestao_parceiros_morador" // D-7 da entrada ou da saída: parceiros sugeridos → morador
  | "internet_remedir" // 57: a medição da internet vence em ~2 semanas → dono
  | "internet_abaixo_medida" // 57: a medição do morador ficou abaixo de 50% da do dono → dono
  // Avaliação do imóvel por avaliador credenciado (Prompt 62-B1), atrás de VISTORIA_ATIVA
  | "vistoria_designada" // o proprietário escolheu o avaliador → avaliador (responder com valor e prazo, ou recusar, no prazo dele)
  | "vistoria_designado_dono" // a proposta de valor e prazo do avaliador chegou → dono
  | "vistoria_recusada_dono" // E1160: o avaliador escolhido recusou → dono (antes era o vistoria_designado_dono, genérico)
  | "vistoria_sem_resposta_dono" // E1160: o avaliador escolhido não respondeu no prazo → dono (idem)
  | "vistoria_proposta_expirada" // E1142: a proposta venceu sem o aceite do dono → avaliador
  | "vistoria_proposta_expirada_dono" // E1144: a mesma expiração, dita ao dono (antes ele recebia o vistoria_designado_dono, genérico)
  | "vistoria_proposta_aceita" // E1153: o dono aceitou a proposta → avaliador (ainda sem data de visita)
  | "vistoria_agendada" // visita agendada → dono e avaliador
  | "vistoria_concordancia" // imóvel ocupado: a visita espera a concordância → morador
  | "vistoria_concordancia_recusada" // E1173: o morador não concordou com a data proposta → dono e avaliador
  | "vistoria_avaliador_disponivel" // E1177: a lista de avaliadores abriu, ou chegou outro avaliador → dono
  | "vistoria_lembrete" // D-1 da visita → dono, avaliador e morador
  | "vistoria_ausencia" // ausência registrada → dono e avaliador
  | "vistoria_sem_avaliador" // nenhum avaliador elegível → admins
  // 63-B: selo "LinkedIn conectado" (atrás de LINKEDIN_CONECTAR_ATIVO)
  | "linkedin_vencendo" // o selo vence em 30 dias → a própria pessoa (reconectar)
  | "preco_justo_acima" // E399-C: o total por mês ficou igual ou acima do Airbnb → só o dono (valor lá e "até R$ Y")
  | "linkedin_ja_conectado" // alguém tentou conectar um LinkedIn que já está em outra conta → admins (sem expor quem)
  // Prompt 62-B2: laudo, resultado, ressalvas, "· vistoriado", strikes e contestação.
  | "vistoria_laudo_emitido" // laudo VIS emitido → dono (resultado, o que corrigir, prazo e próximo passo)
  | "vistoria_fora_da_busca" // segurança grave não conforme → dono (anúncio fora da busca até a correção)
  | "vistoria_ressalva_vencida" // ressalva não corrigida em 15 dias → dono
  | "vistoria_vistoriado_expira" // "· vistoriado" (nível confirmado) expira em 30 dias → dono ("Pedir nova avaliação")
  | "vistoria_strike" // novo passo na escada de strikes → dono
  | "vistoria_verificacao" // verificação aberta pela Viva → dono
  | "vistoria_devolucao" // contestação deu razão ao dono → 1º avaliador devolve o valor
  | "vistoria_correcao_enviada" // o dono enviou a foto da correção → avaliador confere
  | "vistoria_fila_admin" // laudo atrasado, ressalva vencida, devolução vencida → admins
  // Prompt 53: calendário importado do Airbnb/Booking.
  | "calendario_conflito" // data importada cai num compromisso da Viva → dono (decide; nada é cancelado)
  | "calendario_falha"; // o link .ics falhou 3 vezes seguidas → dono (com a causa)

// Assunto SEM a marca (o envio põe "· Viva Nomads"; regras em assuntos.ts). A imagem de cada evento mora em
// imagens-email.ts (IMAGEM por tema, fonte única).
export const TEMPLATES: Record<NotificationEvent, { subject: string; body: (n?: string) => string; cta: string; path: string }> = {
  new_lead: { subject: "Novo interessado no seu imóvel", body: (n) => `Olá${n ? " " + n : ""}, você recebeu um novo interessado no Viva Nomads.`, cta: "Ver interessado", path: "/dashboard/leads" },
  new_message: { subject: "Você tem uma nova mensagem", body: (n) => `Olá${n ? " " + n : ""}, você recebeu uma nova mensagem no Viva Nomads.`, cta: "Ver mensagem", path: "/dashboard/mensagens" },
  application_received: { subject: "Candidatura enviada", body: () => "Recebemos sua candidatura. O proprietário foi notificado.", cta: "Ver a candidatura", path: "/dashboard/candidaturas" },
  candidatura_aceita: { subject: "Sua candidatura foi aceita", body: (n) => `Boa notícia${n ? ", " + n : ""}! O proprietário aceitou sua candidatura. A conversa está liberada em Mensagens — a negociação segue toda pela plataforma.`, cta: "Abrir a conversa", path: "/dashboard/mensagens" },
  saved_search_match: { subject: "Novo imóvel para sua busca", body: () => "Um imóvel novo combina com sua busca salva no Viva Nomads.", cta: "Ver imóvel", path: "/dashboard/buscas" },
  verification_ready: { subject: "Sua verificação está pronta", body: () => "A conferência da sua identidade foi concluída. Veja o resultado no painel.", cta: "Ver resultado", path: "/dashboard/verificacao" },
  contract_status: { subject: "Atualização do seu contrato", body: () => "Há uma atualização no contrato da sua estadia.", cta: "Ver contrato", path: "/dashboard/contratos" },
  // E1283: o texto vem da rotina (textoAvisoAssinatura / textoContratoCancelado, literais do coordenador); estes são os de reserva.
  contrato_assinar_antes_entrada: { subject: "Assine o contrato antes da entrada", body: () => "O seu contrato ainda não foi assinado e a entrada está perto. Assine antes da entrada: depois dela, o contrato não pode mais ser assinado.", cta: "Ver contrato", path: "/dashboard/contratos" },
  contrato_cancelado: { subject: "Contrato cancelado", body: () => "O contrato foi cancelado porque a entrada passou sem as duas assinaturas. Para seguir, combinem uma nova data de entrada e façam um novo fechamento.", cta: "Ver contrato", path: "/dashboard/contratos" },
  contrato_sem_taxa: { subject: TEXTOS_SEM_TAXA.assuntoAviso, body: () => TEXTOS_SEM_TAXA.corpoAviso, cta: TEXTOS_SEM_TAXA.ctaAviso, path: "/dashboard/fechamento" },
  subscription_status: { subject: "Atualização da sua assinatura", body: () => "Há uma atualização na sua assinatura Viva Nomads.", cta: "Ver detalhes", path: "/dashboard" },
  pedido_novo_cidade: { subject: "Novo pedido de moradia na sua cidade", body: (n) => `Olá${n ? " " + n : ""}, um inquilino publicou um pedido de moradia na cidade de um dos seus imóveis. Veja se algum atende.`, cta: "Ver pedidos", path: "/dashboard/pedidos-cidade" },
  pedido_compativel: { subject: "Pedido de moradia compatível com o seu imóvel", body: (n) => `Olá${n ? " " + n : ""}, um pedido de moradia combina com um imóvel seu. Veja por que e responda pela plataforma.`, cta: "Ver pedido e responder", path: "/dashboard/pedidos-cidade" },
  pedido_resumo: { subject: "Resumo do dia: pedidos compatíveis com seus imóveis", body: (n) => `Olá${n ? " " + n : ""}, estes pedidos de moradia combinam com imóveis seus.`, cta: "Ver pedidos do dia", path: "/dashboard/pedidos-cidade" },
  pedido_imovel_novo: { subject: "Surgiu um imóvel compatível com o seu pedido", body: (n) => `Olá${n ? " " + n : ""}, um imóvel publicado agora combina com o seu pedido de moradia. O proprietário também foi avisado.`, cta: "Ver o imóvel", path: "/dashboard/pedidos" },
  resumo_semanal: { subject: "Seu resumo da semana", body: (n) => `Olá${n ? " " + n : ""}, este é o seu resumo da semana: imóveis novos para você e favoritos que baixaram de valor.`, cta: "Ver os imóveis", path: "/dashboard/pedidos" },
  pedido_resposta: { subject: "Um proprietário respondeu ao seu pedido", body: (n) => `Olá${n ? " " + n : ""}, um proprietário respondeu ao seu pedido de moradia com um imóvel. Veja e aceite para conversar.`, cta: "Ver a resposta", path: "/dashboard/pedidos" },
  pedido_aceito: { subject: "Seu imóvel foi aceito para conversa", body: (n) => `Olá${n ? " " + n : ""}, um inquilino aceitou sua resposta e abriu a conversa. Responda pela plataforma.`, cta: "Abrir a conversa", path: "/dashboard/mensagens" },
  pedido_expirando: { subject: "Ainda procurando? Renove com um clique", body: (n) => `Olá${n ? " " + n : ""}, seu pedido de moradia expira em até 5 dias. Ainda procurando? Renove com um clique; se já resolveu, marque como atendido.`, cta: "Renovar pedido", path: "/dashboard/pedidos" },
  pedido_confirmar_telefone: { subject: "Confirme seu telefone para manter o pedido visível", body: (n) => `Olá${n ? " " + n : ""}, para o seu pedido de moradia continuar visível aos proprietários, confirme o seu telefone nos próximos 7 dias.`, cta: "Confirmar telefone", path: "/dashboard/conta/perfil" },
  pedido_encerrado: { subject: "Um pedido de moradia que você respondeu foi encerrado", body: (n) => `Olá${n ? " " + n : ""}, o inquilino encerrou um pedido de moradia que você respondeu. Ele não aparece mais na sua lista.`, cta: "Ver pedidos", path: "/dashboard/pedidos-cidade" },
  pedido_confirmado: { subject: "Seu pedido de moradia está publicado", body: (n) => `Olá${n ? " " + n : ""}, seu pedido de moradia está publicado. Quando um proprietário responder, você recebe aqui.`, cta: "Ver meus pedidos", path: "/dashboard/pedidos" },
  pedido_moderado: { subject: "Seu pedido de moradia foi ocultado", body: (n) => `Olá${n ? " " + n : ""}, seu pedido de moradia foi ocultado pela moderação. Veja o motivo e ajuste se necessário.`, cta: "Ver o motivo", path: "/dashboard/pedidos" },
  documento_aprovado: { subject: "Documento aprovado", body: (n) => `Olá${n ? " " + n : ""}, a documentação do seu imóvel foi verificada e aprovada. Seu anúncio já pode ser publicado.`, cta: "Ver meus anúncios", path: "/dashboard/imoveis" },
  documento_recusado: { subject: "Documento precisa de ajuste", body: (n) => `Olá${n ? " " + n : ""}, a documentação enviada não pôde ser aprovada. Veja o motivo, ajuste e reenvie para liberar a publicação.`, cta: "Reenviar documento", path: "/dashboard/imoveis" },
  checklist_aprovado: { subject: "Qualificação do imóvel aprovada", body: (n) => `Olá${n ? " " + n : ""}, a equipe Viva Nomads revisou e aprovou a qualificação do seu imóvel.`, cta: "Ver meu imóvel", path: "/dashboard/imoveis" },
  checklist_recusado: { subject: "Qualificação do imóvel não aprovada", body: (n) => `Olá${n ? " " + n : ""}, a equipe Viva Nomads revisou a qualificação do seu imóvel e ela não foi aprovada. Veja o motivo, ajuste e envie de novo.`, cta: "Ajustar e reenviar", path: "/dashboard/imoveis" },
  chamado_aberto: { subject: "Recebemos seu chamado", body: (n) => `Olá${n ? " " + n : ""}, recebemos seu chamado na Central de Ajuda do Viva Nomads. Você acompanha e responde por lá.`, cta: "Acompanhar chamado", path: "/ajuda" },
  chamado_respondido: { subject: "Seu chamado foi respondido", body: (n) => `Olá${n ? " " + n : ""}, há uma resposta da equipe Viva Nomads no seu chamado.`, cta: "Ver resposta", path: "/ajuda" },
  chamado_resolvido: { subject: "Seu chamado foi resolvido", body: (n) => `Olá${n ? " " + n : ""}, marcamos seu chamado como resolvido. Se algo ficou pendente, é só responder por lá.`, cta: "Ver chamado", path: "/ajuda" },
  alerta_backup_falhou: { subject: "A cópia noturna falhou", body: () => "A cópia noturna do banco e dos arquivos não terminou. Veja a causa no admin e rode de novo.", cta: "Abrir as cópias", path: "/admin" },
  alerta_email_falhou: { subject: "O envio de e-mail falhou", body: () => "Um e-mail da Viva não saiu (o provedor recusou ou não respondeu). Veja a causa no admin.", cta: "Abrir o diagnóstico", path: "/admin" },
  alerta_codigo_comprimento: { subject: "O envio do código de acesso falhou", body: () => "O código de acesso saiu com um tamanho diferente do da tela. O envio do código pelo atendimento está parado. Confira o tamanho do código no Auth.", cta: "Abrir o admin", path: "/admin" },
  // PROPOSTA DE TEXTO (E1298)
  alerta_ocupacao_busca: { subject: "A busca não conseguiu conferir as datas ocupadas", body: () => "A leitura dos bloqueios e contratos da busca falhou. A busca está mostrando os imóveis sem tirar os ocupados, com um aviso para quem busca. Confira a leitura no banco.", cta: "Abrir o admin", path: "/admin" },
  alerta_vitrine_teste: { subject: "A vitrine não conseguiu conferir as contas de teste", body: () => "A leitura das contas de teste falhou. A busca e a página inicial estão mostrando só os anúncios de exemplo até a leitura voltar. Confira a chave de serviço do banco.", cta: "Abrir o admin", path: "/admin" },
  // PROPOSTA DE TEXTO (ORDEM-2054)
  alerta_vigia_sem_chave: { subject: "A vigia do laboratório está sem a chave do GitHub", body: () => "A vigia da suíte do laboratório não correu: falta o GITHUB_WATCHDOG_TOKEN na Vercel (produção). Sem ele, uma corrida perdida do laboratório não é relançada. Confira a variável na Vercel.", cta: "Abrir o admin", path: "/admin" },
  // PROPOSTA DE TEXTO (ORDEM-2055); o aviso leva a data e os dias que faltam (textoValidadeDaVigia).
  alerta_vigia_validade: { subject: "A chave do GitHub da vigia está para expirar", body: () => "A chave do GitHub da vigia do laboratório (GITHUB_WATCHDOG_TOKEN) está perto de expirar. Renove o token no GitHub, troque-o na Vercel e atualize a validade (GITHUB_WATCHDOG_TOKEN_VALIDADE).", cta: "Abrir o admin", path: "/admin" },
  chamado_equipe: { subject: "Atendimento: chamado precisa da equipe", body: () => "Um chamado na Central de Ajuda precisa da equipe.", cta: "Abrir no atendimento", path: "/admin/atendimento" },
  manutencao_nova: { subject: "Pedido de manutenção no seu imóvel", body: (n) => `Olá${n ? " " + n : ""}, o inquilino abriu um pedido de manutenção no seu imóvel. Responda pela plataforma dentro do prazo.`, cta: "Responder pedido", path: "/dashboard/solicitacoes" },
  manutencao_atrasada: { subject: "Manutenção sem resposta: prazo vencido", body: (n) => `Olá${n ? " " + n : ""}, o pedido de manutenção do seu inquilino passou do prazo sem resposta. Responda pela plataforma.`, cta: "Responder agora", path: "/dashboard/solicitacoes" },
  manutencao_atualizada: { subject: "Atualização na ordem de manutenção", body: (n) => `Olá${n ? " " + n : ""}, a ordem de manutenção do imóvel mudou de status. Veja o histórico pela plataforma.`, cta: "Ver histórico", path: "/dashboard/solicitacoes" },
  manutencao_prazo: { subject: "Prazo de solução da manutenção", body: (n) => `Olá${n ? " " + n : ""}, um pedido de manutenção do seu imóvel tem prazo de solução. Veja o prazo e atualize a ordem pela plataforma.`, cta: "Ver a ordem", path: "/dashboard/solicitacoes" },
  conforto_prazo: { subject: "Confirme o padrão mínimo do seu anúncio", body: (n) => `Olá${n ? " " + n : ""}, o seu anúncio precisa do padrão mínimo de conforto confirmado para continuar na busca.`, cta: "Confirmar o padrão mínimo", path: "/dashboard/imoveis" },
  nivel_prova_celular: { subject: "Fotografe o item pelo celular", body: (n) => `Olá${n ? " " + n : ""}, abra este e-mail no celular e toque no botão para fotografar o item do nível na hora, pela câmera. O link vale por 30 minutos e uma vez só.`, cta: "Continuar no celular", path: "/dashboard/imoveis" },
  nivel_prova_vencida: { subject: "A foto de um item do nível venceu", body: (n) => `Olá${n ? " " + n : ""}, a foto de um item do nível do seu anúncio era anterior à regra e não foi refeita pela câmera no prazo. O item deixou de contar e o nível foi recalculado. Fotografe o item agora para ele voltar a contar.`, cta: "Fotografar agora", path: "/dashboard/imoveis" },
  conforto_pendencia: { subject: "Pendência do padrão mínimo no imóvel", body: (n) => `Olá${n ? " " + n : ""}, há uma pendência do padrão mínimo de conforto no imóvel do seu contrato. Veja pela plataforma.`, cta: "Ver a pendência", path: "/dashboard/contratos" },
  manutencao_mensagem: { subject: "Nova mensagem na ordem de manutenção", body: (n) => `Olá${n ? " " + n : ""}, há uma nova mensagem na ordem de manutenção do imóvel. Responda pela plataforma.`, cta: "Ver mensagem", path: "/dashboard/solicitacoes" },
  emergencia_chegada: { subject: "O morador chegou e precisa falar agora", body: (n) => `Olá${n ? " " + n : ""}, o morador chegou ao imóvel e pediu para falar com você agora. Responda pela conversa da plataforma: a Viva acompanha.`, cta: "Responder agora", path: "/dashboard/mensagens" },
  checkin_lembrete: { subject: "Lembrete: a entrada no imóvel está chegando", body: (n) => `Olá${n ? " " + n : ""}, a entrada no imóvel do seu contrato está chegando. Confira o horário e as instruções de entrada pela plataforma.`, cta: "Ver instruções de entrada", path: "/dashboard/contratos" },
  // E1486 peça 3 (mockup aprovado): o lembrete único do rascunho, 24 h depois de parar (lembretes/lembrete-rascunho.ts).
  anuncio_incompleto: { subject: TEXTOS_LEMBRETE_RASCUNHO.assunto, body: () => TEXTOS_LEMBRETE_RASCUNHO.texto, cta: TEXTOS_LEMBRETE_RASCUNHO.cta, path: "/dashboard/imoveis" },
  verificacao_parada: { subject: "Sua verificação de identidade ficou pela metade", body: (n) => `Olá${n ? " " + n : ""}, a última tentativa de verificar sua identidade não passou. Veja abaixo o que aconteceu e o que fazer para concluir agora.`, cta: "Verificar de novo", path: "/dashboard/verificacao" },
  parceiro_sem_resposta: { subject: `Solicitação de parceria sem resposta há ${PRAZO_RESPOSTA_PARCERIA}`, body: () => `Uma solicitação de parceria espera a decisão da equipe há mais de ${PRAZO_RESPOSTA_PARCERIA}, o prazo prometido em /parceiros. O parceiro vê o estado e pode falar com a Viva.`, cta: "Abrir as solicitações", path: "/admin/parceiros" },
  chamado_fora_promessa: { subject: "Chamado sem resposta de uma pessoa em 24 horas", body: () => "Um chamado passou das 24 horas prometidas sem a 1ª resposta de uma pessoa da equipe.", cta: "Abrir o chamado", path: "/admin/atendimento" },
  verificacao_analise_humana: { subject: "Verificação de identidade para análise de uma pessoa", body: () => "Uma verificação de identidade foi reprovada duas vezes pela checagem automática e espera a análise da equipe, com o motivo.", cta: "Abrir a fila de documentos", path: "/admin/documentos" },
  saida_lembrete: { subject: "Lembrete: a saída está chegando", body: (n) => `Olá${n ? " " + n : ""}, a saída do imóvel do seu contrato é em 3 dias. Combine a vistoria de saída pela plataforma.`, cta: "Ver vistoria de saída", path: "/dashboard/contratos" },
  avaliacao_pedido: { subject: "Como foi a estadia? Deixe sua avaliação", body: (n) => `Olá${n ? " " + n : ""}, a estadia terminou. Sua avaliação leva 2 minutos e ajuda os próximos moradores e proprietários.`, cta: "Avaliar a estadia", path: "/dashboard/contratos" },
  bloco_inicio_lembrete: { subject: "O próximo bloco da sua estadia está começando", body: (n) => `Olá${n ? " " + n : ""}, o próximo bloco da sua estadia está começando. O pagamento é direto ao proprietário; os dados estão na página da estadia.`, cta: "Ver a estadia", path: "/dashboard/locacoes" },
  renovacao_aviso: { subject: "Seu período termina em 15 dias: quer renovar?", body: (n) => `Olá${n ? " " + n : ""}, o bloco do seu contrato termina em 15 dias. Se quiserem seguir, combinem a renovação pela plataforma.`, cta: "Renovar a estadia", path: "/dashboard/contratos" },
  proposta_recebida: { subject: "Você recebeu uma proposta", body: (n) => `Olá${n ? " " + n : ""}, há uma proposta nova para você no Viva Nomads. Confira os valores e responda pela plataforma.`, cta: "Ver a proposta", path: "/dashboard/orcamentos" },
  visita_pedida: { subject: "Pedido de visita no seu imóvel", body: (n) => `Olá${n ? " " + n : ""}, um interessado pediu uma visita ao seu imóvel. Confirme um horário, proponha outro ou recuse pela plataforma.`, cta: "Responder o pedido", path: "/dashboard/visitas?de=dono" },
  visita_pedida_morador: { subject: "Seu pedido de visita foi enviado", body: (n) => `Olá${n ? " " + n : ""}, seu pedido de visita foi enviado. O proprietário confirma um dos horários pela plataforma e você recebe um aviso.`, cta: "Ver minhas visitas", path: "/dashboard/visitas" },
  visita_confirmada: { subject: "Visita confirmada", body: (n) => `Olá${n ? " " + n : ""}, a visita foi confirmada. O horário é sempre de Brasília.`, cta: "Ver a visita", path: "/dashboard/visitas" },
  visita_remarcada: { subject: "Proposta de novo horário para a visita", body: (n) => `Olá${n ? " " + n : ""}, o proprietário propôs outro horário para a visita. Aceite ou cancele pela plataforma.`, cta: "Ver o horário", path: "/dashboard/visitas" },
  visita_cancelada: { subject: "Visita cancelada", body: (n) => `Olá${n ? " " + n : ""}, a visita foi cancelada. Veja os detalhes pela plataforma.`, cta: "Ver detalhes", path: "/dashboard/visitas" },
  candidatura_nova: { subject: "Nova candidatura no seu imóvel", body: (n) => `Olá${n ? " " + n : ""}, você recebeu uma candidatura para o seu imóvel. Veja o pedido e responda pela plataforma.`, cta: "Ver a candidatura", path: "/dashboard/leads" },
  proposta_vencendo: { subject: "Sua proposta vence em menos de 24 horas", body: (n) => `Olá${n ? " " + n : ""}, uma proposta aguardando a sua resposta vence em menos de 24 horas. Responda pela plataforma.`, cta: "Ver a proposta", path: "/dashboard/propostas" },
  visita_expirada: { subject: "Pedido de visita expirou", body: (n) => `Olá${n ? " " + n : ""}, o pedido de visita expirou sem resposta.`, cta: "Ver as visitas", path: "/dashboard/visitas" },
  visita_vespera: { subject: "Sua visita é amanhã", body: (n) => `Olá${n ? " " + n : ""}, a visita é amanhã ou nas próximas horas. O horário é de Brasília.`, cta: "Ver a visita", path: "/dashboard/visitas" },
  proposta_aceita: { subject: "Proposta aceita", body: (n) => `Olá${n ? " " + n : ""}, a proposta foi aceita.`, cta: "Ver os próximos passos", path: "/dashboard/orcamentos" },
  proposta_recusada: { subject: "A proposta foi recusada", body: (n) => `Olá${n ? " " + n : ""}, a proposta foi recusada.`, cta: "Ver a proposta", path: "/dashboard/orcamentos" },
  boas_vindas: { subject: "Boas-vindas ao Viva Nomads", body: (n) => `Olá${n ? " " + n : ""}, a sua conta no Viva Nomads está pronta.`, cta: "Começar a buscar", path: "/buscar" },
  proposta_respondida: { subject: "Sua proposta foi respondida", body: (n) => `Olá${n ? " " + n : ""}, a sua proposta teve resposta no Viva Nomads.`, cta: "Ver a resposta", path: "/dashboard/orcamentos" },
  anuncio_compartilhar: { subject: "Seu anúncio está no ar: compartilhe o cartão", body: (n) => `Olá${n ? " " + n : ""}, o cartão do seu anúncio está pronto, com um QR que leva direto ao imóvel. Compartilhe no WhatsApp em um toque.`, cta: "Ver o cartão", path: "/dashboard/imoveis" },
  parceria_recebida: { subject: "Recebemos o seu pedido de parceria", body: (n) => `Olá${n ? " " + n : ""}, recebemos o seu pedido para ser parceiro da Viva Nomads. A equipe analisa os dados e responde por e-mail. Você pode acompanhar pela sua conta.`, cta: "Acompanhar o pedido", path: "/dashboard/parceiro" },
  parceria_recusada: { subject: "Sobre o seu pedido de parceria", body: (n) => `Olá${n ? " " + n : ""}, analisamos o seu pedido de parceria e, por enquanto, não foi possível aprovar. O motivo está abaixo. A sua conta continua normal para alugar ou anunciar.`, cta: "Ver o pedido", path: "/dashboard/parceiro" },
  parceria_convite: { subject: "Complete o seu pedido de parceria", body: (n) => `Olá${n ? " " + n : ""}, a equipe da Viva Nomads começou um pedido de parceria em seu nome, como combinado no atendimento. Entre (ou crie a conta) com este e-mail, confira os dados e confirme o envio.`, cta: "Completar o pedido", path: "/parceiros?seja=1#quero-ser-parceiro" },
  parceria_equipe: { subject: "Pedido de parceria para analisar", body: () => "Há um pedido de parceria aguardando a equipe. Confira a ficha, o checklist e decida pelo painel.", cta: "Abrir parceiros", path: "/admin/parceiros" },
  parceiro_pedido_novo: { subject: "Novo pedido de orçamento", body: (n) => `Olá${n ? " " + n : ""}, você recebeu um pedido de orçamento pela Viva Nomads. Veja o serviço, o imóvel e a data e responda pelo pedido.`, cta: "Ver o pedido", path: "/dashboard/parceiro" },
  parceiro_orcamento_recebido: { subject: "Você recebeu um orçamento", body: (n) => `Olá${n ? " " + n : ""}, o parceiro enviou o orçamento do seu pedido. Confira o valor e aceite ou recuse pela plataforma.`, cta: "Ver o orçamento", path: "/dashboard/servicos" },
  parceiro_pedido_recusado: { subject: "O parceiro recusou o seu pedido", body: (n) => `Olá${n ? " " + n : ""}, o parceiro recusou o seu pedido de serviço. Você pode pedir a outro parceiro pela plataforma.`, cta: "Pedir a outro parceiro", path: "/parceiros/buscar" },
  parceiro_orcamento_aceito: { subject: "Seu orçamento foi aceito", body: (n) => `Olá${n ? " " + n : ""}, boa notícia: o cliente aceitou o seu orçamento. Confirme o horário pelo pedido.`, cta: "Confirmar o horário", path: "/dashboard/parceiro" },
  parceiro_horario_confirmado: { subject: "Horário do serviço confirmado", body: (n) => `Olá${n ? " " + n : ""}, o horário do serviço está confirmado. Os detalhes estão no pedido.`, cta: "Ver o pedido", path: "/dashboard/servicos" },
  parceiro_lembrete: { subject: "Lembrete: o serviço está chegando", body: (n) => `Olá${n ? " " + n : ""}, o serviço combinado pela Viva Nomads está marcado para as próximas horas. Os detalhes estão no pedido.`, cta: "Ver o pedido", path: "/dashboard/servicos" },
  parceiro_entrega_feita: { subject: "O parceiro marcou a entrega", body: (n) => `Olá${n ? " " + n : ""}, o parceiro marcou o serviço como entregue. Confira e confirme a conclusão pelo pedido.`, cta: "Conferir a entrega", path: "/dashboard/servicos" },
  parceiro_conclusao_pendente: { subject: "Confirme a conclusão do serviço", body: (n) => `Olá${n ? " " + n : ""}, o parceiro marcou a entrega há 7 dias. Se está tudo certo, confirme a conclusão; se não, fale com ele pelas mensagens do pedido.`, cta: "Abrir o pedido", path: "/dashboard/servicos" },
  parceiro_avaliacao: { subject: "Conte como foi o serviço", body: (n) => `Olá${n ? " " + n : ""}, o serviço foi concluído. A sua avaliação ajuda outras pessoas e só aparece depois que as duas partes avaliarem.`, cta: "Avaliar", path: "/dashboard/servicos" },
  estadia_convite_ocupante: { subject: "Você foi incluído em uma estadia na Viva", body: () => "O morador incluiu você na estadia. Entre com este e-mail para ver as datas, o endereço e, perto da entrada, as instruções de chegada.", cta: "Ver a estadia", path: "/auth" },
  estadia_instrucoes_liberadas: { subject: "As instruções de chegada estão liberadas", body: (n) => `Olá${n ? " " + n : ""}, a sua entrada está chegando. Como entrar, o Wi-Fi e as regras do prédio já estão na página da estadia.`, cta: "Ver as instruções", path: "/dashboard/locacoes" },
  jornada_confirmacao: { subject: "Contrato assinado: envie seus documentos", body: (n) => `Olá${n ? " " + n : ""}, seu contrato está assinado. Envie seus documentos pela plataforma, na página da estadia.`, cta: "Enviar documentos", path: "/dashboard/locacoes" },
  jornada_d7: { subject: "A entrada é daqui a uma semana", body: (n) => `Olá${n ? " " + n : ""}, falta uma semana para a entrada. As instruções de chegada estão na página da estadia.`, cta: "Ver a estadia", path: "/dashboard/locacoes" },
  jornada_chegada: { subject: "Hoje é o dia da entrada", body: (n) => `Olá${n ? " " + n : ""}, hoje é o dia da entrada no imóvel do contrato. As instruções estão na página da estadia.`, cta: "Ver a estadia", path: "/dashboard/locacoes" },
  jornada_semana_saida: { subject: "A saída é daqui a uma semana", body: (n) => `Olá${n ? " " + n : ""}, falta uma semana para a saída. Combine a vistoria de saída pela plataforma.`, cta: "Ver a estadia", path: "/dashboard/locacoes" },
  jornada_meio_estadia: { subject: "Como está a estadia?", body: (n) => `Olá${n ? " " + n : ""}, a estadia chegou à metade. Está tudo certo? Se algo quebrou, avise pela plataforma.`, cta: "Ver a estadia", path: "/dashboard/locacoes" },
  estadia_instrucoes_pendentes: { subject: "Preencha as instruções de chegada", body: (n) => `Olá${n ? " " + n : ""}, a entrada do morador é daqui a 10 dias. Preencha as instruções de chegada do imóvel: o morador recebe 7 dias antes.`, cta: "Preencher as instruções", path: "/dashboard/contratos" },
  estadia_aditivo_proposto: { subject: "Proposta de alteração da estadia", body: (n) => `Olá${n ? " " + n : ""}, a outra parte propôs uma alteração no contrato. Confira o que muda e aceite ou recuse em até 7 dias.`, cta: "Ver a proposta", path: "/dashboard/contratos" },
  estadia_aditivo_respondido: { subject: "Sua proposta de alteração foi respondida", body: (n) => `Olá${n ? " " + n : ""}, a outra parte respondeu à sua proposta de alteração. Veja a resposta na página da estadia.`, cta: "Ver a resposta", path: "/dashboard/contratos" },
  estadia_remarcada: { subject: "O aditivo foi assinado", body: (n) => `Olá${n ? " " + n : ""}, o aditivo foi assinado pelas duas partes. As datas e os blocos do contrato já estão atualizados na página da estadia.`, cta: "Ver a estadia", path: "/dashboard/contratos" },
  estadia_encerramento_pedido: { subject: "Pedido de encerramento do contrato", body: (n) => `Olá${n ? " " + n : ""}, a outra parte pediu o encerramento do contrato. A Viva recebeu o pedido e vai conduzir o encerramento com vocês.`, cta: "Ver a estadia", path: "/dashboard/contratos" },
  // E1247 passo 2 (ESPEC-E1247-PASSO-2, 4): os eventos próprios da parcela. As duas chamadas passam o assunto, o corpo e
  // o botão de HOJE (ASSUNTOS, as mesmas palavras); isto é só o recurso do catálogo, nas regras da auditoria dos e-mails.
  parcela_lembrete: { subject: "Lembrete: uma parcela vence em breve", body: (n) => `Olá${n ? " " + n : ""}, uma parcela da sua estadia vence em breve. O pagamento é feito direto ao proprietário; depois, registre-o na plataforma.`, cta: "Ver a estadia", path: "/dashboard/locacoes" },
  parcela_registrada: { subject: "Pagamento registrado: confirme o recebimento", body: (n) => `Olá${n ? " " + n : ""}, o morador registrou o pagamento de uma parcela da estadia. Confirme quando o valor chegar até você.`, cta: "Ver o contrato", path: "/dashboard/contratos" },
  // E1247 passo 2, PR 2 (ESPEC-E1247-PASSO-2, 5): os eventos próprios da pré-aceitação. As chamadas passam o assunto, o
  // corpo e o botão de HOJE (ASSUNTOS); isto é só o recurso do catálogo, com os mesmos assuntos.
  pre_aceite_prazo: { subject: "Prazo para concluir o contrato", body: (n) => `Olá${n ? " " + n : ""}, o prazo da pré-aceitação está a terminar. Veja a proposta para concluir a tempo.`, cta: "Ver a proposta", path: "/dashboard/propostas" },
  pre_aceite_expirou: { subject: "A pré-aceitação terminou", body: (n) => `Olá${n ? " " + n : ""}, a pré-aceitação terminou sem o contrato concluído. Veja a proposta para os próximos passos.`, cta: "Ver a proposta", path: "/dashboard/propostas" },
  pre_aceite_perdeu_vez: { subject: "Outra pessoa concluiu o contrato antes", body: (n) => `Olá${n ? " " + n : ""}, outra pessoa concluiu o contrato deste imóvel antes. Veja a proposta para os próximos passos.`, cta: "Ver a proposta", path: "/dashboard/propostas" },
  pre_aceite_encerrado: { subject: "Sua candidatura foi encerrada", body: (n) => `Olá${n ? " " + n : ""}, a candidatura foi encerrada depois da terceira expiração do prazo. Veja a proposta.`, cta: "Ver a proposta", path: "/dashboard/propostas" },
  // E1248 PR 1 (ESPEC-E1248 v11, 2 e 8.2): os eventos próprios da devolução da caução. As chamadas passam o texto do
  // coordenador no aviso; os assuntos são texto aprovado (ORDEM-DUET 1359). Isto é o recurso do catálogo.
  caucao_devolucao_registrada: { subject: "Devolução da Caução registrada: confirme ou conteste", body: (n) => `Olá${n ? " " + n : ""}, o proprietário registrou a devolução da Caução. Confirme ou conteste em até 5 dias; sem resposta, a devolução vale como confirmada.`, cta: "Confirmar ou contestar", path: "/dashboard/locacoes" },
  caucao_devolucao_lembrete: { subject: "Últimas 24 horas para responder sobre a Caução", body: (n) => `Olá${n ? " " + n : ""}, faltam menos de 24 horas para você confirmar ou contestar a devolução da Caução. Sem resposta, ela vale como confirmada.`, cta: "Confirmar ou contestar", path: "/dashboard/locacoes" },
  caucao_devolucao_contestada: { subject: "O morador contestou a devolução da Caução", body: (n) => `Olá${n ? " " + n : ""}, o morador contestou a devolução da Caução. A equipe da Viva vai analisar, e o seu prazo fica suspenso até a decisão.`, cta: "Ver a caução", path: "/dashboard/contratos" },
  caucao_devolucao_sem_resposta: { subject: "Devolução da Caução confirmada", body: (n) => `Olá${n ? " " + n : ""}, a devolução da Caução foi considerada confirmada porque não houve resposta em 5 dias.`, cta: "Ver a caução", path: "/dashboard/contratos" },
  // E1247 passo 2, PR 3 (ESPEC-E1247-PASSO-2, 6): os eventos próprios da rotina dos prazos. As chamadas passam o assunto
  // (ASSUNTOS), o corpo e o botão de HOJE; isto é só o recurso do catálogo, com os mesmos assuntos.
  // E1261 PR 1 (lote 20, avisos 3 e 4): o assunto novo; o texto vai em cada chamada, com o motivo (sem desconto ou silêncio).
  caucao_devolucao_devida: { subject: "Caução liberada por inteiro", body: (n) => `Olá${n ? " " + n : ""}, a caução está liberada por inteiro e deve ser devolvida no prazo. Veja o contrato.`, cta: "Ver o contrato", path: "/dashboard/contratos" },
  // E1261 PR 1 (lote 20, avisos 1, 2 e 5): o recurso do catálogo; as chamadas passam o texto do coordenador.
  caucao_parecer_pedido: { subject: "Dê o parecer da saída", body: (n) => `Olá${n ? " " + n : ""}, a estadia terminou. Dê o parecer da saída: sem desconto, ou com cada desconto e a sua prova.`, cta: "Dar o parecer", path: "/dashboard/contratos" },
  caucao_parecer_lembrete: { subject: "Falta menos de 24 horas para o parecer", body: (n) => `Olá${n ? " " + n : ""}, falta menos de 24 horas para você dar o parecer da saída. Depois disso, a caução fica liberada por inteiro.`, cta: "Dar o parecer", path: "/dashboard/contratos" },
  // E1261 PR 2 (lote 20, avisos 6, 7 e 8; lote 25, aviso 15): o recurso do catálogo; as chamadas passam o texto do coordenador.
  caucao_resposta_lembrete: { subject: "Falta menos de 24 horas para responder aos descontos", body: (n) => `Olá${n ? " " + n : ""}, faltam menos de 24 horas para você responder aos descontos da caução. Os itens sem resposta valem como aceitos.`, cta: "Ver os descontos", path: "/dashboard/locacoes" },
  caucao_respostas_do_morador: { subject: "O morador respondeu aos descontos", body: (n) => `Olá${n ? " " + n : ""}, o morador respondeu aos descontos da caução. Veja as respostas no contrato.`, cta: "Ver as respostas", path: "/dashboard/contratos" },
  caucao_descontos_valendo: { subject: "Descontos valendo", body: (n) => `Olá${n ? " " + n : ""}, o prazo de resposta terminou: os descontos da caução valem. Veja o valor da devolução no contrato.`, cta: "Ver a caução", path: "/dashboard/contratos" },
  caucao_desconto_retirado: { subject: "Um desconto foi retirado", body: (n) => `Olá${n ? " " + n : ""}, o proprietário retirou um desconto da caução. Veja os que restam.`, cta: "Ver os descontos", path: "/dashboard/locacoes" },
  // E1261 PR 3 (secção 10.4, avisos 9 a 12, com o ajuste do lote 28): os assuntos são os do coordenador (ASSUNTOS_DA_DISPUTA);
  // as chamadas passam o texto dele. PROPOSTA DE TEXTO: o corpo de reserva do e-mail (o coordenador não o escreveu); o botão
  // é o "Ver a caução" que a casa já usa.
  caucao_proposta_acordo: { subject: "Proposta de acordo na Caução", body: (n) => `Olá${n ? " " + n : ""}, há uma proposta de acordo na disputa da caução. Aceite ou recuse no contrato.`, cta: "Ver a caução", path: "/dashboard/contratos" },
  caucao_acordo_registrado: { subject: "Acordo registrado", body: (n) => `Olá${n ? " " + n : ""}, o acordo da caução foi registrado e a disputa está encerrada. Veja o valor da devolução no contrato.`, cta: "Ver a caução", path: "/dashboard/contratos" },
  caucao_proposta_recusada: { subject: "Proposta de acordo recusada", body: (n) => `Olá${n ? " " + n : ""}, a sua proposta de acordo na caução foi recusada. A disputa continua aberta.`, cta: "Ver a caução", path: "/dashboard/contratos" },
  caucao_resultado_registrado: { subject: "Resultado da disputa registrado", body: (n) => `Olá${n ? " " + n : ""}, o resultado da disputa da caução foi registrado, com o documento, e a disputa está encerrada. Veja no contrato.`, cta: "Ver a caução", path: "/dashboard/contratos" },
  // Lote 35, ponto B: o assunto é o do coordenador; a chamada passa o texto dele. PROPOSTA DE TEXTO: o corpo de reserva.
  caucao_proposta_sem_efeito: { subject: "Proposta de acordo sem efeito", body: (n) => `Olá${n ? " " + n : ""}, a proposta de acordo da caução ficou sem efeito: um desconto foi retirado. Se quiser, faça uma nova proposta.`, cta: "Ver a caução", path: "/dashboard/contratos" },
  caucao_arquivamento_aviso: { subject: "A disputa será arquivada em 7 dias", body: (n) => `Olá${n ? " " + n : ""}, a disputa da caução está sem movimento. Para mantê-la aberta, registre uma proposta de acordo ou o resultado externo.`, cta: "Ver a caução", path: "/dashboard/contratos" },
  caucao_disputa_arquivada: { subject: "Disputa arquivada", body: (n) => `Olá${n ? " " + n : ""}, a disputa da caução foi arquivada depois de 90 dias sem movimento. A Viva não decidiu nada.`, cta: "Ver a caução", path: "/dashboard/contratos" },
  caucao_descontos_pedidos: { subject: "Descontos pedidos na Caução", body: (n) => `Olá${n ? " " + n : ""}, o proprietário pediu descontos na caução. Responda a cada um no prazo: o item sem resposta vale como aceito.`, cta: "Ver os descontos", path: "/dashboard/locacoes" },
  caucao_devolucao_atrasada: { subject: "Caução: devolução em atraso", body: (n) => `Olá${n ? " " + n : ""}, a devolução da caução passou de 30 dias. Enquanto não for regularizada, você não consegue publicar anúncios novos.`, cta: "Registrar a devolução", path: "/dashboard/contratos" },
  caucao_devolucao_decidida: { subject: "A equipe decidiu a contestação da Caução", body: (n) => `Olá${n ? " " + n : ""}, a equipe da Viva analisou a contestação da devolução da Caução. Veja a decisão na plataforma.`, cta: "Ver a caução", path: "/dashboard/contratos" },
  caucao_comprovante_pedido: { subject: "Anexe o comprovante da devolução da Caução", body: (n) => `Olá${n ? " " + n : ""}, a equipe precisa do comprovante da devolução da Caução para decidir a contestação. Anexe-o na página do contrato.`, cta: "Anexar o comprovante", path: "/dashboard/contratos" },
  caucao_comprovante_lembrete: { subject: "Últimas 24 horas para anexar o comprovante", body: (n) => `Olá${n ? " " + n : ""}, faltam menos de 24 horas para você anexar o comprovante da devolução da Caução. Depois disso, a equipe decide com o que houver.`, cta: "Anexar o comprovante", path: "/dashboard/contratos" },
  estadia_encerramento_equipe: { subject: "Novo pedido de encerramento", body: () => "Uma das partes pediu o encerramento de um contrato. O pedido está na fila de encerramentos.", cta: "Abrir a fila", path: "/admin/contratos/encerramentos" },
  vinculo_parceiro_convite: { subject: "Convite para parceiro fixo de um imóvel", body: (n) => `Olá${n ? " " + n : ""}, um proprietário quer você como parceiro fixo do imóvel dele. Os pedidos chegam a cada saída de morador, e você aceita ou recusa cada um.`, cta: "Ver o convite", path: "/dashboard/parceiro" },
  foto_perfil_removida: { subject: "A foto do seu perfil foi removida", body: (n) => `Olá${n ? " " + n : ""}, a equipe da Viva Nomads removeu a foto do seu perfil. A foto do perfil precisa ser o seu rosto. Você pode enviar outra foto quando quiser.`, cta: "Enviar outra foto", path: "/dashboard/conta/perfil" },
  parceiro_selo_nota_removido: { subject: "O selo de nota fiscal saiu da sua página", body: (n) => `Olá${n ? " " + n : ""}, uma denúncia de que a nota fiscal declarada não foi emitida foi considerada procedente pela equipe. O selo "Emite nota fiscal" saiu da sua página e da busca. O motivo está no seu painel; para revisar, fale com a Viva pela Central de Ajuda.`, cta: "Abrir o meu painel", path: "/dashboard/parceiro" },
  vinculo_parceiro_resposta: { subject: "O parceiro respondeu ao seu convite", body: (n) => `Olá${n ? " " + n : ""}, o parceiro respondeu ao convite para o seu imóvel. Veja a resposta em Parceiros do imóvel.`, cta: "Ver a resposta", path: "/dashboard/imoveis" },
  pedido_auto_confirmar: { subject: "Confirme o pedido de serviço do imóvel", body: (n) => `Olá${n ? " " + n : ""}, a Viva preparou um pedido para o parceiro fixo do seu imóvel. Confira o valor-base e confirme com 1 toque.`, cta: "Confirmar o pedido", path: "/dashboard/servicos" },
  pedido_auto_sem_resposta: { subject: "O parceiro ainda não respondeu", body: (n) => `Olá${n ? " " + n : ""}, o parceiro não respondeu ao pedido em 24 horas. Você pode esperar ou trocar de parceiro com 1 toque.`, cta: "Ver o pedido", path: "/dashboard/servicos" },
  pedido_auto_atualizado: { subject: "O pedido mudou de data", body: (n) => `Olá${n ? " " + n : ""}, a estadia foi remarcada e a janela do serviço mudou. Confira as novas datas no pedido.`, cta: "Ver o pedido", path: "/dashboard/parceiro" },
  pedido_auto_cancelado: { subject: "Pedido cancelado", body: (n) => `Olá${n ? " " + n : ""}, o contrato do imóvel foi encerrado e o pedido foi cancelado. Nada a fazer.`, cta: "Ver os pedidos", path: "/dashboard/parceiro" },
  saida_limpeza_dono: { subject: "Saída em 5 dias: combine a limpeza do imóvel", body: (n) => `Olá${n ? " " + n : ""}, o morador sai em 5 dias. Combine a limpeza do imóvel para depois da saída.`, cta: "Ver a estadia", path: "/dashboard/contratos" },
  saida_sem_parceiro: { subject: "Saída em 5 dias: quer agendar a limpeza?", body: (n) => `Olá${n ? " " + n : ""}, o morador sai em 5 dias e o imóvel não tem limpeza fixa. Peça um orçamento a um parceiro da cidade.`, cta: "Buscar limpeza", path: "/parceiros/buscar?categoria=limpeza" },
  internet_remedir: { subject: "Meça de novo a internet do seu imóvel", body: (n) => `Olá${n ? " " + n : ""}, a medição da internet do seu imóvel vence em cerca de 2 semanas. Meça de novo, conectado ao Wi-Fi do imóvel, para o anúncio continuar mostrando o número.`, cta: "Medir a internet", path: "/dashboard/imoveis" },
  vistoria_designada: { subject: "Um proprietário escolheu você para avaliar um imóvel", body: semFatos("vistoria_designada"), cta: "Responder", path: "/dashboard/parceiro/avaliacao" },
  vistoria_designado_dono: { subject: "Proposta de avaliação recebida", body: semFatos("vistoria_designado_dono"), cta: "Ver a avaliação", path: "/dashboard/imoveis" },
  vistoria_recusada_dono: { subject: "O avaliador recusou o pedido de avaliação", body: semFatos("vistoria_recusada_dono"), cta: "Escolher avaliador", path: "/dashboard/imoveis" },
  vistoria_sem_resposta_dono: { subject: "O avaliador não respondeu no prazo", body: semFatos("vistoria_sem_resposta_dono"), cta: "Escolher avaliador", path: "/dashboard/imoveis" },
  vistoria_proposta_expirada_dono: { subject: "O prazo para aceitar a proposta de avaliação terminou", body: semFatos("vistoria_proposta_expirada_dono"), cta: "Escolher avaliador", path: "/dashboard/imoveis" },
  vistoria_proposta_expirada: { subject: "A sua proposta de avaliação expirou", body: semFatos("vistoria_proposta_expirada"), cta: "Ver as avaliações", path: "/dashboard/parceiro/avaliacao" },
  vistoria_proposta_aceita: { subject: "A sua proposta de avaliação foi aceita", body: semFatos("vistoria_proposta_aceita"), cta: "Agendar a visita", path: "/dashboard/parceiro/avaliacao" },
  vistoria_agendada: { subject: "Visita de avaliação agendada", body: semFatos("vistoria_agendada"), cta: "Ver a visita", path: "/dashboard/imoveis" },
  vistoria_concordancia: { subject: "Concorda com a visita de avaliação?", body: semFatos("vistoria_concordancia"), cta: "Responder", path: "/dashboard/locacoes" },
  vistoria_concordancia_recusada: { subject: "O morador não pode na data da visita de avaliação", body: semFatos("vistoria_concordancia_recusada"), cta: "Ver a avaliação", path: "/dashboard/imoveis" },
  vistoria_avaliador_disponivel: { subject: "Já há avaliador para a avaliação do seu imóvel", body: semFatos("vistoria_avaliador_disponivel"), cta: "Escolher avaliador", path: "/dashboard/imoveis" },
  vistoria_lembrete: { subject: "A visita de avaliação é amanhã", body: semFatos("vistoria_lembrete"), cta: "Ver a visita", path: "/dashboard" },
  vistoria_ausencia: { subject: "Ausência na visita de avaliação", body: semFatos("vistoria_ausencia"), cta: "Ver a avaliação", path: "/dashboard" },
  calendario_conflito: { subject: "Datas do outro site cruzam um compromisso na Viva", body: (n) => `Olá${n ? " " + n : ""}, o calendário importado marcou como ocupadas datas em que o seu imóvel tem um compromisso na Viva. Nada foi cancelado: confira as datas e decida qual vale.`, cta: "Ver o calendário", path: "/dashboard/imoveis" },
  calendario_falha: { subject: "Não conseguimos ler o calendário importado", body: (n) => `Olá${n ? " " + n : ""}, tentamos ler o link do calendário do outro site 3 vezes seguidas, sem sucesso. Enquanto isso, as datas de lá não chegam aqui.`, cta: "Ver o calendário", path: "/dashboard/imoveis" },
  linkedin_vencendo: { subject: "Reconecte seu LinkedIn para manter o selo", body: (n) => `Olá${n ? " " + n : ""}, o selo "LinkedIn conectado" da sua conta vence em 30 dias. Para manter o selo, reconecte o LinkedIn em Conta.`, cta: "Reconectar", path: "/dashboard/conta" },
  preco_justo_acima: { subject: "Seu anúncio está sem o selo Preço justo", body: (n) => `Olá${n ? " " + n : ""}, o total por mês do seu anúncio na Viva ficou igual ou acima do mesmo imóvel no Airbnb (30 noites, com descontos, limpeza e taxas). Por isso o anúncio está sem o selo "Preço justo". Os valores estão abaixo. Só você recebe este aviso.`, cta: "Ver o preço", path: "/dashboard/imoveis" },
  linkedin_ja_conectado: { subject: "LinkedIn já conectado a outra conta", body: () => "Uma conta tentou conectar um LinkedIn que já está ligado a outra conta da Viva. A tentativa foi recusada; vale conferir se é a mesma pessoa com duas contas.", cta: "Abrir o atendimento", path: "/admin/atendimento" },
  vistoria_sem_avaliador: { subject: ASSUNTO_SEM_AVALIADOR, body: () => "Um pedido de avaliação de imóvel está aguardando avaliador: nenhum avaliador da cidade está disponível para o dono escolher.", cta: "Abrir a fila", path: "/admin/avaliadores" },
  vistoria_laudo_emitido: { subject: "O laudo de avaliação do seu imóvel saiu", body: semFatos("vistoria_laudo_emitido"), cta: "Ver o laudo", path: "/dashboard/imoveis" },
  vistoria_fora_da_busca: { subject: "Seu anúncio saiu da busca por um item de segurança", body: semFatos("vistoria_fora_da_busca"), cta: "Ver o que corrigir", path: "/dashboard/imoveis" },
  vistoria_ressalva_vencida: { subject: "O prazo da ressalva terminou", body: semFatos("vistoria_ressalva_vencida"), cta: "Pedir nova avaliação", path: "/dashboard/imoveis" },
  vistoria_vistoriado_expira: { subject: `A confirmação do nível do seu anúncio vence em ${AVISO_EXPIRACAO_DIAS} dias`, body: semFatos("vistoria_vistoriado_expira"), cta: "Pedir nova avaliação", path: "/dashboard/imoveis" },
  vistoria_strike: { subject: "Registro da verificação do seu imóvel", body: semFatos("vistoria_strike"), cta: "Ver o próximo passo", path: "/dashboard/imoveis" },
  vistoria_verificacao: { subject: "A Viva abriu uma verificação do seu imóvel", body: semFatos("vistoria_verificacao"), cta: "Ver a verificação", path: "/dashboard/imoveis" },
  vistoria_devolucao: { subject: "Devolução ao proprietário: contestação procedente", body: semFatos("vistoria_devolucao"), cta: "Ver a devolução", path: "/dashboard/parceiro/avaliacao" },
  vistoria_correcao_enviada: { subject: "O proprietário enviou a correção da ressalva", body: semFatos("vistoria_correcao_enviada"), cta: "Conferir a correção", path: "/dashboard/parceiro/avaliacao" },
  vistoria_fila_admin: { subject: "Novo item na fila da avaliação de imóveis", body: () => corpoDoAvisoDaFila(), cta: "Abrir a fila", path: "/admin/avaliadores" },
  internet_abaixo_medida: { subject: "A internet medida pelo morador ficou abaixo", body: (n) => `Olá${n ? " " + n : ""}, o morador mediu a internet na entrada e o resultado ficou abaixo da metade da sua última medição. Vale conferir o roteador ou a operadora e medir de novo.`, cta: "Ver o imóvel", path: "/dashboard/imoveis" },
  sugestao_parceiros_morador: { subject: "Precisa de ajuda com a mudança?", body: (n) => `Olá${n ? " " + n : ""}, separamos parceiros da cidade para a sua mudança. Peça um orçamento se quiser: nada é contratado sem você.`, cta: "Ver os parceiros", path: "/dashboard/locacoes" },
  documento_recebido: { subject: "Novo documento de imóvel para conferir", body: () => "Um proprietário enviou a documentação do imóvel. Há um item aguardando conferência na fila de moderação.", cta: "Conferir documento", path: "/admin/documentos" },
};
