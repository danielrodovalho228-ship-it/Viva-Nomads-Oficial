/*
  PRONTIDÃO DO ANÚNCIO — fonte única de "o que falta para publicar" (PURO).

  Uma pergunta, uma resposta, em todo lugar: editor (Revisão e botão Publicar),
  Meus imóveis, Visão geral, ação do servidor, FAQ e a ferramenta da Viva.

  Dois grupos que NUNCA se misturam:
    • obrigatórios — sem eles não publica (o banco também barra fotos e documento);
    • opcionais    — Selo Pronto para Morar, vídeo (e os pendentes que não barram: endereço
                     dos lugares, refazer a prova do nível pela câmera). Melhoram o anúncio,
                     nunca bloqueiam, nunca entram no "falta" nem baixam a %.
*/

import { pendenciasParaPublicar } from "./pendencias-para-publicar.ts";
import { hrefContinuarRascunho } from "./cartao-rascunho.ts";
import { DETALHE_FOTO_REPETIDA, ROTULO_FOTO_REPETIDA } from "../fotos/foto-repetida.ts";
import { DETALHE_MATRICULA_FALTA, DETALHE_MATRICULA_OBRIGATORIA, ROTULO_MATRICULA_ATUALIZADA } from "../documento/matricula-titularidade.ts";
import { DETALHE_CAUCAO_PENDENTE, ROTULO_CAUCAO_PENDENTE } from "../caucao/prazos.ts";
import { declaracaoCamerasFeita } from "./privacidade.ts";
import { exigeAutorizacao, ROTULO_FALTA_AUTORIZACAO } from "./operacao.ts";
import { ETAPA } from "./etapas-ids.ts";
import { DETALHE_FALTA_DISPONIBILIDADE, ROTULO_FALTA_CONSUMO, ROTULO_FALTA_DISPONIBILIDADE, ROTULO_FALTA_OPERACAO } from "./nada-nasce-decidido.ts";
import { videoDoAnuncio } from "../video-anuncio.ts";
import { ROTULO_FALTA_TIPO_ENTRADA } from "./chegada-e-pedido.ts";

import { ROTULO_FALTA_CHACARA } from "./chacara.ts";
import { MOTIVO_SEM_INTERNET } from "./internet-imovel.ts";
import { textoRefazerFoto } from "../niveis/prova-camera.ts";
export const MIN_FOTOS = 8;
export const MIN_DESCRICAO = 60;
/** FILTROS-1 (E39): item do portão de publicar quando falta a velocidade da internet. */
export const ROTULO_FALTA_INTERNET = "Velocidade da internet";

export type StatusDocumento = "none" | "pending" | "approved" | "rejected";

export interface FatosAnuncio {
  enderecoOk: boolean;
  /** Ao menos 1 banheiro e área > 0 (quartos podem ser 0 — studio). */
  detalhesOk: boolean;
  /** E1328 (decisão de 06/12): o que falta nos detalhes, para a frase da pendência. Ausente = os dois. */
  detalhesFaltam?: FaltaDosDetalhes[];
  periodoOk: boolean;
  fotos: number;
  titulo: string;
  preco: number;
  garantiaOk: boolean;
  /** Sublocado/administrado sem a autorização (declaração + documento anexado) não publica. */
  sublocacaoOk: boolean;
  /** Declaração "sem câmeras/dispositivos de gravação dentro do imóvel" feita (ordem f92bc582). */
  privacidadeOk: boolean;
  /** "own" | "subleased" | "managed" — só muda o rótulo do item que falta. */
  operacao?: string | null;
  documento: StatusDocumento;
  /**
   * Central, fatia 1c: o anúncio NOVO (rascunho) vai à revisão com o documento em análise — fica "Enviado para revisão",
   * fora da busca, e a Central só o põe no ar com o documento aprovado. Ausente = não se aplica (o já publicado continua
   * a exigir o documento aprovado).
   */
  documentoEmAnaliseBasta?: boolean;
  /** Obrigatória: mínimo de MIN_DESCRICAO caracteres. */
  descricao: string;
  /**
   * Qualificação "Antes de anunciar" (prompt 22): no cadastro novo entra na MESMA lista, visível desde o passo 1 —
   * antes era um segundo portão que só aparecia no fim. Ausente = não se aplica aqui (editor, lista de imóveis).
   */
  qualificacaoOk?: boolean;
  /**
   * Prompt 59: padrão mínimo de conforto — quantos itens da lista atual o dono ainda não confirmou. Ausente = não se
   * aplica aqui (editor de anúncio já publicado, que não muda de status). Com falta, publicar é bloqueado.
   */
  confortoFaltam?: number;
  /**
   * 61-B: tipo de entrada informado. Só se aplica a anúncio NOVO (rascunho); ausente = não se aplica (o publicado sem
   * ele segue no ar e ganha o aviso no painel).
   */
  tipoEntradaOk?: boolean;
  /**
   * E1435: o tipo do imóvel escolhido pelo dono (o rascunho NOVO; o publicado já o tem gravado). false = sem tipo, ou o
   * tipo só sugerido pela análise antiga — o Passo 1 fica pendente. Ausente = não julgado (rascunho antigo sem a chave).
   */
  tipoOk?: boolean;
  /**
   * FILTROS-1 (E39): velocidade da internet informada (Mbps), o dado que o chip "Wi-Fi" da busca lê. Só se aplica a
   * anúncio que ainda vai publicar; ausente = não se aplica (o publicado sem ela segue no ar).
   */
  internetOk?: boolean;
  /**
   * E660 + E1328 (coordenador, decisão do #4425): quantas respostas da ficha "o que tem dentro" faltam (camas, ar por
   * quarto, roupa de cama e banho, cozinha). A ficha é obrigatória para publicar e entra na lista do que falta. Só se
   * aplica ao anúncio que ainda vai publicar; ausente = não se aplica.
   */
  fichaFaltam?: number;
  /**
   * PERTO-B: lugares adicionados à mão antes da 0238 só com a "Distância" em texto, sem o endereço do lugar. Ficam fora
   * da página pública até o dono informar o endereço. Ausente = não se aplica aqui.
   */
  proximidadesSemEndereco?: number;
  /**
   * TIPO-CHACARA-B: o que falta dos campos do tipo chácara/sítio (acesso, tipo de internet, ponto no mapa). Ausente =
   * não se aplica (outro tipo, ou o publicado sem eles segue no ar). Com falta, publicar é recusado.
   */
  chacaraFaltam?: string[];
  /**
   * E102-B: o dono respondeu "Não tem internet" (temInternet, internet-imovel.ts). Publicar é recusado pelo padrão
   * mínimo, com o motivo da falta de internet — e a velocidade em branco não vira um segundo motivo. Ausente = tem.
   */
  semInternet?: boolean;
  /**
   * FOTO-NA-HORA-B: provas de nível anteriores à regra, ainda no prazo (rótulo do item e a data limite). Cada uma vira
   * um item pendente "Refaça a foto de [item] pela câmera até [data]". Ausente = não se aplica.
   */
  provasParaRefazer?: { chave: string; rotulo: string; ate: string }[];
  /**
   * E614: chaves de obrigatórios cujo valor veio pronto (padrão ou sugestão) e o dono ainda não confirmou. Valem para
   * publicar, mas não contam no "N% pronto". Ausente = todos confirmados (rascunho antigo, anúncio publicado).
   */
  naoConfirmados?: readonly string[];
  /**
   * E640 (b): uma das fotos é igual (ou quase) à de outro anúncio e a matrícula ainda não foi conferida: a publicação fica
   * travada até a equipe conferir. Ausente/false = sem trava. O dono nunca vê de quem é a outra foto.
   */
  fotoRepetidaAberta?: boolean;
  /**
   * E633: a matrícula atualizada do imóvel (prova de titularidade) já foi enviada. Só se aplica ao anúncio que ainda vai
   * publicar; ausente = não se aplica (o publicado segue no ar). Por padrão é OPCIONAL (item de melhoria).
   */
  matriculaEnviada?: boolean;
  /** E633: a chave MATRICULA_OBRIGATORIA está ligada (só com a confirmação por escrito da Dra. Beatriz). */
  matriculaObrigatoria?: boolean;
  /**
   * E637: o dono tem devolução de caução passada de 30 dias (atrás da chave CAUCAO_PRAZOS_ATIVA): anúncio novo não publica até
   * regularizar. Ausente/false = sem bloqueio.
   */
  caucaoDevolucaoPendente?: boolean;
  /**
   * E1322 (W-3): as respostas explícitas do anúncio que ainda vai publicar — a data em que fica livre (ou "Já está
   * livre"), quem opera e a estimativa de consumo. Ausente = não se aplica (o publicado conta a coluna como resposta).
   */
  disponibilidadeOk?: boolean;
  operacaoRespondida?: boolean;
  consumoOk?: boolean;
  /**
   * E1328 (decisão de 06/12): o aceite do termo da IA entra na lista do que falta (Passo 10). Só o anúncio NOVO o tem:
   * ausente = fora da lista (publicado, ou rascunho antigo sem a chave).
   */
  aceiteIaOk?: boolean;
  // Opcionais
  selo: boolean;
  video: boolean;
}

export interface ItemProntidao {
  key: string;
  label: string;
  ok: boolean;
  /** Etapa do editor onde se resolve (0..6). */
  etapa: number;
  /** Explicação curta quando falta (ex.: "em análise pela equipe"). */
  detalhe?: string;
  /** E1328: a frase inteira da pendência, quando o rótulo estático não serve ("Mais 3 fotos (mínimo 8)"). */
  texto?: string;
  /** Central, fatia 1c: o documento conta como cumprido por estar em análise (não aprovado ainda). */
  emAnalise?: boolean;
}

/** E1328 (decisão de 06/12): a frase de UMA pendência, a mesma no cartão, nas etapas e na Revisão. */
export function fraseDaPendencia(i: ItemProntidao): string {
  return i.texto ?? (i.detalhe ? `${i.label} (${i.detalhe})` : i.label);
}

export type FaltaDosDetalhes = "banheiros" | "area";

/** O que falta nos detalhes básicos (banheiros ≥ 1 e área > 0); vazio = ok. */
export function faltasDosDetalhes(banheiros: unknown, area: unknown): FaltaDosDetalhes[] {
  const f: FaltaDosDetalhes[] = [];
  if (!((Number(banheiros) || 0) >= 1)) f.push("banheiros");
  if (!((Number(area) || 0) > 0)) f.push("area");
  return f;
}

const mais = (n: number, um: string, varios: string) => `Mais ${n} ${n === 1 ? um : varios}`;

/** "Mais 3 fotos (mínimo 8)" / "Mais 1 foto (mínimo 8)": a frase exata das capturas aprovadas (sem o "de", decisão do Gerente). */
export function fraseFotos(fotos: number): string {
  return `${mais(MIN_FOTOS - fotos, "foto", "fotos")} (mínimo ${MIN_FOTOS})`;
}

/** "Mais 10 caracteres na descrição (mínimo de 60)" / "Mais 1 caractere…". */
export function fraseDescricao(tamanho: number): string {
  return `${mais(MIN_DESCRICAO - tamanho, "caractere", "caracteres")} na descrição (mínimo de ${MIN_DESCRICAO})`;
}

/** "Detalhes: falta o número de banheiros" / "…a área em m²" / "Detalhes: faltam os banheiros e a área em m²". */
export function fraseDetalhes(faltam: readonly FaltaDosDetalhes[] | undefined): string {
  // Sem saber qual (lista ausente ou vazia com o item por cumprir): os dois.
  const nada = !faltam || faltam.length === 0;
  const b = nada || faltam.includes("banheiros");
  const a = nada || faltam.includes("area");
  if (b && a) return "Detalhes: faltam os banheiros e a área em m²";
  return b ? "Detalhes: falta o número de banheiros" : "Detalhes: falta a área em m²";
}

/** E1435: o tipo que falta, na lista do que falta (o título do Passo 1). PROPOSTA DE TEXTO. */
export const ROTULO_FALTA_TIPO_DO_IMOVEL = "Tipo do imóvel";

/** E1328 (decisão de 06/12): o aceite do termo da IA, item do Passo 10. */
export const ROTULO_FALTA_ACEITE_IA = "Aceite do termo da IA";

export interface Prontidao {
  podePublicar: boolean;
  obrigatorios: ItemProntidao[];
  /** Rótulos dos obrigatórios que faltam (com o detalhe). */
  faltam: string[];
  opcionais: ItemProntidao[];
  /** Rótulos dos opcionais que melhorariam o anúncio. */
  melhorar: string[];
  /** % dos obrigatórios cumpridos (o "X% completo" de todas as telas). */
  pct: number;
}

/** Rótulo curto do documento na prontidão do editor (o inquilino nunca vê isto). */
export function rotuloDocumento(status: StatusDocumento, motivo?: string | null): string {
  if (status === "approved") return "Aprovado";
  if (status === "pending") return "Em análise";
  if (status === "rejected") {
    const m = motivo?.trim();
    return m ? `Reprovado: ${m}` : "Reprovado";
  }
  return "Não enviado";
}

const DOC_DETALHE: Record<StatusDocumento, string> = {
  none: "ainda não enviado",
  pending: "em análise pela equipe (avisamos por e-mail quando for aprovado)",
  approved: "aprovado",
  rejected: "reprovado — envie de novo",
};

/** Item condicional (como a autorização): só aparece quando a declaração falta. */
export const ROTULO_FALTA_PRIVACIDADE = "Declaração de privacidade (sem câmeras dentro do imóvel)";

/** Rótulos dos obrigatórios, na ordem (o FAQ e a Viva usam esta lista). */
export const OBRIGATORIOS_ROTULOS = [
  "Endereço preenchido",
  "Detalhes básicos (banheiros e área)",
  "Período mínimo definido",
  `Pelo menos ${MIN_FOTOS} fotos`,
  "Título do anúncio",
  `Descrição com ${MIN_DESCRICAO}+ caracteres`,
  "Preço mensal",
  "Garantia aceita",
  "Documento do imóvel aprovado",
] as const;

/** E660: a ficha "o que tem dentro" (o título aprovado do bloco, na 5.2). */
export const ROTULO_FALTA_FICHA = "O que tem dentro";

/** Item condicional do padrão mínimo de conforto (Prompt 59). */
export const ROTULO_FALTA_CONFORTO = "Padrão mínimo da Viva confirmado";

/** Item da qualificação no portão único (prompt 22). */
/** E132-A: os requisitos legais viraram declarações do cartão "Antes de publicar" (Passo 10). */
export const ROTULO_QUALIFICACAO = "Declarações do imóvel (IPTU, água, luz e gás)";

/** PERTO-B: a pendência dos lugares por perto sem o endereço do lugar. */
export const ROTULO_PROXIMIDADES_SEM_ENDERECO = "Endereço dos lugares por perto";

/** Central, fatia 1c: o detalhe do documento em análise no rascunho que já pode ir à revisão. */
export const DOC_DETALHE_EM_ANALISE_ENVIO = "em análise pela equipe — pode enviar; o anúncio vai ao ar quando a Viva aprovar o documento";

function itemDocumento(f: FatosAnuncio): ItemProntidao {
  const item: ItemProntidao = { key: "documento", label: OBRIGATORIOS_ROTULOS[8], ok: f.documento === "approved", etapa: ETAPA.documentos, detalhe: f.documento === "approved" ? undefined : DOC_DETALHE[f.documento] };
  if (f.documento === "pending" && f.documentoEmAnaliseBasta) return { ...item, ok: true, emAnalise: true, detalhe: DOC_DETALHE_EM_ANALISE_ENVIO };
  return item;
}

export function prontidaoAnuncio(f: FatosAnuncio): Prontidao {
  const obrigatorios: ItemProntidao[] = [
    { key: "endereco", label: OBRIGATORIOS_ROTULOS[0], ok: f.enderecoOk, etapa: ETAPA.endereco },
    { key: "detalhes", label: OBRIGATORIOS_ROTULOS[1], ok: f.detalhesOk, etapa: ETAPA.detalhes, texto: f.detalhesOk ? undefined : fraseDetalhes(f.detalhesFaltam) },
    { key: "periodo", label: OBRIGATORIOS_ROTULOS[2], ok: f.periodoOk, etapa: ETAPA.disponibilidade },
    { key: "fotos", label: OBRIGATORIOS_ROTULOS[3], ok: f.fotos >= MIN_FOTOS, etapa: ETAPA.fotos, detalhe: f.fotos < MIN_FOTOS ? `tem ${f.fotos}` : undefined, texto: f.fotos < MIN_FOTOS ? fraseFotos(f.fotos) : undefined },
    { key: "titulo", label: OBRIGATORIOS_ROTULOS[4], ok: f.titulo.trim().length >= 3, etapa: ETAPA.descricao },
    {
      key: "descricao",
      label: OBRIGATORIOS_ROTULOS[5],
      ok: f.descricao.trim().length >= MIN_DESCRICAO,
      etapa: ETAPA.descricao,
      detalhe: f.descricao.trim().length < MIN_DESCRICAO ? `tem ${f.descricao.trim().length}` : undefined,
      texto: f.descricao.trim().length < MIN_DESCRICAO ? fraseDescricao(f.descricao.trim().length) : undefined,
    },
    { key: "preco", label: OBRIGATORIOS_ROTULOS[6], ok: f.preco > 0, etapa: ETAPA.preco },
    // E1322: a caução é a regra (gravada pelo servidor), não uma escolha — o item fica cumprido sempre.
    { key: "garantia", label: OBRIGATORIOS_ROTULOS[7], ok: true, etapa: ETAPA.preco },
    itemDocumento(f),
  ];
  if (f.qualificacaoOk !== undefined) {
    obrigatorios.push({ key: "qualificacao", label: ROTULO_QUALIFICACAO, ok: f.qualificacaoOk, etapa: ETAPA.documentos, detalhe: f.qualificacaoOk ? undefined : "um toque cada, na etapa Documentos e confiança" });
  }
  if (f.aceiteIaOk !== undefined) {
    obrigatorios.push({ key: "aceite_ia", label: ROTULO_FALTA_ACEITE_IA, ok: f.aceiteIaOk, etapa: ETAPA.revisao });
  }
  if (f.tipoOk === false) {
    obrigatorios.push({ key: "tipo", label: ROTULO_FALTA_TIPO_DO_IMOVEL, ok: false, etapa: ETAPA.tipo });
  }
  if (f.tipoEntradaOk === false) {
    obrigatorios.push({ key: "tipo_entrada", label: ROTULO_FALTA_TIPO_ENTRADA, ok: false, etapa: ETAPA.regras, detalhe: "porteiro, chave, cofre ou fechadura com código" });
  }
  if (f.semInternet) {
    obrigatorios.push({ key: "sem_internet", label: MOTIVO_SEM_INTERNET, ok: false, etapa: ETAPA.detalhes });
  } else if (f.internetOk === false) {
    obrigatorios.push({ key: "internet", label: ROTULO_FALTA_INTERNET, ok: false, etapa: ETAPA.comodidades, detalhe: "em Mbps, ao lado do padrão mínimo" });
  }
  if (f.fichaFaltam !== undefined && f.fichaFaltam > 0) {
    const n = f.fichaFaltam;
    obrigatorios.push({ key: "ficha", label: ROTULO_FALTA_FICHA, ok: false, etapa: ETAPA.comodidades, detalhe: n === 1 ? "falta 1 item" : `faltam ${n} itens` });
  }
  if (f.chacaraFaltam && f.chacaraFaltam.length > 0) {
    obrigatorios.push({ key: "chacara", label: ROTULO_FALTA_CHACARA, ok: false, etapa: ETAPA.detalhes, detalhe: `falta ${f.chacaraFaltam.join(", ")}` });
  }
  if (!f.sublocacaoOk) {
    const label = f.operacao === "managed" ? ROTULO_FALTA_AUTORIZACAO.managed : ROTULO_FALTA_AUTORIZACAO.subleased;
    obrigatorios.push({ key: "sublocacao", label, ok: false, etapa: ETAPA.documentos });
  }
  if (!f.privacidadeOk) {
    obrigatorios.push({ key: "privacidade", label: ROTULO_FALTA_PRIVACIDADE, ok: false, etapa: ETAPA.comodidades });
  }
  if (f.confortoFaltam !== undefined && f.confortoFaltam > 0) {
    const n = f.confortoFaltam;
    obrigatorios.push({ key: "conforto", label: ROTULO_FALTA_CONFORTO, ok: false, etapa: ETAPA.comodidades, detalhe: n === 1 ? "falta 1 item" : `faltam ${n} itens` });
  }
  if (f.fotoRepetidaAberta) {
    obrigatorios.push({ key: "foto_repetida", label: ROTULO_FOTO_REPETIDA, ok: false, etapa: ETAPA.revisao, detalhe: DETALHE_FOTO_REPETIDA });
  }
  // E633: a matrícula atualizada entra como OBRIGATÓRIA só com a chave ligada; senão é um opcional (nunca bloqueia).
  const matriculaObrigatoriaAgora = f.matriculaEnviada !== undefined && f.matriculaObrigatoria === true;
  if (matriculaObrigatoriaAgora) {
    obrigatorios.push({ key: "matricula_atualizada", label: ROTULO_MATRICULA_ATUALIZADA, ok: f.matriculaEnviada === true, etapa: ETAPA.documentos, detalhe: f.matriculaEnviada ? undefined : DETALHE_MATRICULA_OBRIGATORIA });
  }
  if (f.disponibilidadeOk === false) {
    obrigatorios.push({ key: "disponibilidade", label: ROTULO_FALTA_DISPONIBILIDADE, ok: false, etapa: ETAPA.disponibilidade, detalhe: DETALHE_FALTA_DISPONIBILIDADE });
  }
  if (f.consumoOk === false) {
    obrigatorios.push({ key: "consumo", label: ROTULO_FALTA_CONSUMO, ok: false, etapa: ETAPA.preco });
  }
  if (f.operacaoRespondida === false) {
    obrigatorios.push({ key: "operacao", label: ROTULO_FALTA_OPERACAO, ok: false, etapa: ETAPA.documentos });
  }
  if (f.caucaoDevolucaoPendente) {
    obrigatorios.push({ key: "caucao_pendente", label: ROTULO_CAUCAO_PENDENTE, ok: false, etapa: ETAPA.revisao, detalhe: DETALHE_CAUCAO_PENDENTE });
  }
  // E233-A: não há item de vaga no plano — o limite de anúncios do modelo antigo saiu.
  const opcionais: ItemProntidao[] = [
    { key: "selo", label: "Selo Pronto para Morar", ok: f.selo, etapa: ETAPA.endereco },
    { key: "video", label: "Vídeo do imóvel", ok: f.video, etapa: ETAPA.fotos },
  ];
  if (f.matriculaEnviada !== undefined && !matriculaObrigatoriaAgora) {
    opcionais.push({ key: "matricula_atualizada", label: ROTULO_MATRICULA_ATUALIZADA, ok: f.matriculaEnviada, etapa: ETAPA.documentos, detalhe: f.matriculaEnviada ? undefined : DETALHE_MATRICULA_FALTA });
  }
  if (f.proximidadesSemEndereco !== undefined && f.proximidadesSemEndereco > 0) {
    const n = f.proximidadesSemEndereco;
    opcionais.push({ key: "proximidades_endereco", label: ROTULO_PROXIMIDADES_SEM_ENDERECO, ok: false, etapa: ETAPA.comodidades, detalhe: n === 1 ? "1 lugar sem endereço não aparece no anúncio" : `${n} lugares sem endereço não aparecem no anúncio` });
  }
  for (const p of f.provasParaRefazer ?? []) {
    opcionais.push({ key: `refazer_foto_${p.chave}`, label: textoRefazerFoto(p.rotulo, p.ate), ok: false, etapa: ETAPA.comodidades });
  }
  // E614: os itens condicionais (internet, privacidade, tipo de entrada, padrão mínimo, chácara, autorização) só entram
  // na lista enquanto faltam; resolvidos, contam como FEITOS no número (antes saíam da conta e o % mal se mexia).
  const resolvidos = [
    f.tipoEntradaOk === true,
    !f.semInternet && f.internetOk === true,
    // A privacidade só é item do anúncio que ainda vai publicar (no publicado, `privacidadeOk: true` quer dizer "não se
    // aplica"); o marcador dessa fase é o tipo de entrada, que só se passa ao anúncio novo.
    f.tipoEntradaOk !== undefined && f.privacidadeOk,
    f.confortoFaltam !== undefined && f.confortoFaltam <= 0,
    f.chacaraFaltam !== undefined && f.chacaraFaltam.length === 0,
    f.sublocacaoOk && (f.operacao === "subleased" || f.operacao === "managed"),
    f.disponibilidadeOk === true,
    f.consumoOk === true,
    f.operacaoRespondida === true,
  ].filter(Boolean).length;
  const naoConfirmado = new Set(f.naoConfirmados ?? []);
  const cumpridos = obrigatorios.filter((i) => i.ok && !naoConfirmado.has(i.key)).length + resolvidos;
  return {
    podePublicar: obrigatorios.every((i) => i.ok),
    obrigatorios,
    faltam: obrigatorios.filter((i) => !i.ok).map(fraseDaPendencia),
    opcionais,
    melhorar: opcionais.filter((i) => !i.ok).map((i) => i.label),
    pct: Math.round((cumpridos / (obrigatorios.length + resolvidos)) * 100),
  };
}

/**
 * E498: o texto do progresso, um só em todas as telas (cartão do Início, rodapé de cada passo do assistente): "25% pronto".
 * O número é sempre o pct da prontidão (o que está cumprido), nunca a posição do passo.
 */
export const textoPronto = (p: Pick<Prontidao, "pct">) => `${p.pct}% pronto`;

export interface ItemChecklist {
  key: string;
  label: string;
  ok: boolean;
  detalhe?: string;
  /** Leva ao campo certo (etapa do editor do rascunho). */
  href: string;
}

export interface ChecklistAnuncio {
  itens: ItemChecklist[];
  /** Primeiro item que falta, em destaque ("próximo passo"); null = tudo feito. */
  proximo: ItemChecklist | null;
}

/**
 * Checklist clicável do "Anúncio em andamento" (ordem de8761b0, item 1): cada
 * obrigatório vira ✓ feito / ○ falta com link direto para a etapa do editor.
 * Etapas do cadastro em 5 (prompt 10): 0 Onde fica (endereço e DOCUMENTO), 1 Fotos, 2 O que encontramos,
 * 3 Preço e disponibilidade, 4 Revisar. O documento fica na etapa 1 (conferência automática na hora).
 */
export function checklistAnuncio(p: Prontidao, draftId: string): ChecklistAnuncio {
  const id = encodeURIComponent(draftId);
  // E498: a lista segue a ORDEM DOS PASSOS do assistente (antes vinha na ordem dos obrigatórios — o "Período" do Passo 9
  // antes das Fotos do Passo 2). Ordenação estável: dentro do mesmo passo, a ordem da prontidão.
  const ordenados = p.obrigatorios.map((i, n) => ({ i, n })).sort((a, b) => a.i.etapa - b.i.etapa || a.n - b.n).map((x) => x.i);
  const itens = ordenados.map((i): ItemChecklist => {
    const etapa = i.etapa;
    return {
      key: i.key,
      label: i.label,
      ok: i.ok,
      detalhe: i.detalhe,
      href: `/dashboard/imoveis/novo?draft=${id}&etapa=${etapa}`,
    };
  });
  return { itens, proximo: itens.find((i) => !i.ok) ?? null };
}

/**
 * E507: o destino ÚNICO de "Continuar editando" / "Continuar de onde parou" de um rascunho — o 1º passo que falta, na
 * ordem dos passos (o mesmo "próximo" da lista do Início); com tudo cumprido, a Revisão. Antes a lista abria no passo
 * guardado no rascunho e o Início no item que falta: o mesmo rascunho abria em passos diferentes.
 */
export function hrefRetomarRascunho(p: Prontidao | null | undefined, draftId: string): string {
  const id = encodeURIComponent(draftId);
  // Sem a prontidão lida (falha de leitura), o assistente decide pelo que está gravado — nunca um passo inventado.
  if (!p) return `/dashboard/imoveis/novo?draft=${id}`;
  // E1331 (PR 2): a 1.ª etapa com pendência sai da função única (pendenciasParaPublicar) — o mesmo destino do
  // "Continuar editando" do cartão de Meus imóveis e do "Continuar de onde parou" do Início.
  return hrefContinuarRascunho(pendenciasParaPublicar(p), draftId);
}

/** Âncoras do vídeo: a seção Vídeo do editor por seções e o bloco de vídeo do passo Fotos do assistente (65-B). */
export const ANCORA_VIDEO_EDITOR = "secao-video";
export const ANCORA_VIDEO_ASSISTENTE = "bloco-video";

/**
 * Para onde leva um item de "Para melhorar" (65-B). Hoje só o vídeo tem destino próprio: anúncio existente vai à seção
 * Vídeo do editor por seções; rascunho no assistente vai ao bloco de vídeo do passo Fotos. null = sem link.
 */
export function hrefParaMelhorar(key: string, imovelId: string, noAssistente: boolean): string | null {
  const id = encodeURIComponent(imovelId);
  // FOTO-NA-HORA-B: refazer a prova pela câmera → a tela Nível, ruído e extras, já no item.
  if (key.startsWith("refazer_foto_")) return `/dashboard/imoveis/${id}/nivel?fotografar=${encodeURIComponent(key.slice("refazer_foto_".length))}#nivel-itens`;
  // Defeito 1 da prova ao vivo (15/12): a matrícula envia-se no assistente, na etapa Documentos daquele anúncio — o
  // editor não tem onde a enviar.
  if (key === "matricula_atualizada") return `/dashboard/imoveis/novo?draft=${id}&etapa=documentos`;
  if (key !== "video") return null;
  return noAssistente
    ? `/dashboard/imoveis/novo?draft=${id}&etapa=${ETAPA.fotos}#${ANCORA_VIDEO_ASSISTENTE}`
    : `/dashboard/imoveis/${id}/editar#${ANCORA_VIDEO_EDITOR}`;
}

/** Linha do banco (properties + fotos + documento) → fatos. */
export interface LinhaAnuncio {
  title: string | null;
  address: string | null;
  city: string | null;
  bathrooms: number | null;
  area_m2: number | null;
  min_period_days: number | null;
  monthly_price: number | string | null;
  garantias_aceitas: string[] | null;
  ownership_type: string | null;
  sublease_authorized: boolean | null;
  /** 0091: o documento da operação está anexado (undefined = banco sem a 0091). */
  autorizacao_anexada?: boolean | null;
  /** 0116: declaração de privacidade (undefined = banco sem a 0116 → não barra). */
  sem_cameras_interior?: boolean | null;
  description: string | null;
  ready_to_live_badge: boolean | null;
  video_url: string | null;
  /** 0211: vídeo enviado como arquivo (65-B: conta para o fato "Vídeo" tanto quanto o link). */
  video_arquivo?: string | null;
}

export function fatosDaLinha(p: LinhaAnuncio, fotos: number, documento: StatusDocumento): FatosAnuncio {
  return {
    enderecoOk: !!(p.address?.trim() && p.city?.trim()),
    detalhesOk: faltasDosDetalhes(p.bathrooms, p.area_m2).length === 0,
    detalhesFaltam: faltasDosDetalhes(p.bathrooms, p.area_m2),
    periodoOk: (Number(p.min_period_days) || 0) > 0,
    fotos,
    titulo: p.title ?? "",
    preco: Number(p.monthly_price) || 0,
    garantiaOk: (p.garantias_aceitas ?? []).length > 0,
    // Sem a 0091 (coluna ausente) vale a regra antiga: só a declaração.
    sublocacaoOk: !exigeAutorizacao(p.ownership_type) || (!!p.sublease_authorized && p.autorizacao_anexada !== false),
    privacidadeOk: p.sem_cameras_interior === undefined ? true : declaracaoCamerasFeita(p.sem_cameras_interior),
    operacao: p.ownership_type,
    documento,
    descricao: p.description ?? "",
    selo: !!p.ready_to_live_badge,
    video: videoDoAnuncio({ videoArquivo: p.video_arquivo, videoUrl: p.video_url }).tipo !== null,
  };
}

export interface FaixaDocumentoAprovado {
  titulo: string;
  /** Rótulos que ainda faltam (sem o documento, que já está aprovado). Vazio = é só publicar. */
  faltam: string[];
}

/**
 * Faixa "Documento aprovado — falta publicar" (#58): aparece só em rascunho cujo
 * documento já foi aprovado, para o dono não esperar por algo que já aconteceu.
 * Diz exatamente o que falta (o botão Publicar usa a mesma lista).
 */
export function faixaDocumentoAprovado(comp: Prontidao, statusImovel: string): FaixaDocumentoAprovado | null {
  if (statusImovel !== "draft") return null;
  const doc = comp.obrigatorios.find((i) => i.key === "documento");
  // Fatia 1c: em análise conta para enviar, mas não é "Documento aprovado".
  if (!doc?.ok || doc.emAnalise) return null;
  const faltam = comp.obrigatorios.filter((i) => !i.ok).map(fraseDaPendencia);
  return {
    titulo: faltam.length === 0 ? "Documento aprovado — é só publicar" : "Documento aprovado — falta publicar",
    faltam,
  };
}

/**
 * E984: as pendências COM PRAZO (a prova a refazer pela câmera até uma data — vencida, o item deixa de contar e o nível
 * cai). Num anúncio publicado o cartão não mostra o "% completo" (E567), mas o prazo continua a aparecer.
 */
export function pendenciasComPrazo<T extends { key: string; ok: boolean }>(opcionais: readonly T[]): T[] {
  return opcionais.filter((o) => !o.ok && o.key.startsWith("refazer_foto_"));
}
