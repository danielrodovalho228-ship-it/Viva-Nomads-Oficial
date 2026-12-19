/*
  E1387, vistoria guiada, F2: o CONTRATO DO SERVIDOR (§49, ordem do coordenador de 18/12/2026). PURO: nenhuma rota
  existe ainda. A Code 5 constrói a F2.1 e a F2.2 do app contra isto, com servidor falso; o PR da F2 do servidor
  (migração, regras de acesso por fase e armazenamento privado) implementa exatamente isto. O texto completo está em
  docs/vistoria-guiada/f2-contrato-servidor.md. Mudar este ficheiro é mudar o contrato: passa pelo coordenador.

  Autenticação (resposta à Q2): a sessão do site, como o resto do app. O pedido leva o cookie da sessão do site
  (fetch com credentials "include"); não há chave de serviço nem chave própria no app, e o servidor não aceita nenhuma.
  Toda a leitura e gravação passa por estas rotas, que conferem a sessão, a chave do piloto, a parte e a fase; as
  regras de acesso do banco ficam por baixo. Fotos e vídeos sobem por link de envio assinado, emitido pelo servidor
  para o armazenamento privado.

  Os nomes dos campos das telas 1 e 2 são os da proposta da Code 5 (app, src/vistoria/contrato-f2.ts, #82), sem
  mudança. O documento final chama-se sempre "Registro de estado do imóvel".
*/

import { nomeCompleto } from "../perfil/perfil-publico.ts";

/**
 * .1: entregue a 18/12. .2: as cinco regras do coordenador às dúvidas (18/12/2026, 11:21 CST), mais abaixo.
 * .3: midiaId da sugestão. .4 (§52 do coordenador): pessoas (F) e contestadoEm (K), ambos opcionais.
 * .5 (§61): o cômodo não vistoriado. .6 (§63): a resposta da conferência por cômodo marcado.
 * .7 (§70): o papel de cada parte (pessoas.captura.papel e pessoas.conferencia.papel), opcional.
 */
export const CONTRATO_F2 = { versao: "f2-servidor.7", data: "2026-12-18" } as const;

export const BASE = "/api/vistoria-guiada";

// ── Fases, papéis e ações ──

/** As fases da vistoria (§3.1 do modelo). `cancelada` (V4) existe, mas não abre nada. */
export const FASES = ["captura", "conferencia", "divergencia", "registro", "cancelada"] as const;
export type Fase = (typeof FASES)[number];

/** As mesmas quatro do validador do app (FASES_QUE_ABREM). */
export const FASES_QUE_ABREM = ["captura", "conferencia", "divergencia", "registro"] as const;

/** O papel da conta da sessão NESTA vistoria: a conta da captura ou a conta da conferência (V2). */
export type Papel = "captura" | "conferencia";

export const ACOES = [
  "acesso",
  "lista",
  "vistoria",
  "pontoDoImovel",
  "localizacao",
  "midiaDaCaptura",
  "midiaDaContestacao",
  "midiaPedidaPelaEquipe",
  "confirmarMidia",
  "marca",
  "respostaDaSugestao",
  "enviarCaptura",
  // f2-servidor.5 (§61): a marca do cômodo não vistoriado.
  "naoVistoriado",
  "conferenciaDoItem",
  // f2-servidor.6 (§63): a resposta da conferência ao cômodo marcado não vistoriado.
  "respostaDoComodo",
  "enviarConferencia",
  "aceiteDoRegistro",
] as const;
export type Acao = (typeof ACOES)[number];

const NINGUEM: readonly Papel[] = [];
const AS_DUAS: readonly Papel[] = ["captura", "conferencia"];
const CAPTURA: readonly Papel[] = ["captura"];
const CONFERENCIA: readonly Papel[] = ["conferencia"];
const so = (f: Partial<Record<Fase, readonly Papel[]>>): Record<Fase, readonly Papel[]> =>
  Object.fromEntries(FASES.map((x) => [x, f[x] ?? NINGUEM])) as Record<Fase, readonly Papel[]>;

/**
 * Quem pode o quê, em cada fase. Conferido no servidor em TODO pedido, depois da sessão, da chave do piloto e de a conta
 * ser parte do contrato; as regras de acesso do banco repetem a mesma matriz por baixo (V2, trava 9.1).
 * `acesso` não depende de vistoria: a matriz marca-o aberto às duas para a tabela ficar completa.
 */
export const PERMISSOES: Record<Acao, Record<Fase, readonly Papel[]>> = {
  acesso: so({ captura: AS_DUAS, conferencia: AS_DUAS, divergencia: AS_DUAS, registro: AS_DUAS }),
  // A lista mostra a fase (o selo) às duas partes, em todas as fases, até cancelada: a outra parte vê, sem ação.
  lista: so({ captura: AS_DUAS, conferencia: AS_DUAS, divergencia: AS_DUAS, registro: AS_DUAS, cancelada: AS_DUAS }),
  vistoria: so({ captura: CAPTURA, conferencia: CONFERENCIA, divergencia: AS_DUAS, registro: AS_DUAS }),
  // O ponto do imóvel só serve para o aparelho dizer "dentro do raio" de uma foto que ainda se pode tirar.
  pontoDoImovel: so({ captura: CAPTURA, conferencia: CONFERENCIA, divergencia: AS_DUAS }),
  localizacao: so({ captura: CAPTURA, conferencia: CONFERENCIA, divergencia: AS_DUAS }),
  midiaDaCaptura: so({ captura: CAPTURA }),
  midiaDaContestacao: so({ conferencia: CONFERENCIA }),
  // Só a parte a quem a equipe pediu a foto (o servidor confere o pedido em aberto); a matriz deixa as duas tentar.
  midiaPedidaPelaEquipe: so({ divergencia: AS_DUAS }),
  // A confirmação segue a regra da finalidade da mídia e só o autor confirma; aqui, a união das três.
  confirmarMidia: so({ captura: CAPTURA, conferencia: CONFERENCIA, divergencia: AS_DUAS }),
  marca: so({ captura: CAPTURA }),
  respostaDaSugestao: so({ captura: CAPTURA }),
  enviarCaptura: so({ captura: CAPTURA }),
  // f2-servidor.5 (§61): uma célula só — a captura, na fase captura.
  naoVistoriado: so({ captura: CAPTURA }),
  conferenciaDoItem: so({ conferencia: CONFERENCIA }),
  // f2-servidor.6 (§63): uma célula só — a conferência, na fase conferência.
  respostaDoComodo: so({ conferencia: CONFERENCIA }),
  enviarConferencia: so({ conferencia: CONFERENCIA }),
  aceiteDoRegistro: so({ registro: AS_DUAS }),
};

export function permite(acao: Acao, fase: Fase, papel: Papel): boolean {
  return PERMISSOES[acao][fase].includes(papel);
}

// ── Rotas ──

export type Metodo = "GET" | "POST" | "PUT";
export interface Rota {
  metodo: Metodo;
  caminho: string;
  /** Toda a escrita leva o cabeçalho Idempotency-Key (UUID v4); nenhuma leitura. */
  idempotencia: boolean;
}

const r = (metodo: Metodo, resto: string): Rota => ({ metodo, caminho: `${BASE}${resto}`, idempotencia: metodo !== "GET" });

export const ROTAS = {
  acesso: r("GET", "/acesso"),
  lista: r("GET", "/vistorias"),
  vistoria: r("GET", "/vistorias/{vistoriaId}"),
  pontoDoImovel: r("GET", "/vistorias/{vistoriaId}/ponto-do-imovel"),
  localizacao: r("POST", "/vistorias/{vistoriaId}/localizacao"),
  /** Pede o link de envio de uma mídia (as três finalidades: captura, contestacao, pedido-da-equipe). */
  envioDeMidia: r("POST", "/vistorias/{vistoriaId}/midias"),
  confirmarMidia: r("POST", "/vistorias/{vistoriaId}/midias/{midiaId}/confirmar"),
  marca: r("PUT", "/vistorias/{vistoriaId}/itens/{itemId}/marca"),
  respostaDaSugestao: r("PUT", "/vistorias/{vistoriaId}/sugestoes/{sugestaoId}/resposta"),
  enviarCaptura: r("POST", "/vistorias/{vistoriaId}/enviar-captura"),
  /** f2-servidor.5: marca (motivo) ou desfaz (motivo null) o cômodo não vistoriado. */
  naoVistoriado: r("PUT", "/vistorias/{vistoriaId}/comodos/{comodoId}/nao-vistoriado"),
  conferenciaDoItem: r("PUT", "/vistorias/{vistoriaId}/itens/{itemId}/conferencia"),
  /** f2-servidor.6: aceita ou contesta (com motivo) um cômodo marcado não vistoriado. */
  respostaDoComodo: r("PUT", "/vistorias/{vistoriaId}/comodos/{comodoId}/resposta"),
  enviarConferencia: r("POST", "/vistorias/{vistoriaId}/enviar-conferencia"),
  aceiteDoRegistro: r("POST", "/vistorias/{vistoriaId}/registro/{versao}/aceite"),
} as const satisfies Record<string, Rota>;
export type NomeDaRota = keyof typeof ROTAS;

/** Ids nos caminhos: UUID (vistoria, mídia, sugestão) ou id do roteiro (item); a versão é um inteiro. */
const ID = /^[A-Za-z0-9_-]{1,64}$/;

/** O caminho de uma rota com os parâmetros preenchidos; parâmetro em falta ou torto: erro. */
export function caminhoDaRota(nome: NomeDaRota, p: Record<string, string | number>): string {
  return ROTAS[nome].caminho.replace(/\{(\w+)\}/g, (_, k: string) => {
    const v = p[k];
    if (v === undefined || !ID.test(String(v))) throw new Error(`${nome}: parâmetro ${k} em falta ou inválido`);
    return String(v);
  });
}

// ── Erros ──

/** Corpo de toda resposta de erro: `{ error, codigo }` (+ `faltam` em `incompleta`). Cache-Control: no-store. */
export const CODIGOS = {
  sem_sessao: { estado: 401, texto: "Entre na sua conta para continuar." },
  piloto_fechado: { estado: 403, texto: "A vistoria guiada ainda não está disponível para esta conta." },
  nao_encontrada: { estado: 404, texto: "Vistoria não encontrada." },
  pedido_invalido: { estado: 400, texto: "Pedido inválido." },
  fase_nao_permite: { estado: 409, texto: "Esta etapa da vistoria não permite esta ação agora." },
  vistoria_fechada: { estado: 409, texto: "Esta vistoria foi cancelada." },
  incompleta: { estado: 409, texto: "Ainda faltam itens para enviar." },
  versao_superada: { estado: 409, texto: "Há uma versão mais nova do registro para aceitar." },
  idempotencia_reutilizada: { estado: 409, texto: "Este pedido já foi feito com outros dados." },
  envio_expirado: { estado: 410, texto: "O envio demorou demais. Tire a foto de novo." },
  arquivo_grande: { estado: 413, texto: "Arquivo grande demais." },
  arquivo_invalido: { estado: 415, texto: "Arquivo inválido." },
  cerca: { estado: 422, texto: "Este envio não é aceito na vistoria." },
  limite: { estado: 429, texto: "Muitos pedidos seguidos. Tente de novo daqui a pouco." },
  indisponivel: { estado: 503, texto: "Não foi possível falar com o servidor agora." },
} as const satisfies Record<string, { estado: number; texto: string }>;
export type CodigoDeErro = keyof typeof CODIGOS;

export type FaltaParaEnviar =
  | { tipo: "vaga"; comodoId: string; vaga: string }
  | { tipo: "marca"; comodoId: string; itemId: string }
  | { tipo: "sugestao"; sugestaoId: string }
  | { tipo: "conferencia"; itemId: string }
  /** f2-servidor.6: um cômodo marcado não vistoriado ainda sem a resposta da conferência. */
  | { tipo: "comodo"; comodoId: string };

export interface RespostaDeErro {
  error: string;
  codigo: CodigoDeErro;
  faltam?: FaltaParaEnviar[];
}

// ── Mídia e limites ──

export const ORIGEM_DA_MIDIA = "camera-do-app";
export const FINALIDADES = ["captura", "contestacao", "pedido-da-equipe"] as const;
export type Finalidade = (typeof FINALIDADES)[number];

export const LIMITES = {
  /** O link de envio do armazenamento vale 2 h (limite do armazenamento); o servidor só confirma até 15 min depois de o emitir. */
  confirmacaoDoEnvioS: 900,
  /** URLs assinadas de leitura das mídias: 5 min. */
  urlDeLeituraS: 300,
  foto: { tipos: ["image/jpeg"], bytesMaximo: 15 * 1024 * 1024 },
  video: { tipos: ["video/mp4", "video/quicktime"], bytesMaximo: 100 * 1024 * 1024, duracaoMaximaS: 60 },
  notaMaximaCaracteres: 280,
  /** Escritas por conta e por vistoria, por hora (429 com Retry-After). */
  escritasPorHora: 600,
} as const;

/** Uma mídia como o servidor a devolve. Nunca coordenadas; `url` só depois de confirmada. */
export interface MidiaNaResposta {
  id: string;
  tipo: "foto" | "video";
  origem: typeof ORIGEM_DA_MIDIA;
  /** Só vídeo, e sempre false. */
  som?: false;
  finalidade: Finalidade;
  comodoId: string;
  itemId: string | null;
  vaga: string | null;
  /** "eu" ou a outra parte, pelo papel; nunca a conta de outra pessoa. */
  autor: Papel;
  tiradaEm: string;
  recebidaEm: string;
  dentroDoRaio: boolean;
  precisaoM: number | null;
  duracaoS: number | null;
  url: string;
  urlExpiraEm: string;
}

// ── Pedidos (corpo JSON) ──

export const ACHADOS = ["OK", "Desgaste normal", "Sujeira", "Dano", "Falta", "Não verificado"] as const;
export type Achado = (typeof ACHADOS)[number];
export type Modo = "testado" | "observado";

// ── As cinco regras do coordenador (18/12/2026, 11:21 CST) ──

/** Regra 1, o link de envio: validade técnica de 2 h (armazenamento), o "curto" garantido pelo servidor. */
export const REGRAS_DO_ENVIO = {
  /** O link só serve para o objeto daquele caminho. */
  umLinkUmArquivo: true,
  /** O caminho é escolhido pelo servidor (contrato, momento, fase, id da mídia): caminhoDoArquivo. */
  caminhoDoServidor: true,
  /** Um segundo envio para o mesmo caminho falha. */
  substituicao: false,
  /** Nenhuma política deixa listar o bucket. */
  listagem: false,
  /** O que a confirmação confere; se alguma falha, apaga e recusa. */
  confirmacaoConfere: ["tamanho", "primeiros-bytes", "fase-aberta", "sha256", "video-mudo"],
  falhaApagaERecusa: true,
  /** A rotina apaga o que não foi confirmado neste prazo. */
  rotinaApagaNaoConfirmadosS: 900,
  /** Até confirmado, ninguém lê o arquivo: nem URL de leitura, nem linha na resposta. */
  naoConfirmadoLegivel: false,
  /** O link nunca vai para registos nem para mensagens de erro. */
  linkEmRegistosOuErros: false,
} as const;

const EXTENSAO: Record<string, string> = { "image/jpeg": "jpg", "video/mp4": "mp4", "video/quicktime": "mov" };

/** O caminho do arquivo no bucket privado, escolhido pelo servidor. Parte torta ou tipo fora da lista: erro. */
export function caminhoDoArquivo(p: { contratoId: string; momento: "entrada" | "saida"; fase: Fase; midiaId: string; mime: string }): string {
  for (const k of ["contratoId", "midiaId"] as const) if (!ID.test(p[k])) throw new Error(`caminhoDoArquivo: ${k} inválido`);
  const ext = EXTENSAO[p.mime];
  if (!ext) throw new Error("caminhoDoArquivo: tipo fora da lista");
  return `${p.contratoId}/${p.momento}/${p.fase}/${p.midiaId}.${ext}`;
}

/** A fase em que cada finalidade de mídia se envia e se confirma ("o arquivo pertence à fase aberta"). */
export function faseDaFinalidade(f: Finalidade): Fase {
  return f === "captura" ? "captura" : f === "contestacao" ? "conferencia" : "divergencia";
}

/**
 * Regra 2, o ponto do imóvel: a coordenada do imóvel é o endereço exato, por isso a porta é a do A21 (as partes do
 * contrato assinado pelas duas) e o avaliador designado desta vistoria, só nas fases em que a rota está aberta.
 */
export const REGRAS_DO_PONTO = {
  porta: "A21",
  contratoAssinadoPelasDuas: true,
  avaliadorDesignado: true,
  fases: ["captura", "conferencia", "divergencia"],
  cache: "no-store",
  coordenadaEmRegistos: false,
  /** O app manda só "dentro ou fora do raio". */
  localizacaoDaPessoaSaiDoAparelho: false,
} as const;

/**
 * Regras 3 e 4: só a sessão do site. Se as chamadas nativas não levarem o cookie, a única saída aceite é a MESMA sessão
 * do site passada de dentro do app e conferida pelo servidor como qualquer sessão, e só com o coordenador; nunca uma
 * chave própria do app. A integridade do aparelho fica fora da F2 (proposta para depois do lançamento do app).
 */
export const REGRAS_DA_SESSAO = {
  so: "sessao-do-site",
  chaveDoApp: false,
  alternativaSoComCoordenador: true,
  integridadeDoAparelhoNaF2: false,
} as const;

/** Regra 5: a origem é "camera-do-app". Na leitura, a grafia antiga "camera-da-app" normaliza; o resto não é mídia aceite. */
export function normalizarOrigem(o: unknown): typeof ORIGEM_DA_MIDIA | null {
  return o === ORIGEM_DA_MIDIA || o === "camera-da-app" ? ORIGEM_DA_MIDIA : null;
}

export interface PedidoDeLocalizacao {
  dentroDoRaio: boolean;
  precisaoM: number | null;
  medidaEm: string;
}

export interface PedidoDeEnvioDeMidia {
  finalidade: Finalidade;
  tipo: "foto" | "video";
  origem: typeof ORIGEM_DA_MIDIA;
  /** Obrigatório e false quando tipo = video. */
  som?: false;
  mime: string;
  bytes: number;
  /** sha-256 do arquivo, em hexadecimal minúsculo. */
  sha256: string;
  comodoId: string;
  itemId: string | null;
  /** A foto obrigatória que preenche (só finalidade captura). */
  vaga: string | null;
  /** Só finalidade pedido-da-equipe. */
  divergenciaId: string | null;
  tiradaEm: string;
  dentroDoRaio: boolean;
  precisaoM: number | null;
  duracaoS: number | null;
  /** "Refazer": a mídia que esta substitui (a anterior fica guardada, fora do registro). */
  substitui: string | null;
}

export interface RespostaDeEnvioDeMidia {
  midiaId: string;
  envio: { url: string; metodo: "PUT"; cabecalhos: Record<string, string>; confirmarAte: string };
}

export interface PedidoDeMarca {
  modo: Modo;
  /** null: tocar de novo desfaz (volta a "por marcar"). */
  estado: Achado | null;
  nota: string | null;
  tocadoEm: string;
}

export interface PedidoDeRespostaDaSugestao {
  resposta: "confirmar" | "corrigir" | "descartar" | "incluir";
  /** Obrigatória em corrigir; as palavras da pessoa. */
  correcao: string | null;
  tocadoEm: string;
}

/** f2-servidor.5 (§61): o corpo da marca do cômodo não vistoriado. null desfaz a marca. */
export interface PedidoDeNaoVistoriado {
  motivo: string | null;
}

/**
 * f2-servidor.5 (§56 e §61 do coordenador): o cômodo não vistoriado. É uma marca NO CÔMODO, nunca marcas falsas nos
 * itens: no registro, os itens desse cômodo saem «Não verificado», por derivação. Só a conta da captura, só na fase
 * captura, e só num cômodo sem foto da captura confirmada; uma foto da captura confirmada depois no cômodo tira a marca
 * sozinha. O motivo (1–280) passa pelos filtros das mensagens, porque a outra parte o lê: contato mascarado, CPF e RG
 * recusados. O envio da captura aceita um cômodo com todas as vagas com foto confirmada, ou marcado (§56).
 */
export const REGRA_DO_NAO_VISTORIADO = {
  campo: "naoVistoriado",
  opcional: true,
  marcaNoComodo: true,
  itensNoRegistro: "Não verificado",
  so: { papel: "captura", fase: "captura" },
  soSemFotoDaCapturaConfirmada: true,
  fotoConfirmadaTiraAMarca: true,
  motivo: { min: 1, max: 280, filtros: "mensagens", contatoMascarado: true, cpfERgRecusados: true },
  enviarCapturaAceitaComodo: "todas as vagas com foto confirmada, ou marcado",
} as const;

/** f2-servidor.6 (§63): o corpo da resposta da conferência a um cômodo marcado. O motivo só em contestado. */
export interface PedidoDeRespostaDoComodo {
  resposta: "aceito" | "contestado";
  /** Obrigatório em contestado (1–280, pelos filtros das mensagens); ignorado em aceito. */
  motivo: string | null;
  tocadoEm: string;
}

/**
 * f2-servidor.6 (§63 do coordenador): os itens de um cômodo marcado não vistoriado ficam FORA da conferência item a
 * item. A conferência responde uma vez ao cômodo: aceita (os itens ficam «Não verificado» no registro) ou contesta, com
 * motivo obrigatório, pelos filtros das mensagens. A contestação abre uma divergência DO CÔMODO, do tipo pendente; a
 * equipe pode pedir fotos à captura pelo pedido da equipe, como já existe. Os itens só saem de «Não verificado» pela
 * decisão da divergência. O envio da conferência exige a resposta de cada cômodo marcado; os itens desses cômodos não
 * contam nos itens por conferir. A resposta guarda-se ligada ao cômodo, nunca disfarçada de item.
 */
export const REGRA_DA_RESPOSTA_DO_COMODO = {
  campo: "conferenciaDosComodos",
  opcional: true,
  umaPorComodoMarcado: true,
  so: { papel: "conferencia", fase: "conferencia" },
  respostas: ["aceito", "contestado"],
  aceitoDeixaItens: "Não verificado",
  motivo: { soEmContestado: true, min: 1, max: 280, filtros: "mensagens", contatoMascarado: true, cpfERgRecusados: true },
  contestadoAbre: { divergencia: "do cômodo", tipo: "pendente", fotosPeloPedidoDaEquipe: true },
  itensSoSaemPelaDecisaoDaDivergencia: true,
  itensDoComodoMarcadoNaConferenciaItemAItem: false,
  enviarConferenciaExigeRespostaDeCadaComodoMarcado: true,
  guardadaNoComodo: true,
} as const;

/** f2-servidor.6: a resposta da conferência a um cômodo marcado, como o servidor a devolve. */
export interface ConferenciaDoComodoNaResposta {
  estado: "aceito" | "contestado";
  motivo: string | null;
  /** A hora da contestação (ISO), só em contestado. */
  contestadoEm: string | null;
}

export interface PedidoDeConferenciaDoItem {
  estado: "aceito" | "contestado" | "aberto";
  /** Obrigatória em contestado. */
  nota: string | null;
  /** Foto da contestação (finalidade contestacao, já confirmada), opcional. */
  fotoMidiaId: string | null;
  tocadoEm: string;
}

// ── Respostas ──

export interface RespostaDoAcesso {
  ligada: boolean;
  /** Só a conta da própria sessão, quando está no piloto; a lista inteira nunca sai do servidor. */
  contas: string[];
}

export interface VistoriaNaLista {
  id: string;
  momento: "entrada" | "saida";
  fase: Fase;
  papel: Papel;
  /** A conta da sessão tem ação nesta fase. */
  aAgir: boolean;
  contrato: { codigo: string };
  imovel: { curto: string };
  atualizadaEm: string;
}

export interface ItemNaResposta {
  id: string;
  nome: string;
  modo?: Modo;
  como?: string;
  /** true: entrou pela resposta "Incluir" da leitura automática. (Não se chama "origem": essa palavra é só da mídia.) */
  incluidoNaLeitura: boolean;
}

export interface ComodoNaResposta {
  id: string;
  nome: string;
  minutos: number;
  em: string;
  foto: { ref: string };
  itens: ItemNaResposta[];
  capturado: boolean;
  marcas: Record<string, { modo: Modo; estado?: Achado; nota?: string }>;
  vagas: { nome: string; midiaId: string | null }[];
  midias: MidiaNaResposta[];
  /** f2-servidor.5: a marca de não vistoriado, com o motivo; null sem marca. Opcional: as respostas sem o campo valem. */
  naoVistoriado?: { motivo: string } | null;
}

export interface SugestaoNaResposta {
  id: string;
  comodoId: string;
  itemId: string | null;
  item: string;
  leitura: string;
  status: "aberto" | "novo" | "confirmado" | "corrigido";
  correcao: string | null;
  /**
   * f2-servidor.3 (decisão do coordenador, 18/12): a foto que a leitura automática leu, uma mídia desta vistoria.
   * Opcional: as respostas sem o campo continuam válidas. Sem o campo, ou null, a sugestão aparece sem foto; nunca a
   * primeira foto do cômodo no lugar dela (REGRA_DA_FOTO_DA_SUGESTAO).
   */
  midiaId?: string | null;
}

/** f2-servidor.3: a foto de cada sugestão é a que foi lida, ou nenhuma. */
export const REGRA_DA_FOTO_DA_SUGESTAO = {
  campo: "midiaId",
  opcional: true,
  semFotoSemCampo: true,
  primeiraFotoDoComodoNoLugar: false,
} as const;

/** A foto a mostrar ao lado de uma sugestão: a mídia lida, se existir entre as mídias dadas; senão nenhuma. Nunca outra. */
export function fotoDaSugestao(s: Pick<SugestaoNaResposta, "midiaId">, midias: readonly Pick<MidiaNaResposta, "id">[]): string | null {
  return s.midiaId && midias.some((m) => m.id === s.midiaId) ? s.midiaId : null;
}

export interface DivergenciaNaResposta {
  id: string;
  /** f2-servidor.6: null numa divergência de cômodo (aí vem comodoId); nunca os dois. */
  itemId: string | null;
  /** f2-servidor.6: o cômodo marcado cuja resposta foi contestada; null ou ausente numa divergência de item. */
  comodoId?: string | null;
  etapa: "contestacao" | "analise" | "avaliador" | "resolvida";
  tipo: "comparacao" | "pendente";
  pedido: string | null;
  /** O pedido de foto é para a conta da sessão. */
  paraMim: boolean;
  estadoFinal: Achado | null;
}

export interface RegistroNaResposta {
  /** "Registro de estado do imóvel": código e versão. */
  codigo: string;
  versao: number;
  motivoDaVersao: string | null;
  criadoEm: string;
  aceites: { papel: Papel; em: string }[];
  aceitoPelosDois: boolean;
}

/** f2-servidor.4 (K): a conferência de um item. contestadoEm é opcional; as respostas sem ele continuam válidas. */
export interface ConferenciaNaResposta {
  estado: "aceito" | "contestado" | "aberto";
  nota: string | null;
  fotoMidiaId: string | null;
  /** A hora da contestação (ISO). Só em contestado; null ou ausente nos outros estados. */
  contestadoEm?: string | null;
}

/** f2-servidor.4 (K): a hora da contestação só existe num item contestado. */
export const REGRA_DO_CONTESTADO_EM = { campo: "contestadoEm", opcional: true, soEmContestado: true } as const;

/** A hora da contestação a mostrar: só num item contestado e só se for uma data ISO válida; senão nenhuma. */
export function contestadoEmDoItem(c: ConferenciaNaResposta): string | null {
  return c.estado === "contestado" && c.contestadoEm && Number.isFinite(Date.parse(c.contestadoEm)) ? c.contestadoEm : null;
}

/**
 * f2-servidor.4 (F): o nome de cada parte da vistoria. Vem da fonte única do nome mostrado à outra parte depois do
 * aceite (nomeCompleto, src/lib/perfil/perfil-publico.ts), o mesmo do resto do site. A vistoria só existe com o
 * contrato assinado pelas duas partes (o aceite), por isso o nome completo é o permitido aqui. O app tira o primeiro
 * nome para a forma curta. Sem nome (ou um e-mail no lugar dele): null.
 */
export interface PessoaNaResposta {
  nome: string | null;
  /** f2-servidor.7 (§70): o papel desta parte no contrato, lido das contas. Opcional: a .6 não o tem. */
  papel?: PapelDaParte;
}

/** f2-servidor.7 (§70): o papel de uma parte no contrato. */
export type PapelDaParte = "morador" | "proprietario";

/**
 * f2-servidor.7 (§70): o papel de cada parte. O servidor lê-o das contas desta vistoria, comparadas com o contrato
 * (a conta do morador é "morador"; a do dono do imóvel, "proprietario"); não o deduz pelo momento. Só quando a resposta
 * não traz o campo (a .6) é que o app deduz pelo momento, pelo modelo A. Com o nome nulo, a tela mostra «o morador» ou
 * «o proprietário» a partir deste campo (§69), nunca um texto vazio.
 */
export const REGRA_DO_PAPEL_DAS_PESSOAS = {
  campos: ["pessoas.captura.papel", "pessoas.conferencia.papel"],
  opcional: true,
  opcoes: ["morador", "proprietario"],
  fonte: "as contas desta vistoria comparadas com o contrato (morador = conta do morador; proprietario = conta do dono)",
  oServidorNaoDeduzPeloMomento: true,
  semOCampo: "o app deduz pelo momento, pelo modelo A, e só nesse caso",
  modeloA: { entrada: { captura: "morador", conferencia: "proprietario" }, saida: { captura: "proprietario", conferencia: "morador" } },
  textoQuandoONomeENulo: { morador: "o morador", proprietario: "o proprietário" },
} as const;

/** O papel de uma parte: o campo, quando vem; sem ele (a .6), o modelo A pelo momento. Uma só regra para o app. */
export function papelDaParte(momento: "entrada" | "saida", lado: "captura" | "conferencia", papel: PapelDaParte | undefined): PapelDaParte {
  return papel ?? REGRA_DO_PAPEL_DAS_PESSOAS.modeloA[momento][lado];
}

export const REGRA_DAS_PESSOAS = {
  campo: "pessoas",
  opcional: true,
  fonte: "nomeCompleto",
  soDepoisDoAceite: true,
  formaCurtaNoApp: "primeiro nome",
} as const;

/** A pessoa na resposta, a partir do nome da conta (profiles.full_name), pela fonte única. */
export function pessoaNaResposta(nomeDaConta: string | null | undefined, papel?: PapelDaParte | null): PessoaNaResposta {
  const nome = nomeCompleto(nomeDaConta);
  return papel === "morador" || papel === "proprietario" ? { nome, papel } : { nome };
}

export interface RespostaDaVistoria {
  id: string;
  versaoDoEstado: number;
  papel: Papel;
  aAgir: boolean;
  fase: Fase;
  momento: "entrada" | "saida";
  imovel: { titulo: string; local: string; curto: string };
  capa: { ref: string };
  contrato: { codigo: string; entrada: string; estadia: string };
  moradora: { nome: string; papel: string };
  proprietario: { nome: string; papel: string };
  /** f2-servidor.4 (F): quem faz a captura e quem confere. Opcional: as respostas sem o campo continuam válidas. */
  pessoas?: { captura: PessoaNaResposta; conferencia: PessoaNaResposta };
  minutosPrevistos: number;
  /** O último registo de localização da conta da sessão nesta vistoria; false sem registo. */
  dentroDoRaio: boolean;
  primeiroComodo: string;
  comodos: ComodoNaResposta[];
  resumo: { fotos: { feitas: number; total: number }; minutosQueFaltam: number; videoSegundos: number };
  enviadaEm: string | null;
  /** P2 (Dra. Beatriz): null até haver resposta. */
  prazoConferencia: null;
  sugestoes: SugestaoNaResposta[];
  /** Desde a fase conferencia; vazio antes. */
  conferencia: Record<string, ConferenciaNaResposta>;
  /** f2-servidor.6: a resposta da conferência a cada cômodo marcado, por id do cômodo. Opcional: as respostas sem o campo valem. */
  conferenciaDosComodos?: Record<string, ConferenciaDoComodoNaResposta>;
  divergencias: DivergenciaNaResposta[];
  registro: RegistroNaResposta | null;
}

// ── Exemplo (para o servidor falso da Code 5): a vistoria de ensaio da F1, reduzida a dois cômodos ──

const EM = "2026-12-10T11:12:00.000Z";
export const EXEMPLO_DA_VISTORIA: RespostaDaVistoria = {
  id: "5d0c4c1e-6a43-4c2b-9f0e-2b7d1f0a9e11",
  versaoDoEstado: 7,
  papel: "captura",
  aAgir: true,
  fase: "captura",
  momento: "entrada",
  imovel: { titulo: "Casa 3 quartos para famílias em transição", local: "Tibery, Uberlândia", curto: "Casa 3 quartos · Tibery" },
  capa: { ref: "https://exemplo.invalid/imoveis/ube/ube-003-fachada.webp" },
  contrato: { codigo: "VN-CT-5D0C4C1E", entrada: "10/12", estadia: "4 meses" },
  moradora: { nome: "Marina Costa", papel: "Morador · faz a captura, cômodo por cômodo" },
  proprietario: { nome: "Paulo Mendes", papel: "Proprietário · confere e aceita ou contesta cada item" },
  pessoas: { captura: { nome: "Marina Costa", papel: "morador" }, conferencia: { nome: "Paulo Mendes", papel: "proprietario" } },
  minutosPrevistos: 10,
  dentroDoRaio: true,
  primeiroComodo: "fachada",
  comodos: [
    {
      id: "fachada",
      nome: "Fachada e entrada",
      minutos: 3,
      em: "na fachada",
      foto: { ref: "https://exemplo.invalid/imoveis/ube/ube-003-fachada.webp" },
      itens: [
        { id: "portao", nome: "Portão", modo: "testado", como: "Abrir e fechar com a chave", incluidoNaLeitura: false },
        { id: "campainha", nome: "Campainha", modo: "testado", como: "Tocar uma vez", incluidoNaLeitura: false },
      ],
      capturado: true,
      marcas: { portao: { modo: "testado", estado: "OK" }, campainha: { modo: "testado", estado: "OK" } },
      vagas: [{ nome: "Fachada inteira", midiaId: "8a1f0b52-1c1e-4f43-a7a4-6b0f1f3c2d10" }],
      midias: [
        {
          id: "8a1f0b52-1c1e-4f43-a7a4-6b0f1f3c2d10",
          tipo: "foto",
          origem: "camera-do-app",
          finalidade: "captura",
          comodoId: "fachada",
          itemId: null,
          vaga: "Fachada inteira",
          autor: "captura",
          tiradaEm: EM,
          recebidaEm: EM,
          dentroDoRaio: true,
          precisaoM: 18,
          duracaoS: null,
          url: "https://exemplo.invalid/assinada/foto",
          urlExpiraEm: "2026-12-10T11:17:00.000Z",
        },
      ],
      naoVistoriado: null,
    },
    {
      id: "cozinha",
      nome: "Cozinha",
      minutos: 7,
      em: "na cozinha",
      foto: { ref: "https://exemplo.invalid/imoveis/ube/ube-003-cozinha.webp" },
      itens: [
        { id: "torneira", nome: "Torneira e pia", modo: "testado", como: "Abrir a água por 10 s e olhar o sifão", incluidoNaLeitura: false },
        { id: "armario-pia", nome: "Armário sob a pia", modo: "observado", como: "Abrir as portas e fotografar o fundo", incluidoNaLeitura: false },
      ],
      capturado: false,
      marcas: { torneira: { modo: "testado", estado: "OK" } },
      vagas: [
        { nome: "Bancada e pia", midiaId: null },
        { nome: "Fogão e forno", midiaId: null },
      ],
      midias: [
        {
          id: "c3e2a9d4-5b7f-4e1a-8c6d-0f9e8d7c6b5a",
          tipo: "video",
          origem: "camera-do-app",
          som: false,
          finalidade: "captura",
          comodoId: "cozinha",
          itemId: "torneira",
          vaga: null,
          autor: "captura",
          tiradaEm: EM,
          recebidaEm: EM,
          dentroDoRaio: true,
          precisaoM: 22,
          duracaoS: 12,
          url: "https://exemplo.invalid/assinada/video",
          urlExpiraEm: "2026-12-10T11:17:00.000Z",
        },
      ],
      naoVistoriado: null,
    },
  ],
  resumo: { fotos: { feitas: 1, total: 3 }, minutosQueFaltam: 7, videoSegundos: 12 },
  enviadaEm: null,
  prazoConferencia: null,
  sugestoes: [],
  conferencia: {},
  conferenciaDosComodos: {},
  divergencias: [],
  registro: null,
};
