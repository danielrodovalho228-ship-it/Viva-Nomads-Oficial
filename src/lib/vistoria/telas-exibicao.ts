/*
  Prompt 62-A, Parte 1 — textos e regras de EXIBIÇÃO das telas da avaliação do imóvel do dono e do morador. PURO
  (node --test). As regras de negócio ficam em ./regras.ts (Pista B); aqui só o que a tela mostra. O credenciamento, a
  página pública do avaliador, a agenda do avaliador e o admin voltam depois do 62-B3 (caminho novo do credenciamento).
  Na tela: "avaliação do imóvel" e "avaliador credenciado". Nenhum número de ganho por nível; o dono não escolhe.
*/
import { ETIQUETA_BRASILIA, dataBRT, horaBRT } from "../datas-brasilia.ts";
import { ROTULO_IMPEDIMENTO, atendeCidade, impedimento, type AvaliadorFila, type MotivoImpedimento, type StatusCredenciamento } from "./regras.ts";
import { comoEmBreve, type ChaveIdentidade } from "../identidade/estado.ts";
import { ROTULO_NUMERO_SEM_AVALIADOR } from "./rotulos-do-pedido.ts";
import { TEXTO_RECUSA_PARA_O_DONO, concordanciaRecusada } from "./concordancia.ts";
import { textoDaEspera } from "./espera-de-avaliador.ts";

// ── Data e hora da visita (QA do #1111, item 6: sem segundos e com o fuso) ─────────────────────────────────────
/** "25/10/2026 às 10:00" no horário de Brasília. */
export function quandoVisita(iso: string): string {
  return `${dataBRT(iso)} às ${horaBRT(iso)}`;
}
/** "25/10/2026 às 10:00, horário de Brasília". */
export function quandoVisitaComFuso(iso: string): string {
  return `${quandoVisita(iso)}, ${ETIQUETA_BRASILIA}`;
}

/**
 * E1158 (13): o que é a avaliação, numa frase — a mesma no cartão "Avaliação" do Nível e no subtítulo da porta
 * (/dashboard/servicos/avaliacao). O cartão curto da grade de Serviços fica curto, à parte (ORDEM-DUET-656).
 */
export const DESCRICAO_DA_AVALIACAO = "Um avaliador credenciado visita o imóvel e assina o laudo com o nível dele.";

// ── Item 3: as duas rotas, lado a lado, no Nível do dono ─────────────────────────────────────────────────────
export const ROTAS_NIVEL = [
  { chave: "foto", titulo: "Foto: grátis, nível na hora", texto: "Envie a foto de cada item acima. O nível muda assim que a foto é aceita." },
  { chave: "avaliacao", titulo: "Avaliação: selo “vistoriado” por 12 meses", texto: DESCRICAO_DA_AVALIACAO },
] as const;
export const TITULO_BLOCO_DONO = "Avaliação do imóvel";

// ── Item 4: linha do tempo do pedido (pedido → designado nº X → agendado → realizada → laudo) ─────────────────
export type EstadoEtapa = "feito" | "atual" | "futuro";
export interface EtapaPedido {
  chave: "pedido" | "designado" | "agendado" | "realizada" | "laudo_emitido";
  rotulo: string;
  estado: EstadoEtapa;
}
const ORDEM_ETAPAS = ["pedido", "designado", "agendado", "realizada", "laudo_emitido"] as const;

export function linhaDoTempoPedido(p: { status: string; numero?: string | null; agendadoPara?: string | null; aguardandoAvaliador?: boolean }): EtapaPedido[] {
  const atual = Math.max(0, ORDEM_ETAPAS.indexOf(p.status as (typeof ORDEM_ETAPAS)[number]));
  const rotulo: Record<(typeof ORDEM_ETAPAS)[number], string> = {
    pedido: p.aguardandoAvaliador ? "Pedido · aguardando avaliador" : "Pedido",
    // E1158 (9): a etapa diz só "Escolhido" — o número fica na linha "Avaliador escolhido por você", com o link.
    designado: "Escolhido",
    // E1158 (8): a data da visita tem um formato só, com o fuso — o mesmo da linha "Visita:" logo abaixo.
    agendado: p.agendadoPara ? `Agendado para ${quandoVisitaComFuso(p.agendadoPara)}` : "Agendado",
    realizada: "Visita feita",
    laudo_emitido: "Laudo",
  };
  return ORDEM_ETAPAS.map((chave, i) => ({ chave, rotulo: rotulo[chave], estado: i < atual ? "feito" : i === atual ? "atual" : "futuro" }));
}

/** E1158 (11): o botão com que o dono confirma o pagamento — o mesmo no pedido aberto e depois do laudo. */
export const ROTULO_CONFIRMAR_PAGAMENTO_AO_AVALIADOR = "Confirmar que paguei o avaliador";
/** E1158 (10): como o dono paga, antes de qualquer registro — a mesma frase antes do pedido e no cartão do pagamento. */
export const TEXTO_PAGAMENTO_DIRETO_AO_AVALIADOR = "Você paga direto ao avaliador, depois da visita. A Viva só registra.";

/**
 * A frase de situação do pedido do dono. "designado" não tem frase própria: a linha "Avaliador escolhido por você: nº X"
 * já diz tudo (QA do #1111, item 5: a frase saía duas vezes).
 */
export function situacaoDono(p: { status: string; aguardandoAvaliador: boolean; ocupado: boolean; concordanciaEm: string | null; agendadoPara: string | null; concordanciaPedidaEm?: string | null; laudoAte?: string | null; motivoDaEspera?: string | null }): string | null {
  // E1177: a lista vazia diz o MOTIVO (a promessa do aviso só existe quando a cidade não tem avaliador nenhum).
  if (p.aguardandoAvaliador) return textoDaEspera(p.motivoDaEspera);
  switch (p.status) {
    case "pedido":
      return "Pedido registrado: escolha o avaliador na lista.";
    case "designado":
      // E1173: o morador disse "Não concordo" e ainda não há data nova.
      if (concordanciaRecusada({ ...p, concordanciaPedidaEm: p.concordanciaPedidaEm ?? null })) return TEXTO_RECUSA_PARA_O_DONO;
      return p.ocupado && p.agendadoPara && !p.concordanciaEm ? "Data proposta: a visita fica confirmada quando o morador concordar." : null;
    case "agendado":
      return "Visita confirmada.";
    case "realizada":
      // E1156: o prazo é o combinado com o avaliador; a tela passa a data em que ele termina ("21/10/2026").
      return p.laudoAte ? `Visita feita: o laudo sai até ${p.laudoAte}.` : "Visita feita: o laudo sai no prazo combinado com o avaliador.";
    default:
      return null;
  }
}

// ── Pagamento direto (texto do 31b; a plataforma só registra) ─────────────────────────────────────────────────
export function situacaoPagamento(p: { recebidoMarcadoEm: string | null; recebidoConfirmadoEm: string | null }): string {
  if (p.recebidoConfirmadoEm) return "Pagamento registrado pelos dois lados.";
  if (p.recebidoMarcadoEm) return "O avaliador marcou o valor como recebido. Confirme se você já pagou.";
  return TEXTO_PAGAMENTO_DIRETO_AO_AVALIADOR;
}

// ── Item 1: credenciamento (pedido único do 62-B3) — passos e estado ────────────────────────────────────────────
export const PASSOS_CREDENCIAMENTO = [
  { chave: "identidade", rotulo: "Identidade verificada" },
  { chave: "experiencia", rotulo: "Experiência comprovada" },
  { chave: "conduta", rotulo: "Código de conduta aceito" },
  { chave: "relacoes", rotulo: "Relações declaradas" },
  { chave: "teste", rotulo: "Avaliação de teste revisada pela Viva" },
] as const;
export type ChavePasso = (typeof PASSOS_CREDENCIAMENTO)[number]["chave"];

/*
  E1372 (mockup credenciamento-avaliador-mockup.html, aprovado pelo Daniel; ordem: a tela IDÊNTICA ao mockup): os textos
  novos do mockup. Os do passo 1 (identidade) seguem o complemento de sempre (complementoPassoIdentidade).
*/
/** A frase de apoio sob cada passo (o passo da identidade leva o complemento, não uma frase). */
export const APOIO_PASSO: Record<Exclude<ChavePasso, "identidade">, string> = {
  experiencia: "A sua trajetória em avaliações, contada e confirmada.",
  conduta: "As regras de quem avalia em nome da confiança da Viva.",
  relacoes: "Transparência sobre ligações com proprietários e imóveis.",
  teste: "Uma primeira avaliação, revista pela nossa equipe.",
};
/** O topo da tela do pedido: a casa com o selo e a frase que diz que o selo é uma conquista. */
export const TOPO_CREDENCIAMENTO = {
  titulo: "5 passos e você está dentro",
  texto: "Quem avalia com o selo da Viva ganha a confiança de quem anuncia.",
  /** No computador, para quem ainda não é parceiro (no telemóvel, a mesma ideia fica na nota do formulário). */
  pedidoSo: "O credenciamento é um pedido só: os seus dados de parceiro e os do credenciamento vão juntos, e a Viva aprova os dois de uma vez.",
} as const;
/** O aviso da pendência, fora do formulário. */
export const PENDENCIA_IDENTIDADE = {
  titulo: "Falta verificar a sua identidade",
  texto: "Você pode mandar o pedido e fazer a avaliação de teste agora; a ativação espera a verificação.",
  acao: "Verificar a identidade",
} as const;
/**
 * E1372 E3 (Gerente, 12/12/2026): o texto do aviso da pendência adaptado ao estado. Antes do pedido (null), o do
 * mockup; depois, o ramo do credenciado mostra o mesmo aviso, com a frase do momento em que a pessoa está.
 * As três frases (solicitado, em teste, suspenso) foram aprovadas pelo Daniel, palavra por palavra (13/12/2026).
 */
export function textoPendenciaIdentidade(status: StatusCredenciamento | null): string {
  switch (status) {
    case null:
      return PENDENCIA_IDENTIDADE.texto;
    case "solicitado":
      return "O seu pedido está com a Viva. A ativação espera a verificação.";
    case "em_teste":
      return "Você pode fazer a avaliação de teste agora; a ativação espera a verificação.";
    case "suspenso":
      return "A volta à atividade espera a verificação.";
    default:
      return "A Viva espera a verificação da sua identidade.";
  }
}
/** "Para pedir, você precisa de:" — a lista com marcas (o forte em negrito, o resto a seguir). */
export const REQUISITOS_CREDENCIAMENTO: readonly { forte: string; resto?: string }[] = [
  { forte: "Identidade verificada" },
  { forte: "CNPJ válido", resto: " — CPF não é aceito" },
  { forte: "Experiência comprovada" },
  { forte: "Uma avaliação de teste", resto: " revisada pela Viva, antes da primeira real" },
];
/** A nota do pedido único (quem ainda não é parceiro) e a de quem já é. */
export const NOTA_PEDIDO_UNICO = { forte: "Um só pedido:", resto: " os dados de parceiro e os do credenciamento vão juntos, e a Viva aprova os dois de uma vez." } as const;
export const NOTA_JA_PARCEIRO = "Você já é parceiro: mande só os dados do credenciamento.";
/** E1372 D2: a nota do CNPJ do pedido de credenciamento, como no mockup (sem a orientação do "Seja parceiro").
 *  A recusa do CPF junto do campo continua a ser MSG_SO_CNPJ, e é ela que esconde esta nota (E1152). */
export const NOTA_SO_CNPJ = "A Viva só trabalha com parceiros que têm CNPJ, em qualquer categoria. O CPF não é aceito.";

export const ESTADO_CREDENCIAMENTO: Record<StatusCredenciamento, string> = {
  solicitado: "Em análise",
  em_teste: "Em teste",
  ativo: "Ativo",
  suspenso: "Suspenso",
  descredenciado: "Descredenciado",
};

/**
 * O que já está cumprido. Experiência, conduta e relações vão no pedido; a identidade vem só do FATO (verificação
 * confirmada) — E35-B: ela é requisito da ativação, não do teste, então o status não a implica; o teste só conta revisado.
 */
export function passosCumpridos(e: { status: StatusCredenciamento | null; identidadeVerificada: boolean; testeConcluido: boolean }): Record<ChavePasso, boolean> {
  const enviado = e.status !== null;
  // E30: o passo 5 só conta com a avaliação de teste REGISTRADA (laudo emitido) e revisada (ativação) — nunca pelo
  // status sozinho (a massa de teste chegou a "Ativo" sem avaliação nenhuma).
  return { identidade: e.identidadeVerificada, experiencia: enviado, conduta: enviado, relacoes: enviado, teste: e.testeConcluido && (e.status === "ativo" || e.status === "suspenso") };
}

// ── Item 2: página pública ───────────────────────────────────────────────────────────────────────────────────
export const LINHA_PUBLICA_DESIGNACAO = "O proprietário escolhe o avaliador. O avaliador define o próprio valor e prazo.";
/**
 * E1158 (3): a mesma ideia dita AO avaliador, com a redação do painel do parceiro (ORDEM-DUET-654) — no painel, no
 * subtítulo e no estado "ativo" da área do avaliador, e no convite do "Seja parceiro". Vem depois de dois-pontos.
 */
export const ESCOLHA_E_TERMOS_AO_AVALIADOR = "o proprietário escolhe o avaliador de imóveis; você define o seu valor e o seu prazo.";
/** A mesma frase a abrir um período. */
export const ESCOLHA_E_TERMOS_AO_AVALIADOR_FRASE = `O${ESCOLHA_E_TERMOS_AO_AVALIADOR.slice(1)}`;

// ── Item 6: agenda do avaliador ───────────────────────────────────────────────────────────────────────────────
/** A "semana" da agenda do avaliador, em dias. */
const DIAS_DA_SEMANA_DA_AGENDA = 7;
/** A visita cai nos próximos 7 dias (a "semana" da agenda)? */
export function visitaNaSemana(agendadoPara: string | null, agora: Date): boolean {
  if (!agendadoPara) return false;
  const t = Date.parse(agendadoPara) - agora.getTime();
  return t >= -12 * 3_600_000 && t <= DIAS_DA_SEMANA_DA_AGENDA * 86_400_000;
}

// ── Item 7: admin "Avaliações do imóvel" (o "Avaliações" do admin é o das estadias) ───────────────────────────
// E479: o rótulo diz o que a tela é (a rede de avaliadores: credenciamento, rodízio e preço) e bate com /admin/avaliadores.
export const TITULO_ADMIN = "Avaliadores";

/** O botão diz a ação (QA do #1111, item 2), não o estado de destino. A aprovação única do 62-B3 é "Aprovar para teste". */
export function rotuloDecisao(de: StatusCredenciamento, para: StatusCredenciamento): string {
  if (para === "ativo") return de === "em_teste" ? "Aprovar o teste (ativar)" : "Reativar";
  if (para === "em_teste") return "Aprovar para teste";
  if (para === "suspenso") return "Suspender";
  return "Descredenciar";
}

export interface PosicaoRodizio {
  id: string;
  posicao: number | null;
  impedimento: string | null;
}

/**
 * A fila de rodízio de uma cidade como o admin vê: quem está elegível, na ordem em que será designado (há mais tempo
 * sem designação primeiro), e quem está fora com o motivo. Impedimentos que dependem do pedido (serviço ao dono,
 * relação declarada) aparecem na hora da designação; aqui só os da própria pessoa.
 */
export function filaDeRodizio(fila: AvaliadorFila[], cidade: string, agora: Date): PosicaoRodizio[] {
  const daCidade = fila.filter((a) => atendeCidade(a.cidade, cidade));
  const neutro = { id: "", propertyId: "", ownerId: "", cidade, tipo: "inicial" as const, teste: false, primeiroAvaliadorId: null, jaDesignados: [] };
  const historico = { servicosAoDono: [], avaliacoesDoImovel: [] };
  const t = (s: string | null) => (s ? Date.parse(s) : -Infinity);
  const ordem = [...daCidade].sort((x, y) => t(x.ultimaDesignacaoEm) - t(y.ultimaDesignacaoEm) || Date.parse(x.credenciadoEm) - Date.parse(y.credenciadoEm) || x.id.localeCompare(y.id));
  let n = 0;
  return ordem.map((a) => {
    const m: MotivoImpedimento | null = impedimento(a, neutro, historico, agora);
    return { id: a.id, posicao: m ? null : ++n, impedimento: m ? ROTULO_IMPEDIMENTO[m] : null };
  });
}

/** Os números do topo do admin ("decisões primeiro"): cada um leva à sua seção. */
/**
 * E77: o que está "a decidir" no credenciamento é só o pedido novo (solicitado). Aprovado para teste, o candidato já
 * foi decidido e espera o teste/ativação: sai da seção e da contagem e vai para "Em teste e credenciados". Regra
 * ÚNICA para a seção da tela e para o número do topo (mesma classe do E72: um número, uma fonte).
 */
export const credenciamentoADecidir = (status: StatusCredenciamento): boolean => status === "solicitado";
export const TITULO_SECAO_A_DECIDIR = "A decidir";
export const TITULO_SECAO_NA_REDE = "Em teste e credenciados";

/** E1158 (14): a janela da lista de recusas, vencidas e ausências da equipe, em dias — a leitura, o título do painel, o vazio e o número do topo. */
export const DIAS_DA_JANELA_DE_RECUSAS = 30;
export const TITULO_RECUSAS_E_AUSENCIAS = `Recusas e ausências (${DIAS_DA_JANELA_DE_RECUSAS} dias)`;
export const ROTULO_NUMERO_RECUSAS = `recusas e ausências (${DIAS_DA_JANELA_DE_RECUSAS} dias)`;

export function contagemDecisoes(e: { credenciamentos: { status: StatusCredenciamento }[]; semAvaliador: number; recusasAusencias: number; cidadesProntas: number; cidades: number }) {
  return [
    { chave: "credenciamentos", rotulo: "credenciamentos para decidir", valor: e.credenciamentos.filter((c) => credenciamentoADecidir(c.status)).length, ancora: "#credenciamento" },
    { chave: "sem-avaliador", rotulo: ROTULO_NUMERO_SEM_AVALIADOR, valor: e.semAvaliador, ancora: "#sem-avaliador" },
    { chave: "recusas", rotulo: ROTULO_NUMERO_RECUSAS, valor: e.recusasAusencias, ancora: "#recusas" },
    { chave: "chave", rotulo: `de ${e.cidades} ${e.cidades === 1 ? "cidade pronta" : "cidades prontas"} para ligar`, valor: e.cidadesProntas, ancora: "#chave" },
  ];
}

/**
 * E35-B: o complemento do passo "Identidade verificada" enquanto não está confirmada. Com o provedor de verificação
 * ainda desligado ("em breve"), avisa que o passo é da ativação e que abre perto do lançamento.
 * E1372 D1: o texto do mockup aprovado, palavra por palavra (sem "a verificação").
 */
export const TEXTO_IDENTIDADE_EM_BREVE = "Na ativação · abre perto do lançamento";
export function complementoPassoIdentidade(estado: ChaveIdentidade): string | null {
  if (estado === "confirmada") return null;
  if (estado === "indisponivel") return "não conferida agora";
  // E1106: a conferência da equipa segue o caminho do em_breve (o passo de ativação continua a pedir o laudo).
  return comoEmBreve(estado) ? TEXTO_IDENTIDADE_EM_BREVE : "Na ativação";
}

/** E235: o número do avaliador designado leva à página pública dele (/avaliadores/[numero]). */
export const hrefAvaliador = (numero: string) => `/avaliadores/${encodeURIComponent(numero)}`;

/**
 * Leitura do bloco da avaliação no painel do DONO (massa do QA ao vivo, E235): com a chave desligada, só a conta de
 * teste (profiles.is_teste) vê o bloco e o laudo — só leitura. As ações continuam exigindo vistoriaAtiva(); a chave
 * segue desligada para todo o resto.
 */
export function blocoDoDonoVisivel(chaveAtiva: boolean, donoEhTeste: boolean | null | undefined): "ativa" | "so_leitura_teste" | null {
  if (chaveAtiva) return "ativa";
  return donoEhTeste === true ? "so_leitura_teste" : null;
}
