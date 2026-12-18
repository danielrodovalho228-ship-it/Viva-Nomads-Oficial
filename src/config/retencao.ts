/*
  Prazos de guarda dos documentos por prefixo (Prompt 56, item 7) — constante ÚNICA.
  Todo prazo está "pendente – item 13 da Dra. Beatriz", menos a lista da portaria (90 dias depois do fim do contrato,
  Prompt 32). Nenhuma rotina apaga documento com prazo pendente: podeApagarDocumento() responde false para ele.
*/
import type { Prefixo } from "../lib/fiscal/prefixos.ts";

export const PENDENTE_ITEM_13 = "pendente – item 13 da Dra. Beatriz";

export interface PrazoRetencao {
  /** Dias de guarda depois do fim do contrato/pedido; null enquanto o prazo estiver pendente. */
  dias: number | null;
  situacao: typeof PENDENTE_ITEM_13 | "definido";
  origem?: string;
}

const pendente: PrazoRetencao = { dias: null, situacao: PENDENTE_ITEM_13 };

export const RETENCAO_DOCUMENTOS: Record<Prefixo, PrazoRetencao> = {
  ORC: pendente,
  "VN-CT": pendente,
  "VN-SV": pendente,
  REC: pendente,
  CAU: pendente,
  DEV: pendente,
  PRV: pendente,
  CND: pendente,
  PRT: { dias: 90, situacao: "definido", origem: "Prompt 32 (ocupantes da lista da portaria)" },
  ENC: pendente,
  INF: pendente,
  RPG: pendente,
  RSV: pendente,
  REG: pendente,
  NFSE: pendente,
  VIS: pendente,
  DOS: pendente,
};

/** Só um prazo definido permite apagar — e só depois de vencido. Prazo pendente: nunca. */
export function podeApagarDocumento(prefixo: Prefixo, diasDesdeOFim: number): boolean {
  const r = RETENCAO_DOCUMENTOS[prefixo];
  return r.situacao === "definido" && r.dias !== null && diasDesdeOFim > r.dias;
}

/* ── Inventário de dados pessoais (Prompt 58) ──────────────────────────────────────────────────────────────────────
  Fonte ÚNICA: toda tabela com coluna de dado pessoal e todo bucket privado aparecem aqui, com finalidade, prazo,
  gatilho e modo. A guarda (src/lib/minimizacao/inventario.test.ts) lê as migrações e falha se faltar algum.
  † = prazo proposto pela Viva (fase 1, aprovado pelo Daniel em 22/10). "pendente" = depende do item 13 da
  Dra. Beatriz: só entra no relatório simulado, nunca é apagado de verdade nesta fase.
*/
import type { ItemInventario } from "../lib/minimizacao/regras.ts";

type Base = Omit<ItemInventario, "id" | "origem" | "dado" | "finalidade">;
const CONTA: Base = { prazoDias: null, gatilho: "exclusao_conta", modo: "anonimizar", base: "pendente", fase: 2 };
const ESTADIA: Base = { prazoDias: null, gatilho: "fim_estadia", modo: "apagar", base: "pendente", fase: 2 };
const DISPUTA: Base = { prazoDias: null, gatilho: "fim_janela_disputa", modo: "apagar", base: "pendente", fase: 2 };
const FISCAL: Base = { prazoDias: null, gatilho: "fim_estadia", modo: "apagar", base: "pendente", fase: 2 };
const VERED_30: Base = { prazoDias: 30, gatilho: "decisao_admin", modo: "apagar", base: "proposta", fase: 1 };
const i = (id: string, origem: string, dado: string, finalidade: string, b: Base, fica?: string): ItemInventario => ({ id, origem, dado, finalidade, ...b, ...(fica ? { fica } : {}) });

export const INVENTARIO: ItemInventario[] = [
  // ── Fase 1, modo REAL (não depende de prazo jurídico) ──
  i("inquilino-docs/recusado", "bucket:inquilino-docs", "documento de identidade, renda e vínculo da candidatura recusada", "o dono decidir a candidatura", { ...VERED_30, gatilho: "recusa_dono" }, "veredito do lead (recusado, data, quem decidiu) + tipo e data de envio"),
  i("qualificacao/documento", "bucket:property-docs", "documento do imóvel enviado em /qualificar", "a equipe conferir o vínculo nome↔imóvel", VERED_30, "veredito (status, motivo, data, quem decidiu) + referência"),
  i("matricula/arquivo", "bucket:property-docs", "matrícula e documento do caso especial (conferência de titularidade)", "a equipe conferir a titularidade", VERED_30, "veredito (resultado, motivo, data, quem decidiu) + campos conferidos"),
  // ── Fase 2 / pendente (só relatório simulado) ──
  i("inquilino-docs/aceito", "bucket:inquilino-docs", "documento da candidatura aceita", "base do contrato", ESTADIA),
  i("documentos_inquilino", "public.documentos_inquilino", "caminho e hash do documento da candidatura", "ligar o arquivo à candidatura", ESTADIA, "tipo, data de envio e o veredito"),
  i("profiles", "public.profiles", "nome, e-mail, telefone, CPF/CNPJ, data de nascimento, bio, cidade, foto, local de trabalho", "a conta", CONTA),
  i("avatars", "bucket:avatars", "foto de perfil", "mostrar quem é a pessoa", CONTA),
  // FOTO-PERFIL-B (E13): a fila de revisão guarda o caminho da foto e o motivo da remoção (lista fechada).
  i("fotos_perfil_revisao", "public.fotos_perfil_revisao", "caminho da foto de perfil enviada, situação da revisão e motivo da remoção", "conferir que a foto é o rosto do titular adulto", CONTA),
  // E1362 (compartilhamento da simulação): o link só de leitura. A folha não tem dado da pessoa; o autor liga o link à
  // conta só para ele deixar de abrir quando a conta é apagada (a página confere profiles.apagada_em).
  i("simulacoes_compartilhadas", "public.simulacoes_compartilhadas", "token do link, a folha da simulação (números do imóvel, sem dado da pessoa) e o autor", "a pessoa compartilhar a simulação com quem quiser", CONTA, "nada na página pública; com a conta apagada, o link deixa de abrir"),
  // Segurança F2c (0419): os aparelhos que a conta já usou, os alertas de aparelho novo e a trava do dinheiro.
  i("aparelhos_conhecidos", "public.aparelhos_conhecidos", "o rótulo dos aparelhos que a conta já usou (navegador e sistema)", "avisar de uma entrada num aparelho novo", CONTA),
  i("alertas_aparelho", "public.alertas_aparelho", "o aparelho e a hora de cada entrada num aparelho novo, e a resposta (Fui eu / Não fui eu)", "a pessoa confirmar se a entrada foi dela", CONTA),
  i("travas_dinheiro", "public.travas_dinheiro", "desde quando as mudanças de dinheiro estão paradas", "proteger o dinheiro depois de um \"Não fui eu\"", CONTA),
  i("tenant_verifications", "public.tenant_verifications", "veredito da identidade (CAF: semáforo, confere nome/CPF)", "confiança", CONTA, "só o veredito; a Viva não grava imagem de documento nem selfie"),
  i("messages", "public.messages", "mensagens do chat", "conversa entre as partes", DISPUTA),
  // E445 item 5: foto ou PDF enviado no chat (bucket privado; só as partes abrem, por URL assinada de 10 min).
  i("mensagens-anexos", "bucket:mensagens-anexos", "foto ou PDF enviado no chat", "conversa entre as partes", DISPUTA),
  i("mensagens_anexos", "public.mensagens_anexos", "caminho, tipo, tamanho e hash do anexo do chat", "ligar o arquivo à mensagem", DISPUTA),
  // E1470 F1 (0406): as fotos do chamado da estadia (bucket privado; só as duas partes abrem, por URL assinada de 10 min).
  i("chamados-fotos", "bucket:chamados-fotos", "foto do problema enviada no chamado da estadia", "o proprietário ver o problema e o acerto da saída", DISPUTA),
  i("service_order_fotos", "public.service_order_fotos", "caminho, tipo e tamanho da foto do chamado e quem a enviou", "ligar a foto ao chamado", DISPUTA),
  i("service_order_messages", "public.service_order_messages", "mensagens de ordem de serviço", "conversa do serviço", DISPUTA),
  i("conferencia", "bucket:conferencia", "fotos e laudo da vistoria de entrada e saída", "prova da vistoria", DISPUTA),
  i("conferencia_itens", "public.conferencia_itens", "descrição e caminho da foto da vistoria", "prova da vistoria", DISPUTA),
  i("conferencia_conforto", "public.conferencia_conforto", "resposta do morador ao padrão mínimo (texto e foto)", "prova da vistoria de entrada (59)", DISPUTA),
  // Prompt 62-B1: avaliação do imóvel por avaliador credenciado. Contas is_teste ficam fora das métricas e do rodízio real.
  i("avaliadores_credenciamento", "public.avaliadores_credenciamento", "número de credenciado, cidade, motivo das decisões, relações declaradas (donos e imóveis), link do portfólio, o termo assinado (hash e texto), o critério de descredenciamento e a resposta do avaliador (0313, E648)", "credenciar o avaliador e impedir avaliação com vínculo", CONTA, "o número de credenciado e as avaliações feitas (contagem)"),
  i("avaliadores", "bucket:avaliadores", "portfólio ou referência enviada no credenciamento", "a Viva conferir a experiência do avaliador", CONTA),
  i("vistoria_pedidos", "public.vistoria_pedidos", "pedido de avaliação (imóvel, dono, morador do imóvel ocupado, agenda, concordância, registro de pagamento direto)", "designar, agendar e registrar a avaliação", DISPUTA),
  i("vistoria_conduta", "public.vistoria_conduta", "notas e comentário de conduta (dono → avaliador; avaliador → acesso)", "nota de conduta pública do avaliador", CONTA, "a média de conduta do avaliador"),
  i("vistoria_auditoria", "public.vistoria_auditoria", "revisão interna do laudo e o motivo", "auditar os avaliadores (fração interna)", DISPUTA),
  i("vistoria_fila_admin", "public.vistoria_fila_admin", "pendências da equipe (sem avaliador, suspensão, proposta de descredenciamento) com motivo", "operação da rede de avaliadores", DISPUTA),
  // Prompt 50: a data em que cada papel ativou (some com a conta) e a análise humana da verificação (motivo e decisão).
  // 63-B: selo "LinkedIn conectado" — só o hash do identificador do LinkedIn, a data e a validade (12 meses); nada do
  // perfil. Vale enquanto conectado; desconectar apaga a linha, e excluir a conta apaga junto.
  i("confianca_linkedin", "public.confianca_linkedin", "hash do identificador do LinkedIn, data da conexão e validade (sem nome, link nem foto)", "selo de confiança \"LinkedIn conectado\" (63-B)", CONTA, "nada: desconectar apaga a linha"),
  // 63-B (decisão do Daniel, 23/10): redes da própria pessoa, PRIVADAS (só ela e a equipe), atrás de REDES_USUARIO_ATIVO.
  i("perfil_redes", "public.perfil_redes", "endereços do Instagram, Facebook e TikTok da própria pessoa (privados)", "a pessoa guardar as próprias redes; nunca aparecem para outro usuário", CONTA),
  i("ativacoes", "public.ativacoes", "data em que cada papel da pessoa ativou (morador, proprietário, parceiro)", "checklist de ativação e funil (Prompt 50)", CONTA),
  i("verificacao_revisoes", "public.verificacao_revisoes", "motivo da reprovação automática, decisão e observação da equipe", "análise humana da verificação de identidade (Prompt 50)", CONTA, "o laudo da revisão em tenant_verifications"),
  // Prompt 62-B2: execução da avaliação. Fotos e laudo ficam enquanto o laudo vale + a janela de disputa (prazo pendente,
  // item 13: até lá nada é apagado). dB(A) e prova de local da internet são só internos. Strikes saem aos 12 meses.
  i("vistoria_checklist", "public.vistoria_checklist", "respostas do checklist e observação do avaliador", "laudo de avaliação do imóvel (62-B2)", DISPUTA),
  i("vistoria_checklist_fotos", "public.vistoria_checklist_fotos", "caminho das fotos da avaliação (1 por cômodo + 1 por item não conforme)", "laudo de avaliação do imóvel (62-B2)", DISPUTA),
  i("avaliacao-imovel", "bucket:avaliacao-imovel", "fotos da avaliação do imóvel (sem pessoas, sem pertences, sem EXIF)", "laudo de avaliação do imóvel (62-B2)", DISPUTA),
  i("vistoria_medicoes", "public.vistoria_medicoes", "dB(A) com data e hora e medição de internet com prova de local (distância em metros, sem coordenadas) — só internos", "apoio interno do laudo (nunca publicado)", DISPUTA),
  i("vistoria_laudos", "public.vistoria_laudos", "resultado, nível sustentado, resumo e motivo da contestação", "laudo de avaliação do imóvel e \"· vistoriado\" (62-B2)", DISPUTA, "o registro VIS (número, versão, hash) em documentos_registro"),
  i("proprietario_strikes", "public.proprietario_strikes", "registro de verificação reprovada ou ressalva vencida do proprietário", "escada de strikes (59.1 item 7)", { prazoDias: 365, gatilho: "sem_gatilho_automatico", modo: "apagar", base: "proposta", fase: 2 }, "nada (apagado aos 12 meses pelo cron da avaliação)"),
  i("vistoria_devolucoes", "public.vistoria_devolucoes", "valor a devolver ao dono e a confirmação do recebimento", "\"quem perde paga\" na contestação", DISPUTA),
  i("vistoria_bloqueios", "public.vistoria_bloqueios", "anúncio fora da busca ou republicação só com laudo, com o motivo", "segurança grave e escada de strikes", DISPUTA),
  i("conforto_pendencias", "public.conforto_pendencias", "texto do morador e motivo da contestação", "pendência do padrão mínimo (59)", DISPUTA),
  i("conferencia_laudos", "public.conferencia_laudos", "caminho do laudo", "prova da vistoria", DISPUTA),
  i("conferencia_respostas", "public.conferencia_respostas", "motivo da contestação", "prova da vistoria", DISPUTA),
  i("conferencia_item_respostas", "public.conferencia_item_respostas", "motivo da contestação e caminho da foto, por item (check-in, tela 5)", "prova da vistoria", DISPUTA),
  i("conferencia_correcoes", "public.conferencia_correcoes", "texto da correção", "prova da vistoria", DISPUTA),
  i("vistoria_fotos", "public.vistoria_fotos", "fotos da vistoria (antiga)", "prova da vistoria", DISPUTA),
  i("vistoria-fotos", "bucket:vistoria-fotos", "fotos da vistoria (antiga)", "prova da vistoria", DISPUTA),
  i("vistoria_itens", "public.vistoria_itens", "observação da vistoria", "prova da vistoria", DISPUTA),
  // E1387 F2 (0422): a vistoria guiada pelo app. Fotos e vídeos só da câmara do app, bucket privado sem política (só o
  // servidor emite link assinado: 2 h para enviar, 300 s para ler); o que não se confirma em 15 min sai pela rotina.
  i("vistoria-guiada", "bucket:vistoria-guiada", "fotos e vídeos da vistoria guiada, tirados pela câmara do app", "prova da vistoria de entrada e saída", DISPUTA),
  i("vistoria_guiada_midias", "public.vistoria_guiada_midias", "caminho, tipo, tamanho, hash e hora da foto ou do vídeo da vistoria guiada e quem a enviou", "ligar o arquivo ao item da vistoria", DISPUTA),
  // §61 (B2): a localização (só dentro/fora do raio, precisão e horas, por conta) tem o MESMO prazo das mídias; a mesma
  // rotina apaga. f2-servidor.5: o cômodo guarda o motivo de não vistoriado, texto da pessoa que a outra parte lê.
  i("vistoria_guiada_localizacoes", "public.vistoria_guiada_localizacoes", "se a pessoa estava dentro do raio do imóvel (sim/não), a precisão e as horas, por conta; nunca coordenadas", "mostrar \"dentro do raio\" nas fotos da vistoria", DISPUTA),
  i("vistoria_guiada_comodos", "public.vistoria_guiada_comodos", "nome do cômodo do modelo e, se marcado não vistoriado, o motivo escrito pela captura (filtrado como as mensagens)", "o registro dizer porque o cômodo não foi vistoriado", DISPUTA),
  // f2-servidor.6 (§63): a resposta da conferência a um cômodo marcado, com o motivo da contestação (texto da pessoa).
  i("vistoria_guiada_conferencias_comodos", "public.vistoria_guiada_conferencias_comodos", "a resposta da conferência a um cômodo não vistoriado (aceito/contestado), o motivo da contestação (filtrado como as mensagens), quem respondeu e as horas", "a contestação do cômodo não vistoriado e a sua divergência", DISPUTA),
  i("vistoria_guiada_registros", "public.vistoria_guiada_registros", "o retrato imutável da vistoria guiada (cômodos, itens, estados, mídias) e o motivo de uma nova versão", "o registro aceito pelas duas partes", DISPUTA),
  i("contrato_ficha_resumo", "public.contrato_ficha_resumo", "dia de vencimento e, da conta de recebimento, o nome do titular, o final do documento e da conta/Pix, e o registro da autorização expressa quando a conta é de terceiro (nunca o documento nem a conta inteiros)", "ficha-resumo do contrato (E634; atrás da chave FICHA_RESUMO_ATIVA)", DISPUTA),
  i("fotos_repetidas_alertas", "public.fotos_repetidas_alertas", "as duas fotos (caminhos), as duas contas, a distância do hash e o estado do alerta de foto igual à de outro anúncio (só o admin lê)", "travar a publicação até conferir a matrícula (E640 b)", DISPUTA),
  i("cobranca_mensal_parcelas", "public.cobranca_mensal_parcelas", "cronograma mensal do contrato longo: vencimento, valor da parcela, taxa e o registro do pagamento (morador) e da confirmação (dono)", "livro de pagamentos mensais (E641; atrás da chave COBRANCA_MENSAL_ATIVA)", DISPUTA),
  i("caucao_prazos", "public.caucao_prazos", "dia do check-out, datas do parecer do dono, da liberação integral, da devolução e da pendência da caução do contrato", "prazos da caução (E637; atrás da chave CAUCAO_PRAZOS_ATIVA)", DISPUTA),
  i("caucao_desconto_itens", "public.caucao_desconto_itens", "itens do desconto da caução (cômodo, valor, caminhos das fotos de entrada e saída e do comprovante, contestação do morador)", "desconto da caução item a item, sempre com prova (E637)", DISPUTA),
  i("caucao_dossies", "public.caucao_dossies", "versões do dossiê da caução: o caminho do PDF (os nomes das partes, as fotos e os valores, nunca contato nem documento), o número e as marcas", "o dossiê que as partes levam à disputa da caução (E1261 PR 3)", DISPUTA),
  i("contrato_ocupantes", "public.contrato_ocupantes", "nome e documento dos ocupantes", "lista da portaria", { prazoDias: 90, gatilho: "fim_estadia", modo: "apagar", base: "legal", fase: 2 }, "nada (já apagado pelo cron do Prompt 32)"),
  i("triagem_vinculos", "public.triagem_vinculos", "tipo do comprovante de vínculo, situação da conferência, motivo da recusa e validade (sem valores)", "selo Morador verificado para o dono (52)", { prazoDias: null, gatilho: "exclusao_conta", modo: "apagar", base: "pendente", fase: 2 }, "prazo pendente do parecer do item 13 (Dra. Beatriz)"),
  i("triagem-vinculos", "bucket:triagem-vinculos", "arquivo do comprovante de vínculo (carta da residência/programa, do empregador ou contracheque)", "a equipe conferir o vínculo (52)", { prazoDias: null, gatilho: "decisao_admin", modo: "apagar", base: "pendente", fase: 2 }, "prazo pendente do parecer do item 13 (Dra. Beatriz)"),
  i("respostas_rapidas", "public.respostas_rapidas", "título e texto das respostas salvas do dono (sem contato: o filtro bloqueia)", "responder nas conversas com 1 toque (55-E2)", CONTA),
  i("mensagens_programadas", "public.mensagens_programadas", "texto das mensagens programadas do dono por estadia (sem contato: o filtro bloqueia)", "enviar na conversa da estadia no horário marcado (55-E2)", { prazoDias: null, gatilho: "fim_estadia", modo: "apagar", base: "pendente", fase: 2 }, "a mensagem enviada continua em messages (mesma regra da conversa)"),
  i("estadia_convidados", "public.estadia_convidados", "e-mail de quem vai morar junto", "acesso só leitura à estadia (61-B)", { prazoDias: 30, gatilho: "fim_estadia", modo: "apagar", base: "proposta", fase: 2 }, "nada (apagado pelo cron da estadia)"),
  i("push_adiados", "public.push_adiados", "título e texto genérico do push adiado pelo silêncio", "entregar às 7h o aviso que caiu entre 22h e 7h (44)", { prazoDias: 1, gatilho: "sinal_processado", modo: "apagar", base: "proposta", fase: 2 }, "nada (apagado ao enviar)"),
  i("contrato_assinaturas", "public.contrato_assinaturas", "IP e hash da assinatura", "prova da assinatura", FISCAL),
  i("contrato_aditivo_assinaturas", "public.contrato_aditivo_assinaturas", "IP e hash da assinatura do aditivo", "prova da assinatura", FISCAL),
  i("contratos", "public.contratos", "instrução de saída copiada do dono na 1ª assinatura (texto livre, E662) e demais dados do contrato", "registro da estadia (o texto não pode mudar no meio da estadia)", ESTADIA),
  i("contrato_notas", "public.contrato_notas", "notas do contrato", "registro da estadia", ESTADIA),
  i("contrato_encerramento_pedidos", "public.contrato_encerramento_pedidos", "motivo e texto do encerramento", "registro da estadia", ESTADIA),
  i("documentos_fiscais", "public.documentos_fiscais", "nome, documento e endereço das partes; PDF", "obrigação fiscal", FISCAL),
  i("documentos", "bucket:documentos", "PDFs de recibos e documentos fiscais", "obrigação fiscal", FISCAL),
  // Central, fatia 0 (0396): não se edita nem se apaga (gatilhos). O prazo de guarda é o da lei (item 13); até lá, nada sai.
  i("revisoes_anuncio", "public.revisoes_anuncio", "o envio do anúncio para a revisão, a decisão da equipe (quem e quando) e o motivo escrito ao devolver", "rever o anúncio novo antes de ir ao ar e dizer ao dono o que corrigir", { prazoDias: null, gatilho: "exclusao_conta", modo: "apagar", base: "pendente", fase: 2 }, "nada (sai em cascata com o anúncio)"),
  i("registo_acoes_equipe", "public.registo_acoes_equipe", "nome de quem da equipe decidiu, o rótulo do alvo (anúncio, documento, conta) e o motivo escrito", "prova de quem da equipe mexeu no quê (registo de acções)", { prazoDias: null, gatilho: "criacao", modo: "apagar", base: "pendente", fase: 2 }),
  i("documentos_registro", "public.documentos_registro", "caminho do arquivo do documento registrado", "conferência pública do documento (56)", FISCAL),
  i("documents", "public.documents", "nome e contato do inquilino (legado)", "documentos antigos", FISCAL),
  i("leads", "public.leads", "motivo da recusa e dados da candidatura", "decidir a candidatura", ESTADIA, "veredito (aceito/recusado, data, quem decidiu)"),
  i("pedidos_moradia", "public.pedidos_moradia", "apresentação, motivo e destino (lat/lng arredondados)", "pedido de moradia", CONTA),
  i("respostas_pedido", "public.respostas_pedido", "mensagem da resposta", "pedido de moradia", CONTA),
  i("propostas", "public.propostas", "texto da recusa", "proposta", CONTA),
  i("proposta_versoes", "public.proposta_versoes", "mensagem da proposta", "proposta", CONTA),
  i("avaliacoes", "public.avaliacoes", "comentários", "avaliação pública", CONTA),
  i("avaliacao_respostas", "public.avaliacao_respostas", "resposta do dono", "avaliação pública", CONTA),
  i("recebimento_pix", "public.recebimento_pix", "chave Pix (CPF, CNPJ, e-mail ou celular)", "receber o valor mensal direto do morador", CONTA),
  i("avaliacao_contestacoes", "public.avaliacao_contestacoes", "motivo da contestação", "moderação", CONTA),
  i("reviews", "public.reviews", "comentário (legado)", "avaliação", CONTA),
  i("property_reviews", "public.property_reviews", "nome do autor e comentário", "avaliação", CONTA),
  i("parceiro_avaliacoes", "public.parceiro_avaliacoes", "texto da avaliação, notas por critério, etiquetas e, em texto livre, a nota privada de cada parte e a da Viva (0323, E679)", "avaliação do parceiro", CONTA),
  i("parceiros", "public.parceiros", "documento, razão social, telefone, dados de recebimento, base (lat/lng)", "o parceiro atender e receber", CONTA),
  i("parceiros-midia", "bucket:parceiros", "foto, capa e galeria do parceiro (públicas)", "página do parceiro", CONTA),
  i("parceiro_galeria", "public.parceiro_galeria", "caminho da foto da galeria", "página do parceiro", CONTA),
  i("parceiro_solicitacoes", "public.parceiro_solicitacoes", "nome, e-mail, documento, telefone", "análise do pedido de parceria", { prazoDias: null, gatilho: "decisao_admin", modo: "apagar", base: "pendente", fase: 2 }),
  i("parceiro_pedidos", "public.parceiro_pedidos", "descrição do pedido", "o serviço", ESTADIA),
  i("parceiro-entregas", "bucket:parceiro-entregas", "entregas e nota do parceiro", "prova da entrega", DISPUTA),
  i("parceiro_entregas", "public.parceiro_entregas", "caminho do arquivo entregue", "prova da entrega", DISPUTA),
  i("parceiro_servicos", "public.parceiro_servicos", "descrição do serviço", "catálogo do parceiro", CONTA),
  i("servicos_adicionais", "public.servicos_adicionais", "nome e descrição", "serviço", ESTADIA),
  i("servicos_pedidos", "public.servicos_pedidos", "observação", "serviço", ESTADIA),
  i("fotografo_pedidos", "public.fotografo_pedidos", "observação", "pedido de fotógrafo", ESTADIA),
  i("pets_inquilino", "public.pets_inquilino", "nome e observações do pet", "candidatura com pet", CONTA),
  i("pets-fotos", "bucket:pets-fotos", "foto do pet e carteira de vacina", "candidatura com pet", CONTA),
  i("internet_medicoes/morador", "public.internet_medicoes", "medição de internet do morador (velocidades, distância em metros, data)", "sinal de qualidade para o dono (Prompt 57)", { prazoDias: 0, gatilho: "sinal_processado", modo: "apagar", base: "proposta", fase: 2 }, "o sinal (abaixo de 50% ou não) no aviso ao dono"),
  i("internet_medicoes/dono", "public.internet_medicoes", "medição de internet do dono (velocidades, distância em metros, data)", "mostrar a internet medida no anúncio", { prazoDias: 0, gatilho: "remocao_anuncio", modo: "apagar", base: "proposta", fase: 2 }, "nada: sai com o anúncio (on delete cascade)"),
  i("preco_justo_airbnb", "public.preco_justo_airbnb", "número do anúncio do imóvel no Airbnb (nunca o link), a conferência de cidade e quartos e o total de 30 noites lá (E399-C pacote 2)", "selo \"Preço justo\" (E399-C)", { prazoDias: 0, gatilho: "remocao_anuncio", modo: "apagar", base: "proposta", fase: 2 }, "nada: sai com o anúncio (on delete cascade)"),
  i("anuncio-videos", "bucket:anuncio-videos", "vídeo curto do anúncio (privado; público só se o anúncio está publicado)", "anúncio (ordem 8681ae95)", { prazoDias: 0, gatilho: "remocao_anuncio", modo: "apagar", base: "proposta", fase: 2 }, "nada: sai com o anúncio"),
  i("property-photos", "bucket:property-photos", "fotos do anúncio (públicas)", "anúncio", { prazoDias: 0, gatilho: "remocao_anuncio", modo: "apagar", base: "proposta", fase: 1 }, "o hash da foto (antifraude, exceção aprovada)"),
  i("imovel_instrucoes_chegada", "public.imovel_instrucoes_chegada", "observações de chegada", "a estadia", CONTA),
  i("conferencia_laudos_retirados", "public.conferencia_laudos_retirados", "registro dos laudos retirados ou trocados pelo autor (caminho do PDF, quem, quando)", "a estadia", CONTA),
  i("chamados", "public.chamados", "nome e e-mail do visitante", "atendimento", CONTA),
  i("chamado_mensagens", "public.chamado_mensagens", "mensagens e anexos do atendimento", "atendimento", CONTA),
  i("chamados-bucket", "bucket:chamados", "anexos do atendimento (sem uso no código)", "atendimento", CONTA),
  i("caixa_socios", "public.caixa_socios", "texto, arquivo e texto extraído", "caixa dos sócios", CONTA),
  i("caixa-socios", "bucket:caixa-socios", "áudio, PDF e DOCX dos sócios", "caixa dos sócios", CONTA),
  i("agentes_conversas", "public.agentes_conversas", "texto do chat de IA do admin", "operação", CONTA),
  i("agentes_memoria", "public.agentes_memoria", "fatos guardados pela IA do admin", "operação", CONTA),
  i("agentes_ordens", "public.agentes_ordens", "texto das ordens", "operação", CONTA),
  i("leads_empresas", "public.leads_empresas", "nome, e-mail, mensagem", "contato comercial", CONTA),
  i("parceiros_interesse", "public.parceiros_interesse", "nome, WhatsApp, e-mail", "interesse em ser parceiro", CONTA),
  i("fotografos_contato", "public.fotografos_contato", "e-mail e WhatsApp", "contato de fotógrafo", CONTA),
  i("garantias", "public.garantias", "nome e observação", "garantia do contrato", ESTADIA),
  i("pagamentos_bloco", "public.pagamentos_bloco", "observação do pagamento", "financeiro", FISCAL),
  i("visitas_video", "public.visitas_video", "motivo da visita", "visita", ESTADIA),
  i("exclusao_conta_pedidos", "public.exclusao_conta_pedidos", "hash do e-mail e do IP", "prova do pedido de exclusão", { prazoDias: null, gatilho: "exclusao_conta", modo: "apagar", base: "pendente", fase: 2 }),
  i("eventos", "public.eventos", "sessão e utm (analytics)", "métricas", { prazoDias: 548, gatilho: "sem_gatilho_automatico", modo: "apagar", base: "proposta", fase: 2 }, "nada (já apagado aos 18 meses pelo pg_cron da 0067)"),
  i("push_tokens", "public.push_tokens", "token do aparelho", "aviso no app", CONTA),
  i("qa_entradas", "public.qa_entradas", "conta de teste e hash do IP (QA-LOGIN-B)", "auditoria da entrada da QA", { prazoDias: null, gatilho: "sem_gatilho_automatico", modo: "apagar", base: "pendente", fase: 2 }),
  i("limites_uso", "public.limites_uso", "chave com uid ou hash do IP", "limite de uso", { prazoDias: null, gatilho: "sem_gatilho_automatico", modo: "apagar", base: "pendente", fase: 2 }),
  // E1399 (ORDEM-DUET-2323, decisão do Gerente): 7 dias desde a criação; a rotina diária apaga (só contas de teste têm esta caixa).
  i("emails_teste", "public.emails_teste", "e-mails das contas de teste", "o QA ler os e-mails enviados", { prazoDias: 7, gatilho: "criacao", modo: "apagar", base: "proposta", fase: 1 }, "nada"),
  i("pedidos_ajuda_publicacao", "public.pedidos_ajuda_publicacao", "observação do dono", "ajuda para publicar", CONTA),
  // E293 P7: itens que estavam fora do inventário, e o prazo de 90 dias † do registro técnico da IA (fase 2: por ora só
  // o relatório simulado conta o que sairia; apagar de verdade espera a decisão de ligar a fase 2).
  i("ia_chamadas", "public.ia_chamadas", "registro técnico da chamada de IA e erro_resumo (até 300 caracteres do erro do fornecedor)", "diagnóstico da IA no admin", { prazoDias: 90, gatilho: "criacao", modo: "apagar", base: "proposta", fase: 2 }, "nada"),
  i("ai_generations", "public.ai_generations", "quem gerou um texto de anúncio por IA e quando (sem o texto gerado)", "limite diário de gerações", CONTA, "nada (sai em cascata com a conta)"),
  i("push_envios", "public.push_envios", "contagem de cada envio de push por pessoa", "diagnóstico do push no admin", { prazoDias: 30, gatilho: "criacao", modo: "apagar", base: "proposta", fase: 2 }, "nada (já apagado aos 30 dias pela rotina de atendimento, corteRetencaoPushEnvios)"),
  // E293 P1: dos proprietários só o veredito (nome/CPF conferem, fração, quantos); ônus sem credor. Ao sair o arquivo,
  // saem também campos_extraidos, onus, matricula_numero e cartorio (LIMPEZA_MATRICULA_ELIMINADA).
  i("property_ownership_checks", "public.property_ownership_checks", "número da matrícula, cartório, veredito por proprietário (sem nome nem CPF), tipos de ônus (sem credor) e motivo", "titularidade", CONTA, "veredito (resultado, motivo e CAF ok); o resto sai junto com o arquivo"),
  i("qualification_checklists", "public.qualification_checklists", "caminho do documento do imóvel", "qualificação", CONTA, "veredito"),
  i("tempos_deslocamento", "public.tempos_deslocamento", "chave com lat/lng do local de trabalho digitado", "tempo até o trabalho (37)", CONTA),
  // DESTINO-PESSOAL-B: o "Outro local" da pessoa logada (rótulo sem número, ponto com 3 casas). Só ela lê; sai com a conta.
  i("destinos_pessoais", "public.destinos_pessoais", "rótulo e ponto (3 casas) do local de trabalho ou estudo que a pessoa usou na busca", "tempo até o local na busca e o agregado do admin (só regiões com 5+ pessoas)", { prazoDias: null, gatilho: "exclusao_conta", modo: "apagar", base: "pendente", fase: 2 }),
  i("destinos_nao_achados", "public.destinos_nao_achados", "nome do lugar e cidade pedidos em 'Não achei meu local'", "a equipe cadastrar a âncora", CONTA, "nome do lugar e cidade, sem quem pediu"),
  // Prompt 51 F1: o motivo da saída (opcional) e o texto livre (só a equipe lê). Na exclusão da conta o user_id vira nulo.
  i("saidas_motivos", "public.saidas_motivos", "motivo da saída e texto livre opcional", "entender por que as pessoas saem (painel de qualidade)", { prazoDias: 365, gatilho: "sem_gatilho_automatico", modo: "anonimizar", base: "proposta", fase: 2 }, "papel, motivo e data, sem identificação (estatística)"),
  // FOTO-NA-HORA-B: token de captura (hash) com a foto da prova tirada com ele, e o link "Continuar no celular" (hash).
  // A rotina dos prazos (prazos-59-servidor, passo D) apaga os dois com mais de 1 dia; saem em cascata com a conta.
  i("prova_capturas", "public.prova_capturas", "hash do token de captura, item, caminho e hash perceptual da foto da prova feita na hora", "provar que a foto do item foi feita na hora, uma vez só", { prazoDias: 1, gatilho: "sem_gatilho_automatico", modo: "apagar", base: "proposta", fase: 2 }, "a prova gravada em nivel_itens (caminho, hora da captura, hash)"),
  i("prova_links_celular", "public.prova_links_celular", "hash do link de uso único, item e dono", "abrir a câmera do item no celular do próprio dono", { prazoDias: 1, gatilho: "sem_gatilho_automatico", modo: "apagar", base: "proposta", fase: 2 }, "nada"),
  // E293 (05/11): tabelas criadas depois da auditoria. Prazo pendente (decisão do Daniel, item 13): só relatório simulado.
  i("avisos", "public.avisos", "avisos do sino por pessoa (evento, título, link e, no aviso de mensagem, prévia de até 140 caracteres do que a pessoa escreveu)", "mostrar e resolver o aviso na central", { prazoDias: null, gatilho: "exclusao_conta", modo: "apagar", base: "pendente", fase: 2 }, "nada (sai em cascata com a conta)"),
  i("moderacao_ofensas", "public.moderacao_ofensas", "registro de mensagem ofensiva enviada (autor, conversa e o termo)", "a moderação revisar o caso", { prazoDias: null, gatilho: "decisao_admin", modo: "apagar", base: "pendente", fase: 2 }, "a revisão (data e quem revisou)"),
  // E1418 F3 (0409): a lista de interessados da cidade sem anúncios. O e-mail serve só para o aviso da primeira casa; a
  // rotina diária apaga a linha logo depois do envio, e o link do próprio e-mail apaga antes. Não há conta ligada.
  // §38 (coordenador, 18/12): numa cidade que nunca abre, o e-mail não fica para sempre. Prazo máximo de 12 meses desde a
  // inscrição (PRAZO_INTERESSADO_DIAS, pedidos/interessados.ts); o mesmo cron diário (interessados-servidor.ts) apaga as
  // linhas vencidas de verdade, antes de avisar. Aqui fica o prazo declarado (o relatório da eliminação conta-o).
  i("interessados_cidade", "public.interessados_cidade", "e-mail, cidade e estado de quem pediu o aviso da primeira casa", "avisar uma vez quando a primeira casa da cidade entrar (no máximo 12 meses)", { prazoDias: 365, gatilho: "criacao", modo: "apagar", base: "proposta", fase: 2 }, "nada"),
  i("denuncias_anuncio", "public.denuncias_anuncio", "motivo e texto da denúncia de anúncio", "o atendimento analisar a denúncia", { prazoDias: 365, gatilho: "decisao_admin", modo: "apagar", base: "proposta", fase: 2 }, "o estado da denúncia no chamado"),
];

/*
  E293 P3 — colunas jsonb. A guarda por nome de coluna (inventario.test.ts) não enxerga o que entra DENTRO de um jsonb, e
  foi por aí que a leitura do modelo (matrícula e documento) ficou guardada além do desenho. Toda coluna jsonb das
  migrações precisa estar em uma das duas listas abaixo; coluna nova sem decisão quebra o teste.
*/

/** jsonb que recebe saída de FORNECEDOR (modelo de IA, CAF, OSM/Mapbox, Google, Resend): o que fica nela. */
export const JSONB_DE_FORNECEDOR: Record<string, string> = {
  "property_ownership_checks.campos_extraidos": "modelo de IA (matrícula): só o veredito por proprietário (nome/CPF conferem, fração, quantos), sem nome nem documento (E293 P1); sai junto com o arquivo",
  "property_ownership_checks.onus": "modelo de IA (matrícula): tipo do ônus e se é em favor de terceiro, sem credor (E293 P1); sai junto com o arquivo",
  "qualification_checklists.conferencia": "modelo de IA (documento do imóvel): veredito da leitura em sim/não e contagens, checklist, motivos, conferidor e modelo (E293 P2); trilhas antigas com `leitura` bruta estão listadas para limpeza",
  "tenant_verifications.caf_result": "CAF/Certta: resultado (risco, identidade, documento, prova de vida) e `notes` com motivos do fornecedor; vale 12 meses (E293 P5 pendente: id da transação e códigos fixos)",
  "proximidades_cep.itens": "OSM (Overpass) ou Mapbox: lugares próximos do CEP, cache de 30 dias na leitura (E293 P6: Mapbox e linhas velhas listadas)",
  "properties.google_places": "Google Places: nenhum código grava hoje (coluna legada); destino decidido no E293 P4",
  "documentos_fiscais.envio": "Resend: papel e status do envio por destinatário, nunca o endereço de e-mail",
  "documentos_reenvios.resultado": "Resend: papel e status do reenvio por destinatário, nunca o endereço de e-mail",
};

/** jsonb escrito por nós ou pela própria pessoa (formulário, regra, contagem): nada vem de fornecedor. */
export const JSONB_PROPRIO: Record<string, string> = {
  "_backup_p0_draft_data.draft_data": "cópia de migração do rascunho do anúncio",
  "agentes_rondas.achados": "relatório interno das rondas dos agentes da equipe",
  "avaliacoes.notas_categorias": "notas que a pessoa deu",
  "avaliadores_credenciamento.criterios_decisao": "critérios do momento da decisão automática do sistema sobre o avaliador (só nossos: sim/não por critério e a fonte real ou simulada, sem dado pessoal)",
  "parceiro_avaliacoes.notas_categorias": "notas que a pessoa deu em cada critério do serviço",
  "chamado_mensagens.anexos": "caminhos dos anexos do chamado (arquivo no bucket inventariado)",
  "valores_do_aceite.limpeza_estadia": "o pacote de limpeza do anúncio copiado no aceite da candidatura (quantidade por mês, o texto curto do que inclui e o valor; nada da pessoa) (ORDEM-2403 adendo, 0390)",
  "simulacoes_compartilhadas.folha": "a folha da simulação calculada pelo servidor a partir dos números digitados (rótulos fixos e valores; nada da pessoa) (E1362)",
  "chaves_plataforma.valor": "valor de configuração da plataforma",
  "contas_apagadas.contagens": "contagens do que a conta apagada tinha (E1349): só números, sem dado pessoal",
  "contas_apagadas.arquivos_pendentes":
    "arquivos da conta apagada ainda por remover do Storage (E1349 / ORDEM-DUET-1992): bucket e caminho e URLs das fotos, sem dado pessoal; esvazia-se quando saem",
  "contracts.cost_split": "divisão de custos acordada no contrato",
  "contrato_aditivos.mudancas": "mudanças pedidas no aditivo",
  "contrato_eventos.dados": "dados do evento do contrato (nosso)",
  "contratos.ocorrencia_ocupacao": "ocorrência registrada pelas partes",
  "contratos.pets_regras_congeladas": "regras de pets do anúncio no dia do contrato",
  "contratos.ficha_dentro_congelada": "ficha do que tem dentro (camas, enxoval, cozinha, ar) no dia do contrato (E660)",
  "documentos_fiscais.encargos": "valores calculados por nós",
  "emails_proativos.extra": "dados do e-mail proativo montado por nós",
  "imovel_estrutura.checklist": "checklist preenchido pelo dono",
  "imovel_nivel.diferenciais": "extras marcados pelo dono",
  "imovel_nivel.por_area": "nível por área calculado por nós",
  "lab_execucoes.falhas": "resultado do laboratório (testes)",
  "lab_execucoes.por_categoria": "resultado do laboratório (testes)",
  "lab_execucoes.por_spec": "resultado do laboratório (testes)",
  "lab_execucoes.regressoes": "resultado do laboratório (testes): specs que voltaram a falhar",
  "pagamentos_bloco.encargos": "valores calculados por nós",
  "parceiro_pedido_eventos.dados": "dados do evento do pedido (nosso)",
  "parceiro_solicitacoes.checklist": "checklist preenchido pelo parceiro",
  "parceiro_solicitacoes.dados_categoria": "campos da categoria preenchidos pelo parceiro",
  "parceiros.dados_categoria": "campos da categoria (empresa e veículo da Mudança) copiados do pedido do parceiro",
  "parceiros.dados_recebimento": "dados de recebimento digitados pelo parceiro",
  "pedidos_moradia.destino": "destino escolhido pela pessoa (coordenada coberta pela guarda de coordenadas)",
  "profiles.local_trabalho": "local escolhido pela pessoa (coordenada coberta pela guarda de coordenadas)",
  "properties.detalhes_anuncio": "detalhes digitados pelo dono",
  "properties.draft_data": "rascunho digitado pelo dono",
  "properties.limpeza_estadia": "regra de limpeza do dono",
  "properties.negociacao": "regra de negociação do dono",
  "properties.pets_regras": "regras de pets do dono",
  "properties.ficha_dentro": "ficha do que tem dentro do imóvel, do dono (E660)",
  "properties.regras_casa": "regras da casa do dono",
  "qualification_checklists.formulario": "formulário preenchido pelo dono",
  "ranking_sombra.busca": "filtros da busca (modo sombra da ordem)",
  "vistoria_laudos.ressalvas": "ressalvas escritas pelo avaliador",
  "vistoria_laudos.resumo": "resumo calculado por nós",
  "vistoria_pedidos.ruido_respostas": "respostas do dono sobre ruído",
  "vistoria_guiada_registros.retrato": "retrato do registro da vistoria guiada montado por nós (cômodos, itens, estados e ids das mídias); imutável (E1387 F2, 0422)",
  "vistoria_guiada_idempotencia.resposta": "resposta de uma escrita da vistoria guiada guardada para a repetição (estados e ids; na confirmação de uma mídia, o caminho privado para refazer a URL de leitura; nunca um link nem uma URL); a rotina apaga em 24 h (E1387 F2, 0422)",
};

/** Tabelas que a varredura acha por nome de coluna mas não guardam dado pessoal (com o porquê). */
export const SEM_DADO_PESSOAL: Record<string, string> = {
  motivos_apagar_conta: "contagem agregada por mês do motivo de saída de quem apagou a conta: motivo é um dos 8 códigos fixos (check), sem pessoa, sem hora, sem texto livre (E1352)",
  qualidade_correcoes: "item de correção do painel de qualidade: papel, motivo da taxonomia (chave fechada), contagem, responsável da equipe e prazo (Prompt 51)",
  agentes: "nome do agente de IA, não de pessoa",
  property_proximities: "lugares públicos perto do anúncio (nome, categoria, endereço e ponto do LUGAR — hospital, mercado, ponto de ônibus), nunca o da pessoa (PERTO-B)",
  proximidades_reportes: "aviso do dono de que um lugar público achado pelo OpenStreetMap está errado: nome do lugar e motivo curto; sai em cascata com o anúncio (PERTO-B)",
  imovel_extras: "lista fechada de extras do anúncio (Adendo 59.1), sem dado de pessoa",
  nivel_itens: "itens de nível do anúncio e a foto de cada um (sem pessoas), com a origem (câmera/arquivo), a hora da captura e o hash perceptual (FOTO-NA-HORA-B); ficam enquanto o anúncio existir e saem em cascata com ele (Adendo 59.1)",
  deteccao_fotos_analises: "cache das fotos da galeria já analisadas (caminho dono/uuid.webp, hash dos bytes, se havia pessoa); sem conteúdo; sai em cascata com o anúncio (DETECTA-B)",
  deteccao_sugestoes: "sugestão de item/comodidade achado na foto da galeria (chave da lista fechada, confiança, status); sai em cascata com o anúncio (DETECTA-B)",
  conforto_declaracoes: "itens do padrão mínimo marcados pelo dono para o imóvel (chave do item, sem dado pessoal)",
  asaas_eventos: "chave de idempotência do webhook",
  automacoes_envios: "chave de idempotência do envio",
  emails_proativos: "fila dos e-mails de sugestões (E264-B): evento, id do imóvel ou do pedido, chave de idempotência e quando saiu; sem conteúdo do e-mail nem contato; sai em cascata com a conta",
  quedas_preco: "queda do total por mês de um anúncio publicado (E375-B): id do imóvel, total antigo, total novo e data; sem dado de pessoa; sai em cascata com o anúncio",
  avisos_daniel: "texto dos avisos internos ao fundador (sem dado de usuário)",
  backups_execucoes: "motivo da falha do backup",
  chamado_macros: "texto-modelo das respostas",
  chaves_plataforma: "chave de configuração",
  cidades_liberadas: "cidade liberada",
  comissao_fixada_admin: "motivo da decisão do admin",
  config_cobranca: "configuração",
  config_parceria: "configuração",
  destinos: "polos públicos (universidade, hospital…), não pessoa",
  documentos_falhas: "motivo técnico da falha",
  eliminacoes_registro: "o livro de eliminações (nunca guarda o conteúdo)",
  fotos_anuncio_hash: "só o hash perceptual da foto do anúncio e o caminho (dono/uuid.webp) — exceção aprovada, antifraude",
  gastos_marketing: "observação do gasto",
  interesse_cidade: "chave anônima de contagem",
  interesse_fotografo_cidade: "chave anônima de contagem",
  moderacao_log: "motivo da decisão de moderação",
  pedidos_ignorados: "motivo do dono ignorar o pedido",
  plataforma_chaves: "chave de configuração",
  properties: "coordenadas do IMÓVEL (não de pessoa)",
  property_workspaces: "coordenadas de coworking/café públicos",
  proximidades_cep: "coordenadas de CEP (cache público)",
  vistoria_guiada_itens: "nome do item do cômodo (Sofá, Janela…), do modelo da vistoria, sem pessoa (E1387 F2, 0422)",
  vistoria_guiada_idempotencia: "chave de idempotência (UUID do aparelho), a rota, o hash do corpo e a resposta guardada (sem link; o caminho privado da mídia já está no inventário em vistoria_guiada_midias); a rotina apaga em 24 h (E1387 F2, 0422)",
};

/** Buckets: os que existem nas migrações (a guarda compara). */
export const BUCKETS_INVENTARIADOS = [...new Set(INVENTARIO.filter((x) => x.origem.startsWith("bucket:")).map((x) => x.origem.slice(7)))];
