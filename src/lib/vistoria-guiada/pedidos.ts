/**
 * E1387 F2 — os corpos das gravações da vistoria guiada (contrato f2-servidor.2, §1 passo 5, §4 e §5). Puro: recebe o
 * JSON já lido e devolve o valor limpo ou o código do contrato. As cercas (`cerca`, 422) vêm antes da forma:
 * coordenada em qualquer chave, origem que não é da câmera do app, vídeo sem `som: false`.
 */
import {
  ACHADOS,
  FINALIDADES,
  LIMITES,
  ORIGEM_DA_MIDIA,
  type Achado,
  type CodigoDeErro,
  type Modo,
  type PedidoDeConferenciaDoItem,
  type PedidoDeEnvioDeMidia,
  type PedidoDeLocalizacao,
  type PedidoDeMarca,
  type PedidoDeNaoVistoriado,
  type PedidoDeRespostaDoComodo,
  type PedidoDeRespostaDaSugestao,
} from "./contrato-f2.ts";
import { guardContactInfo } from "../messages/contact-guard.ts";

export type Lido<T> = { ok: true; valor: T; codigo?: undefined } | { ok: false; codigo: CodigoDeErro };

const falha = (codigo: CodigoDeErro): { ok: false; codigo: CodigoDeErro } => ({ ok: false, codigo });
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,6})?)?(Z|[+-]\d{2}:\d{2})$/;
const SHA256 = /^[0-9a-f]{64}$/;
const COORDENADA = /^(lat|lng|lon|long|latitude|longitude|coords?|coordenadas?|coordinates?|posicao|position|geo|geolocalizacao)$/i;

/** O cabeçalho Idempotency-Key: um UUID v4 (minúsculo na volta), senão null. */
export function chaveDeIdempotencia(v: string | null | undefined): string | null {
  const t = (v ?? "").trim();
  return UUID_V4.test(t) ? t.toLowerCase() : null;
}

/** Há alguma chave de coordenada no corpo, a qualquer profundidade. */
export function temCoordenada(v: unknown, fundo = 0): boolean {
  if (fundo > 8 || v === null || typeof v !== "object") return false;
  if (Array.isArray(v)) return v.some((x) => temCoordenada(x, fundo + 1));
  return Object.entries(v as Record<string, unknown>).some(([k, x]) => COORDENADA.test(k) || temCoordenada(x, fundo + 1));
}

const objeto = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === "object" && !Array.isArray(v);
const hora = (v: unknown): v is string => typeof v === "string" && ISO.test(v) && Number.isFinite(Date.parse(v));
const inteiroNaoNegativo = (v: unknown): v is number => typeof v === "number" && Number.isInteger(v) && v >= 0;
const precisao = (v: unknown): v is number | null => v === null || inteiroNaoNegativo(v);
const idOuNull = (v: unknown): v is string | null => v === null || (typeof v === "string" && ID.test(v));
const uuidOuNull = (v: unknown): v is string | null => v === null || (typeof v === "string" && UUID.test(v));

/** Texto livre opcional (nota, correção): até 280 caracteres; só espaços conta como ausente. undefined: inválido. */
/**
 * A nota da marca, a nota da conferência e a correção da sugestão: a outra parte lê-as, por isso passam pelos filtros das
 * mensagens (§68, cura B): contato mascarado; CPF ou RG, undefined de recusa; 1–280 contados depois do filtro. Vazio,
 * só espaços ou sem o campo: null. A base volta a recusar um contato (vistoria_guiada_texto_ok) na chamada direta.
 */
function textoCurto(v: unknown): string | null | undefined {
  if (v === null || v === undefined) return null;
  if (typeof v !== "string") return undefined;
  if (!v.trim()) return null;
  const g = guardContactInfo(v.trim());
  if (g.documento) return undefined;
  const t = g.text.trim();
  return t.length <= LIMITES.notaMaximaCaracteres ? t : undefined;
}

function cercado<T>(corpo: unknown, ler: (c: Record<string, unknown>) => Lido<T>): Lido<T> {
  if (temCoordenada(corpo)) return falha("cerca");
  if (!objeto(corpo)) return falha("pedido_invalido");
  return ler(corpo);
}

export function lerLocalizacao(corpo: unknown): Lido<PedidoDeLocalizacao> {
  return cercado(corpo, (c) => {
    if (typeof c.dentroDoRaio !== "boolean" || !precisao(c.precisaoM) || !hora(c.medidaEm)) return falha("pedido_invalido");
    return { ok: true, valor: { dentroDoRaio: c.dentroDoRaio, precisaoM: c.precisaoM, medidaEm: c.medidaEm } };
  });
}

export function lerEnvioDeMidia(corpo: unknown): Lido<PedidoDeEnvioDeMidia> {
  return cercado(corpo, (c) => {
    // Regra 5: a grafia antiga só se normaliza na leitura; uma gravação nova exige camera-do-app.
    if (c.origem !== ORIGEM_DA_MIDIA) return falha("cerca");
    const origem = ORIGEM_DA_MIDIA;
    if (c.tipo !== "foto" && c.tipo !== "video") return falha("pedido_invalido");
    const video = c.tipo === "video";
    if (video && c.som !== false) return falha("cerca");
    if (!video && c.som !== undefined) return falha("pedido_invalido");
    if (!FINALIDADES.includes(c.finalidade as never)) return falha("pedido_invalido");
    const regra = video ? LIMITES.video : LIMITES.foto;
    if (typeof c.mime !== "string" || !(regra.tipos as readonly string[]).includes(c.mime)) return falha("arquivo_invalido");
    if (typeof c.bytes !== "number" || !Number.isInteger(c.bytes) || c.bytes < 1) return falha("pedido_invalido");
    if (c.bytes > regra.bytesMaximo) return falha("arquivo_grande");
    if (video) {
      if (typeof c.duracaoS !== "number" || !Number.isFinite(c.duracaoS) || c.duracaoS <= 0) return falha("pedido_invalido");
      if (c.duracaoS > LIMITES.video.duracaoMaximaS) return falha("arquivo_invalido");
    } else if (c.duracaoS !== null && c.duracaoS !== undefined) return falha("pedido_invalido");
    if (typeof c.sha256 !== "string" || !SHA256.test(c.sha256)) return falha("pedido_invalido");
    if (typeof c.comodoId !== "string" || !ID.test(c.comodoId)) return falha("pedido_invalido");
    const itemId = c.itemId ?? null;
    const divergenciaId = c.divergenciaId ?? null;
    const substitui = c.substitui ?? null;
    const vaga = c.vaga ?? null;
    if (!idOuNull(itemId) || !uuidOuNull(divergenciaId) || !uuidOuNull(substitui)) return falha("pedido_invalido");
    if (vaga !== null && (typeof vaga !== "string" || !vaga.trim() || vaga.length > 120)) return falha("pedido_invalido");
    if (!hora(c.tiradaEm) || typeof c.dentroDoRaio !== "boolean" || !precisao(c.precisaoM ?? null)) return falha("pedido_invalido");
    return {
      ok: true,
      valor: {
        finalidade: c.finalidade as PedidoDeEnvioDeMidia["finalidade"],
        tipo: c.tipo,
        origem,
        ...(video ? { som: false as const } : {}),
        mime: c.mime,
        bytes: c.bytes,
        sha256: c.sha256,
        comodoId: c.comodoId,
        itemId,
        vaga: vaga === null ? null : (vaga as string).trim(),
        divergenciaId: divergenciaId === null ? null : divergenciaId.toLowerCase(),
        tiradaEm: c.tiradaEm,
        dentroDoRaio: c.dentroDoRaio,
        precisaoM: (c.precisaoM ?? null) as number | null,
        duracaoS: video ? (c.duracaoS as number) : null,
        substitui: substitui === null ? null : substitui.toLowerCase(),
      },
    };
  });
}

export function lerMarca(corpo: unknown): Lido<PedidoDeMarca> {
  return cercado(corpo, (c) => {
    if (c.modo !== "testado" && c.modo !== "observado") return falha("pedido_invalido");
    if (c.estado !== null && !ACHADOS.includes(c.estado as Achado)) return falha("pedido_invalido");
    const nota = textoCurto(c.nota);
    if (nota === undefined || !hora(c.tocadoEm)) return falha("pedido_invalido");
    return { ok: true, valor: { modo: c.modo as Modo, estado: c.estado as Achado | null, nota, tocadoEm: c.tocadoEm } };
  });
}

export function lerRespostaDaSugestao(corpo: unknown): Lido<PedidoDeRespostaDaSugestao> {
  return cercado(corpo, (c) => {
    const resposta = c.resposta;
    if (resposta !== "confirmar" && resposta !== "corrigir" && resposta !== "descartar" && resposta !== "incluir") {
      return falha("pedido_invalido");
    }
    const correcao = textoCurto(c.correcao);
    if (correcao === undefined || (resposta === "corrigir" && !correcao) || !hora(c.tocadoEm)) return falha("pedido_invalido");
    return { ok: true, valor: { resposta, correcao: resposta === "corrigir" ? correcao : null, tocadoEm: c.tocadoEm } };
  });
}

export function lerConferenciaDoItem(corpo: unknown): Lido<PedidoDeConferenciaDoItem> {
  return cercado(corpo, (c) => {
    const estado = c.estado;
    if (estado !== "aceito" && estado !== "contestado" && estado !== "aberto") return falha("pedido_invalido");
    const nota = textoCurto(c.nota);
    const foto = c.fotoMidiaId ?? null;
    if (nota === undefined || (estado === "contestado" && !nota) || !uuidOuNull(foto) || !hora(c.tocadoEm)) {
      return falha("pedido_invalido");
    }
    return { ok: true, valor: { estado, nota, fotoMidiaId: foto === null ? null : foto.toLowerCase(), tocadoEm: c.tocadoEm } };
  });
}

/**
 * f2-servidor.5 (§61): o corpo da marca do cômodo não vistoriado. motivo null desfaz; uma string é o motivo, de 1 a 280
 * caracteres DEPOIS dos filtros das mensagens (a outra parte lê-o): o contato sai mascarado, CPF e RG são recusados.
 * Vazio, só espaços ou sem o campo: pedido_invalido (só null desfaz).
 */
export function lerNaoVistoriado(corpo: unknown): Lido<PedidoDeNaoVistoriado> {
  return cercado<PedidoDeNaoVistoriado>(corpo, (c) => {
    if (c.motivo === null) return { ok: true, valor: { motivo: null } };
    if (typeof c.motivo !== "string") return falha("pedido_invalido");
    const filtrado = guardContactInfo(c.motivo.trim());
    if (filtrado.documento) return falha("pedido_invalido");
    const motivo = filtrado.text.trim();
    if (!motivo || motivo.length > LIMITES.notaMaximaCaracteres) return falha("pedido_invalido");
    return { ok: true, valor: { motivo } };
  });
}

/** O texto da outra parte pelos filtros das mensagens: contato mascarado; CPF ou RG, null de recusa; 1–280 depois. */
function filtrado(v: unknown): string | null {
  if (typeof v !== "string") return null;
  const g = guardContactInfo(v.trim());
  if (g.documento) return null;
  const t = g.text.trim();
  return t && t.length <= LIMITES.notaMaximaCaracteres ? t : null;
}

/**
 * f2-servidor.6 (§63): a resposta da conferência a um cômodo marcado. aceito: sem motivo (o que vier é ignorado).
 * contestado: motivo obrigatório, de 1 a 280 DEPOIS dos filtros das mensagens; CPF e RG recusados.
 */
export function lerRespostaDoComodo(corpo: unknown): Lido<PedidoDeRespostaDoComodo> {
  return cercado<PedidoDeRespostaDoComodo>(corpo, (c) => {
    if ((c.resposta !== "aceito" && c.resposta !== "contestado") || !hora(c.tocadoEm)) return falha("pedido_invalido");
    if (c.resposta === "aceito") return { ok: true, valor: { resposta: "aceito", motivo: null, tocadoEm: c.tocadoEm } };
    const motivo = filtrado(c.motivo);
    if (!motivo) return falha("pedido_invalido");
    return { ok: true, valor: { resposta: "contestado", motivo, tocadoEm: c.tocadoEm } };
  });
}

/** As rotas sem corpo (enviar, confirmar, aceite): vazio ou `{}`. */
export function lerCorpoVazio(texto: string): Lido<null> {
  if (!texto.trim()) return { ok: true, valor: null };
  let v: unknown;
  try {
    v = JSON.parse(texto);
  } catch {
    return falha("pedido_invalido");
  }
  if (temCoordenada(v)) return falha("cerca");
  return objeto(v) && Object.keys(v).length === 0 ? { ok: true, valor: null } : falha("pedido_invalido");
}
