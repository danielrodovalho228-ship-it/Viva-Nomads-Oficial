/*
  Automações de e-mail por data (ordem d250ea2f, item 5) — regras PURAS, sem servidor.
  O cron diário (/api/cron/automacoes) só liga estas regras ao banco. Cada aviso sai UMA vez por
  pessoa (chave em automacoes_envios) e respeita a conta pausada; o interruptor do e-mail
  (profiles.notif_email) decide-se no notify() (E1161).
  Roda: node --test src/lib/automacoes/regras.test.ts
*/
import { diaBRT } from "../datas-brasilia.ts";

/**
 * E345: a frase do pedido de avaliação é UMA só — o corpo do e-mail, o bloco do detalhe e o modelo genérico diziam
 * "moradores e proprietários" num lugar e só "moradores" no outro, no mesmo e-mail. Os dois lados avaliam.
 */
export const FRASE_AVALIACAO = "Sua avaliação leva 2 minutos e ajuda os próximos moradores e proprietários.";

export type TipoAutomacao =
  | "anuncio_incompleto"
  | "saida_lembrete"
  | "avaliacao_pedido"
  | "renovacao_aviso"
  | "proposta_vencendo"
  // Contratação de parceiros (Prompt 31b)
  | "parceiro_lembrete"
  | "parceiro_conclusao_pendente"
  // Página da estadia (Prompt 32)
  | "estadia_instrucoes_liberadas"
  | "estadia_instrucoes_pendentes"
  // Jornada de mensagens da estadia (E663)
  | "jornada_confirmacao"
  | "jornada_d7"
  | "jornada_chegada"
  | "jornada_semana_saida"
  | "jornada_meio_estadia";

const DIA_MS = 86_400_000;

function soData(iso: string): string {
  return (iso ?? "").slice(0, 10);
}

/** Dias inteiros de `de` até `ate` (datas AAAA-MM-DD; positivo = `ate` é depois). */
export function diasEntre(de: string, ate: string): number {
  return Math.round((Date.parse(soData(ate)) - Date.parse(soData(de))) / DIA_MS);
}

/** Data em Brasília de um instante — E1115 (ORDEM-DUET-506 §2): pela fonte (diaBRT), não com −3 h fixas.
 *  Instante inválido → RangeError, como o toISOString de antes. */
export function dataEmBrasilia(instante: Date | string): string {
  const d = diaBRT(instante);
  if (!d) throw new RangeError("dataEmBrasilia: instante inválido");
  return d;
}

/**
 * Rascunho de imóvel parado (Prompt 50): UM aviso, a partir do 3º dia ("Faltam N passos para publicar…"); a chave de
 * envio garante que sai uma vez por rascunho. Antes disso: nada (o aviso de 1 dia saiu — não havia decisão nova).
 */
export function avisoAnuncioIncompleto(criadoEm: string, hoje: string): 3 | null {
  return diasEntre(dataEmBrasilia(criadoEm), hoje) >= 3 ? 3 : null;
}

/**
 * Faltam exatamente 3 dias para a SAÍDA. E1089 (coordenador): recebe a data de saída (o dia seguinte à última noite
 * gravada nos blocos); antes recebia a última noite, e o lembrete saía um dia mais cedo do que dizia.
 */
export function lembreteDeSaida(saida: string, hoje: string): boolean {
  return diasEntre(hoje, saida) === 3;
}

/**
 * A última noite foi ontem (hoje é o dia da SAÍDA, quando o contrato fecha): hora de pedir a avaliação. E1089: recebe a
 * última noite gravada, como sempre — o dia do pedido não mudou; só o texto passou a dizer a data de saída.
 */
export function pedirAvaliacao(fim: string, hoje: string): boolean {
  return diasEntre(fim, hoje) === 1;
}

/** Faltam exatamente 15 dias para o fim do bloco: "quer renovar?". */
export function avisarRenovacao(fim: string, hoje: string): boolean {
  return diasEntre(hoje, fim) === 15;
}

/** Chave única do envio (uma por aviso e pessoa). */
export function chaveEnvio(tipo: TipoAutomacao, referenciaId: string, usuarioId: string, variante = ""): string {
  return [tipo, referenciaId, usuarioId, variante].filter(Boolean).join(":");
}

/**
 * Quem recebe: a conta existe e não está pausada (Prompt 51 F1). E1161: o interruptor do e-mail decide-se no notify() —
 * com ele desligado, o aviso chega ao sino e o e-mail não sai (ou sai sempre, se for decisão).
 */
export function podeReceber(perfil: { pausada_em?: string | null; email?: string | null; notif_email?: boolean | null } | null | undefined): boolean {
  // E1161: só a pausa. O e-mail e o interruptor (notif_email) decidem-se no notify() — sem e-mail, o sino chega.
  return !!perfil && !perfil.pausada_em;
}

function dataBr(iso: string): string {
  const [a, m, d] = soData(iso).split("-");
  return `${d}/${m}/${a}`;
}

/** Linha de detalhe (texto puro) do e-mail/WhatsApp: só datas e nome do imóvel, nada pessoal. */
export function detalheAutomacao(tipo: TipoAutomacao, ctx: { imovel?: string; fim?: string; dias?: 1 | 3; numero?: string; quando?: string; faltam?: string[]; servico?: string }): string {
  const imovel = ctx.imovel ? `Imóvel: ${ctx.imovel}.` : "";
  switch (tipo) {
    case "anuncio_incompleto":
      return `${imovel} ${ctx.faltam?.length ? `Falta: ${ctx.faltam.join("; ")}.` : "Seu cadastro está parado há 3 dias."} O botão leva direto ao próximo passo.`.trim();
    case "saida_lembrete":
      return `${imovel} Saída em ${ctx.fim ? dataBr(ctx.fim) : "3 dias"}. Combine a conferência de saída pela plataforma.`.trim();
    case "avaliacao_pedido":
      return `${imovel} A estadia terminou em ${ctx.fim ? dataBr(ctx.fim) : "ontem"}. ${FRASE_AVALIACAO}`.trim();
    case "renovacao_aviso":
      return `${imovel} A saída do bloco é em ${ctx.fim ? dataBr(ctx.fim) : "15 dias"}. Quer renovar? Combine pela plataforma.`.trim();
    case "proposta_vencendo":
      return `${imovel} A proposta ${ctx.numero ?? ""} vence em menos de 24 horas. Aceite, contraproponha ou recuse pela plataforma.`.replace(/\s+/g, " ").trim();
    case "parceiro_lembrete":
      return `${imovel} Pedido ${ctx.numero ?? ""}: serviço${ctx.servico ? ` de ${ctx.servico.toLowerCase()}` : ""} marcado para ${ctx.quando ?? "as próximas horas"} (horário de Brasília). Combine os detalhes pelas mensagens do pedido.`.replace(/\s+/g, " ").trim();
    case "parceiro_conclusao_pendente":
      return `${imovel} Pedido ${ctx.numero ?? ""}${ctx.servico ? ` (${ctx.servico.toLowerCase()})` : ""}: a entrega foi marcada há 7 dias. Confirme a conclusão ou fale com o parceiro pelas mensagens do pedido. Nada é concluído sem você.`.replace(/\s+/g, " ").trim();
    case "estadia_instrucoes_liberadas":
      return `${imovel} Entrada em ${ctx.fim ? dataBr(ctx.fim) : "7 dias"}. As instruções de chegada estão na página da estadia.`.trim();
    case "estadia_instrucoes_pendentes":
      return `${imovel} Entrada do morador em ${ctx.fim ? dataBr(ctx.fim) : "10 dias"}. Preencha as instruções de chegada: o morador recebe 7 dias antes.`.trim();
    // E663: o texto da jornada vem pronto de estadia/jornada-mensagens (corpoDaJornada); aqui só o imóvel, se faltar.
    case "jornada_confirmacao":
    case "jornada_d7":
    case "jornada_chegada":
    case "jornada_semana_saida":
    case "jornada_meio_estadia":
      return imovel;
  }
}

/**
 * Trava do cron: sem `AUTOMACOES_ATIVO=1` no ambiente o cron só SIMULA (conta, não envia nem marca nada).
 * O Daniel liga o envio real depois de ver a contagem simulada. `?simular=1` sempre força a simulação.
 */
export function modoSimulado(paramSimular: string | null, automacoesAtivo: string | undefined): boolean {
  return paramSimular === "1" || automacoesAtivo !== "1";
}
