/*
  Alerta de busca salva (ordem cb9a09e9) — PURO. Responde "este imóvel recém-
  publicado combina com esta busca salva?" com a MESMA regra da /buscar (os
  mesmos campos da URL). Sem banco, sem envio. O e-mail (cartão do imóvel, agrupado, com teto por pessoa) é o dos
  proativos (E264-B: src/lib/notifications/email-proativo.ts).

  Regra de ouro: sem a informação no imóvel, o filtro NÃO bate (não alertamos
  por palpite). Endereço/coordenada nunca entram no e-mail: só cidade e bairro
  (região aproximada), como na página pública.
*/
import { normalizarBusca } from "./buscas-salvas.ts";
import { FILTROS_PAINEL_VAZIOS, aceitaGarantia, passaNoPainel, quartosBanheirosDaUrl } from "./painel-filtros.ts";
import { acessibilidadeDaUrl } from "./filtro-acessibilidade.ts";
import { comodidadesDaUrl } from "./filtro-comodidades.ts";
import { filtroInternetDaUrl } from "./filtro-internet.ts";
import { datasFlexiveisDaUrl } from "./datas-flexiveis.ts";
import type { PortePet, RegrasPets } from "../anuncio/pets-regras.ts";
import { destinoDaUrl, type DestinoBusca } from "./destino-busca.ts";
import { dentroDoTempo, type ModoRota } from "../rotas/tempo.ts";

export interface ImovelParaAlerta {
  id: string;
  title: string;
  city: string;
  neighborhood: string;
  propertyType: string;
  monthlyPrice: number;
  bedrooms: number;
  /** E1390: banheiros e acessibilidade informada (os filtros novos da folha). */
  bathrooms?: number;
  acessibilidade?: string[];
  minPeriodDays: number;
  /** Duração máxima (max_period_days); sem ela, não há teto. */
  maxPeriodDays?: number | null;
  maxGuests?: number | null;
  availableFrom?: string | null;
  furnished?: boolean | null;
  petsAllowed?: boolean;
  petsRegras?: RegrasPets | null;
  tagHomeOffice: boolean;
  tagWorkLocated?: boolean;
  readyToLiveBadge?: boolean;
  issuesInvoice?: boolean;
  /** E574: dono PJ/MEI que declarou emitir nota fiscal da locação (o mesmo critério do filtro da busca). */
  emiteNotaDono?: boolean;
  acceptsInsurance?: boolean;
  ownershipType?: "own" | "subleased" | "managed";
  subleaseAuthorized?: boolean;
  faixasAceitas?: string[];
  garantiasAceitas?: string[];
  amenities?: string[];
  comodidadesFiltro?: string[];
  parkingSpots?: number;
  /** Prompt 57 fase 2: internet informada pelo dono e a medição válida (o filtro "internet medida" usa só a medição). */
  internetMbps?: number;
  internetMedida?: { downloadMbps: number; validoAte: string };
  /** E1298: false quando a leitura da ocupação falhou. */
  ocupacaoConferida?: boolean;
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

/** Minutos (do cache do servidor) do imóvel até o destino da busca, no meio pedido; null/undefined = sem tempo. */
export type MinutosAte = (destino: DestinoBusca, modo: ModoRota) => number | null | undefined;

/** O imóvel combina com a busca salva (query string normalizada)? */
export function imovelBateComBusca(parametros: string, p: ImovelParaAlerta, minutosAte?: MinutosAte, agora: Date = new Date()): boolean {
  const sp = new URLSearchParams(normalizarBusca(parametros));
  // Prompt 37: "até N min" de um DESTINO CADASTRADO — só com tempo de rota conferido (sem tempo, não alertamos por
  // palpite). Endereço digitado fica como hoje: sem alerta por tempo (decisão do Muse, 21/10).
  const d = destinoDaUrl(sp);
  if (d.destino && "slug" in d.destino && d.ate) {
    const m = minutosAte?.(d.destino, d.modo);
    if (m == null || !dentroDoTempo(m, d.ate)) return false;
  }
  const on = (k: string) => sp.get(k) === "1";
  const num = (k: string) => Number(sp.get(k)) || 0;

  // Local: texto digitado (cidade/bairro). Busca por raio (lat/lng) sem texto não é avaliada aqui.
  const local = sp.get("local");
  if (local) {
    const alvo = semAcento(local);
    const cidade = semAcento(p.city);
    const regiao = semAcento(`${p.neighborhood} ${p.city}`);
    // "Uberlândia, MG" / "Uberlândia - MG": compara pelo primeiro trecho, como o usuário digita.
    const primeiro = alvo.split(/[,\-–]/)[0].trim();
    if (!(regiao.includes(alvo) || cidade === primeiro || regiao.includes(primeiro))) return false;
  } else if (sp.get("lat") && sp.get("lng")) {
    return false; // só por raio: sem como conferir sem coordenada exata → não alerta.
  }

  const orc = num("orcamento") || num("preco");
  const porte = sp.get("porte");
  const perMap: Record<number, number> = { 30: 60, 60: 60, 90: 120, 120: 120, 180: 180 };
  const painel = {
    ...FILTROS_PAINEL_VAZIOS,
    maxPrice: orc >= 300 && orc <= 50000 ? orc : 0,
    // E1395: o "5.000+" da /buscar (`?precomin=`) — a MESMA leitura; com teto, o teto vence.
    minPrice: !(orc >= 300 && orc <= 50000) && num("precomin") >= 300 && num("precomin") <= 50000 ? num("precomin") : 0,
    // E1390: quartos (1+ a 5+ ou Studio), banheiros, "Número exato" e acessibilidade — a MESMA leitura da /buscar.
    ...quartosBanheirosDaUrl(sp),
    acessibilidade: acessibilidadeDaUrl(sp.get("acess")),
    petsOnly: on("pet"),
    petPorte: (on("pet") && (porte === "P" || porte === "M" || porte === "G") ? porte : "") as PortePet | "",
    homeOfficeOnly: on("homeoffice"),
    readyToLiveOnly: on("pronto"),
    comodidades: comodidadesDaUrl(sp.get("comod")),
    // Estadia e tipo pela MESMA regra da folha de filtros da /buscar (Prompt 40).
    periodo: perMap[num("periodo")] ?? 0,
    tipo: sp.get("tipo") ?? "",
    // Prompt 57 fase 2: "internet medida a partir de" / "só com internet medida" — sem medição válida, não alerta.
    ...filtroInternetDaUrl(sp),
    // Prompt 55 B2: data de entrada com ou sem flexibilidade, pela mesma regra da lista.
    entrada: /^\d{4}-\d{2}-\d{2}$/.test(sp.get("entrada") ?? "") ? sp.get("entrada")! : "",
    datasFlexiveis: datasFlexiveisDaUrl(sp),
  };
  // E1298: com data de entrada, o imóvel cuja ocupação não foi conferida não vai por e-mail (não alertamos por palpite).
  if (painel.entrada && p.ocupacaoConferida === false) return false;
  if (!passaNoPainel(p, painel, agora)) return false;

  const hospedes = (num("adultos") || 1) + num("criancas");
  if (p.maxGuests != null && p.maxGuests < hospedes) return false;
  const faixa = sp.get("faixa");
  if (faixa && !(p.faixasAceitas ?? []).includes(faixa)) return false;
  const garantia = sp.get("garantia");
  if (garantia && !aceitaGarantia(p, garantia)) return false;

  if (on("mobiliado") && !p.furnished) return false;
  if (on("localizado") && !p.tagWorkLocated) return false;
  // E574: o mesmo critério do filtro da busca (dono PJ/MEI que declarou emitir nota fiscal da locação).
  if (on("nota") && p.emiteNotaDono !== true) return false;
  if (on("gestor") && !(p.ownershipType && p.ownershipType !== "own" && p.subleaseAuthorized)) return false;
  return true;
}

// ── Link de desligar (sem login), assinado por HMAC — só no servidor ──────────

import crypto from "node:crypto";

/** Assinatura do link "Desligar este alerta" (um por busca; não expira, só desliga). */
export function assinarDesligarAlerta(buscaId: string, segredo: string): string {
  return crypto.createHmac("sha256", segredo).update(`alerta-busca:${buscaId}`).digest("base64url");
}

export function conferirDesligarAlerta(buscaId: string, assinatura: string, segredo: string): boolean {
  if (!/^[0-9a-f-]{36}$/i.test(buscaId) || !assinatura || !segredo) return false;
  const esperado = Buffer.from(assinarDesligarAlerta(buscaId, segredo));
  const recebido = Buffer.from(assinatura);
  return esperado.length === recebido.length && crypto.timingSafeEqual(esperado, recebido);
}
