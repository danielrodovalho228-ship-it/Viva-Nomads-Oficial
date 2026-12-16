/*
  "Hoje você tem N decisões" do /admin (Prompt 46, D5) — PURO.

  O início do admin abre com o que espera uma decisão da equipe. Cada linha conta pela MESMA fonte da lista que abre
  (regra de 13/10: número = lista) e leva à tela onde a decisão é tomada — nunca se decide aqui.
    • chamados P1 / P2 → chamados abertos (não resolvidos nem encerrados, sem simulação), a fila do Atendimento;
    • cópia de segurança → estadoBackup(...).vermelho (o cartão do próprio /admin);
    • documentos que não saíram → documentos_falhas em aberto + pagamentos confirmados sem recibo (/admin/documentos);
    • documentos na fila → filaDocumentos (a mesma do selo e de /admin/documentos);
    • encerramentos → contrato_encerramento_pedidos aberto ou em condução (/admin/contratos/encerramentos);
    • parcerias para aprovar → parceiro_solicitacoes pendente ou aguardando e-mail (a aba "Pendentes"); as sem resposta
      além do prazo da parceria (7 dias, E791) são parte delas e entram no detalhe, não numa segunda linha (E175);
    • pedidos a parceiros sem orçamento → parceiro_pedidos "solicitado";
    • avaliação (E1163): pedidos sem avaliador elegível, laudos atrasados e credenciamentos para decidir → a mesma
      leitura da página dos avaliadores (src/lib/data/avaliadores-contagens.ts), contas de teste fora;
    • Correções de qualidade sem dono ou prazo → qualidade_correcoes aberta (/admin/qualidade#correcoes);
    • e as filas que já existiam ("Precisa de você agora"): candidaturas 48 h, manutenção urgente 4 h, taxas vencidas,
      pedidos expirando.
  Só entram as linhas com n > 0; N é a soma. Ordem: o que é mais urgente primeiro.
  Roda: node --test src/lib/admin/decisoes-admin.test.ts
*/

import { ehFiltroCentral, hrefCentral, idadeHoras } from "./central-pendencias.ts";
import { PRAZO_RESPOSTA_PARCERIA } from "../parceiros/regras.ts";
import { TEXTO_ESPERA_DO_MORADOR } from "../vistoria/contagens-da-central.ts";

export type ChaveDecisaoAdmin =
  | "manutencao_fora_prazo"
  | "conforto_contestacoes"
  | "fotos_nivel"
  | "chamados_fora_promessa"
  | "chamados_p1"
  | "chamados_p2"
  | "backup"
  | "falhas_documento"
  | "documentos_pendentes"
  | "encerramentos"
  | "parceiros_para_aprovar"
  | "parceiros_sem_resposta_1_dia"
  | "avaliacao_sem_avaliador"
  | "avaliacao_laudo_atrasado"
  | "avaliacao_credenciamento"
  | "avaliacao_espera_moradora"
  | "verificacao_analise_humana"
  | "correcoes_sem_dono"
  | "pedidos_parceiro_sem_resposta"
  | "chamados_urgentes_sem_resposta"
  | "candidaturas_sem_resposta_48h"
  | "comissoes_vencidas"
  | "pedidos_sem_resposta_expirando";

export interface DefinicaoDecisaoAdmin {
  chave: ChaveDecisaoAdmin;
  /** Nome curto da fila, para o aviso de "não deu para ler". */
  fila: string;
  /** Rótulo no singular e no plural ("1 chamado P1 aberto" / "3 chamados P1 abertos"). */
  um: string;
  varios: string;
  /** Verbo do botão: a decisão que a tela de destino toma. */
  acao: string;
  href: string;
}

/** Em ordem de urgência. */
export const DECISOES_ADMIN: readonly DefinicaoDecisaoAdmin[] = [
  // Prompt 59: a manutenção fora do prazo de solução abre a lista (estudo da Fase 0, item 12).
  // Adendo 59.1: as filas do 59-A são filtros da Central de Pendências (mesma contagem).
  { chave: "manutencao_fora_prazo", fila: "manutenção fora do prazo", um: "manutenção fora do prazo", varios: "manutenções fora do prazo", acao: "Acompanhar", href: hrefCentral("manutencao_fora_prazo") },
  { chave: "conforto_contestacoes", fila: "pendências de conforto contestadas", um: "pendência de conforto contestada", varios: "pendências de conforto contestadas", acao: "Decidir", href: hrefCentral("conforto_contestacoes") },
  { chave: "fotos_nivel", fila: "fotos de nível", um: "foto de nível para analisar", varios: "fotos de nível para analisar", acao: "Analisar", href: hrefCentral("fotos_nivel") },
  // Prompt 50: chamado sem a 1ª resposta de uma pessoa dentro da promessa pública (24 h) vem antes de tudo.
  { chave: "chamados_fora_promessa", fila: "chamados fora da promessa", um: "chamado sem resposta de uma pessoa há mais de 24 h", varios: "chamados sem resposta de uma pessoa há mais de 24 h", acao: "Responder", href: "/admin/atendimento?aba=fila&sem_resposta=1" },
  { chave: "chamados_p1", fila: "chamados P1", um: "chamado P1 aberto", varios: "chamados P1 abertos", acao: "Atender", href: "/admin/atendimento?aba=fila&prioridade=p1" },
  { chave: "chamados_p2", fila: "chamados P2", um: "chamado P2 aberto", varios: "chamados P2 abertos", acao: "Atender", href: "/admin/atendimento?aba=fila&prioridade=p2" },
  { chave: "backup", fila: "backup", um: "alerta de backup", varios: "alertas de backup", acao: "Ver o backup", href: "/admin/sistema#backup" },
  { chave: "falhas_documento", fila: "recibos", um: "recibo ou documento que não saiu", varios: "recibos ou documentos que não saíram", acao: "Emitir de novo", href: "/admin/documentos#falhas" },
  { chave: "documentos_pendentes", fila: "documentos", um: "documento na fila para conferir", varios: "documentos na fila para conferir", acao: "Conferir", href: "/admin/documentos" },
  { chave: "encerramentos", fila: "encerramentos", um: "pedido de encerramento de contrato", varios: "pedidos de encerramento de contrato", acao: "Conduzir", href: "/admin/contratos/encerramentos" },
  // E175: UMA linha de parcerias — as sem resposta além do prazo da parceria (7 dias, E791) são parte das pendentes (contavam duas vezes);
  // o atraso vira o detalhe da linha (juntarParcerias), e o número é o da aba "Pendentes".
  { chave: "parceiros_para_aprovar", fila: "parcerias", um: "pedido de parceria para aprovar", varios: "pedidos de parceria para aprovar", acao: "Analisar", href: "/admin/parceiros?aba=pendentes" },
  // E1163: as três filas da avaliação que esperam a equipe (antes só existiam na página dos avaliadores). O número é o
  // do "Para decidir" dessa página, pela mesma leitura; cada linha leva à seção dela.
  { chave: "avaliacao_sem_avaliador", fila: "avaliações sem avaliador", um: "pedido de avaliação sem avaliador elegível", varios: "pedidos de avaliação sem avaliador elegível", acao: "Ver", href: "/admin/avaliadores#sem-avaliador" },
  { chave: "avaliacao_laudo_atrasado", fila: "laudos de avaliação", um: "laudo de avaliação atrasado", varios: "laudos de avaliação atrasados", acao: "Cobrar", href: "/admin/avaliadores#contestacoes" },
  { chave: "avaliacao_credenciamento", fila: "credenciamentos de avaliador", um: "credenciamento de avaliador para decidir", varios: "credenciamentos de avaliador para decidir", acao: "Decidir", href: "/admin/avaliadores#credenciamento" },
  // E1175: os dois estados do pedido que espera o morador; o texto da linha vem pronto na contagem (`texto`).
  { chave: "avaliacao_espera_moradora", fila: "avaliações aguardando o morador", um: TEXTO_ESPERA_DO_MORADOR.um, varios: TEXTO_ESPERA_DO_MORADOR.varios, acao: "Ver", href: "/admin/avaliadores#espera-moradora" },
  { chave: "verificacao_analise_humana", fila: "verificação de identidade", um: "verificação de identidade para analisar", varios: "verificações de identidade para analisar", acao: "Analisar", href: "/admin/documentos#verificacao" },
  // Prompt 51: a Correção do painel de qualidade (motivo de saída > 3 em 30 dias) sem dono ou prazo espera a equipe.
  { chave: "correcoes_sem_dono", fila: "correções de qualidade", um: "Correção de qualidade sem dono ou prazo", varios: "Correções de qualidade sem dono ou prazo", acao: "Definir", href: "/admin/qualidade#correcoes" },
  { chave: "pedidos_parceiro_sem_resposta", fila: "pedidos a parceiros", um: "pedido a parceiro sem orçamento", varios: "pedidos a parceiros sem orçamento", acao: "Acompanhar", href: "/admin/parceiros/pedidos?filtro=solicitado#lista" },
  { chave: "chamados_urgentes_sem_resposta", fila: "manutenção urgente", um: "manutenção urgente sem resposta há mais de 4 h", varios: "manutenções urgentes sem resposta há mais de 4 h", acao: "Cobrar", href: "/admin/solicitacoes?prioridade=urgente&sem_resposta=1" },
  { chave: "candidaturas_sem_resposta_48h", fila: "candidaturas", um: "candidatura sem resposta há mais de 48 h", varios: "candidaturas sem resposta há mais de 48 h", acao: "Cobrar", href: "/admin/candidaturas?status=sem_resposta" },
  { chave: "comissoes_vencidas", fila: "taxas vencidas", um: "taxa vencida", varios: "taxas vencidas", acao: "Cobrar", href: "/admin/financeiro?situacao=vencida" },
  { chave: "pedidos_sem_resposta_expirando", fila: "pedidos de moradia", um: "pedido de moradia vencendo sem resposta", varios: "pedidos de moradia vencendo sem resposta", acao: "Ver", href: "/admin/pedidos?expirando=1" },
];

export interface ContagemDecisao {
  /** null = não foi possível ler (a linha não aparece e a chave vai para `semLeitura`). */
  n: number | null;
  /** Frase curta de contexto ("mais antigo há 3 h", "a última cópia falhou"). */
  detalhe?: string | null;
  /** E1175: o texto da linha, quando a mesma linha diz mais de um estado. Ausente = `${n} ${um|varios}`. */
  texto?: string | null;
}

export interface LinhaDecisaoAdmin {
  chave: ChaveDecisaoAdmin;
  n: number;
  texto: string;
  detalhe: string | null;
  acao: string;
  href: string;
}

export interface DecisoesAdmin {
  total: number;
  linhas: LinhaDecisaoAdmin[];
  /** Fontes que não puderam ser lidas: a tela avisa, sem fingir zero. */
  semLeitura: ChaveDecisaoAdmin[];
}

/**
 * E175: "parcerias sem resposta há mais de 7 dias" (E791: PRAZO_RESPOSTA_PARCERIA) é um pedaço de "parcerias para aprovar" (a mesma aba Pendentes).
 * Somadas, a mesma parceria contava duas vezes ("Ver todas (8)" com 5 itens distintos). Fica a linha das pendentes,
 * com o atraso no detalhe ("3 sem resposta há mais de 7 dias · mais antigo há 9 dias").
 */
export function juntarParcerias(contagens: Partial<Record<ChaveDecisaoAdmin, ContagemDecisao | null>>): Partial<Record<ChaveDecisaoAdmin, ContagemDecisao | null>> {
  const { parceiros_sem_resposta_1_dia: atrasadas, ...resto } = contagens;
  const pendentes = resto.parceiros_para_aprovar;
  if (!pendentes || pendentes.n === null || !atrasadas || !atrasadas.n || atrasadas.n <= 0) return resto;
  const n = Math.floor(atrasadas.n);
  const atraso = `${n} sem resposta há mais de ${PRAZO_RESPOSTA_PARCERIA}`;
  return { ...resto, parceiros_para_aprovar: { n: pendentes.n, detalhe: [atraso, atrasadas.detalhe?.trim() || pendentes.detalhe?.trim()].filter(Boolean).join(" · ") } };
}

export function montarDecisoesAdmin(entrada: Partial<Record<ChaveDecisaoAdmin, ContagemDecisao | null>>): DecisoesAdmin {
  const contagens = juntarParcerias(entrada);
  const linhas: LinhaDecisaoAdmin[] = [];
  const semLeitura: ChaveDecisaoAdmin[] = [];
  for (const d of DECISOES_ADMIN) {
    const c = contagens[d.chave];
    if (!c || c.n === null || !Number.isFinite(c.n)) {
      semLeitura.push(d.chave);
      continue;
    }
    const n = Math.max(0, Math.floor(c.n));
    if (n === 0) continue;
    linhas.push({ chave: d.chave, n, texto: c.texto?.trim() || `${n} ${n === 1 ? d.um : d.varios}`, detalhe: c.detalhe?.trim() || null, acao: d.acao, href: d.href });
  }
  return { total: linhas.reduce((s, l) => s + l.n, 0), linhas, semLeitura };
}

/** "Não deu para ler agora: backup e recibos." — nomes das filas fora da conta. */
export function avisoSemLeitura(chaves: readonly ChaveDecisaoAdmin[]): string | null {
  const nomes = DECISOES_ADMIN.filter((d) => chaves.includes(d.chave)).map((d) => d.fila);
  if (!nomes.length) return null;
  const lista = nomes.length === 1 ? nomes[0] : `${nomes.slice(0, -1).join(", ")} e ${nomes[nomes.length - 1]}`;
  return `Não deu para ler agora: ${lista}. ${nomes.length === 1 ? "Essa fila fica" : "Essas filas ficam"} fora da conta.`;
}

/** "Hoje você tem 1 decisão" / "Hoje você tem 7 decisões" / sem nenhuma, "Nada pede sua decisão hoje". */
export function tituloDecisoesAdmin(total: number): string {
  if (total <= 0) return "Nada pede sua decisão hoje";
  return `Hoje você tem ${total} ${total === 1 ? "decisão" : "decisões"}`;
}

/** "há 5 h" / "há 2 dias" a partir das horas; null sem dado. */
export function haQuantoTempo(horas: number | null | undefined): string | null {
  if (horas === null || horas === undefined || !Number.isFinite(horas) || horas < 0) return null;
  if (horas < 1) return "há menos de 1 h";
  if (horas < 48) return `há ${Math.round(horas)} h`;
  return `há ${Math.round(horas / 24)} dias`;
}

/** C2: o tempo na fila de uma linha da Central. Sem data real (vazia, inválida ou a de 1970 que chega quando o contrato
 *  encerrado não tem encerrado_em), a linha mostra "—" em vez de "há ~20.000 dias". Só a apresentação: a ordem da fila
 *  continua com idadeHoras. */
export function tempoNaFilaCentral(desde: string, agora: Date): string {
  const t = new Date(desde).getTime();
  if (!Number.isFinite(t) || t <= 0) return "—";
  return haQuantoTempo(idadeHoras(desde, agora)) ?? "agora";
}

/**
 * E330: a Central de Pendências é "uma fila só". As decisões do topo que NÃO são filtros da Central (backup, parcerias,
 * chamados, recibos…) entram na fila dela como itens acionáveis; as que já são filtros (manutenção fora do prazo,
 * contestações, fotos de nível, documentos) ficam fora daqui, para não contar duas vezes. Assim o título da Central e a
 * fila logo abaixo contam a mesma coisa.
 */
export function decisoesForaDaCentral(d: DecisoesAdmin | null): DecisoesAdmin | null {
  if (!d) return null;
  const linhas = d.linhas.filter((l) => !ehFiltroCentral(l.chave));
  return { total: linhas.reduce((s, l) => s + l.n, 0), linhas, semLeitura: d.semLeitura.filter((c) => !ehFiltroCentral(c)) };
}

/** E330: o título da Central conta a fila inteira — os itens da Central mais as decisões das outras telas. */
export function tituloCentral(total: number): string {
  if (total <= 0) return "Nada pendente agora";
  return total === 1 ? "1 pendência esperando ação" : `${total} pendências esperando ação`;
}
