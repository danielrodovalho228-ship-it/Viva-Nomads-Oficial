/**
 * Buscas salvas (ordem d15ef6bf): regras puras — qual parte da URL vira a busca
 * salva e o resumo legível que aparece em "Buscas salvas".
 */

import { seguroDaUrlLegada } from "./painel-filtros.ts";
import { comodidadesDaUrl } from "./filtro-comodidades.ts";

/** Parâmetros da /buscar que definem a busca (o resto da URL é ignorado). */
const CHAVES = [
  "local", "lat", "lng", "r", "preco", "precomin", "orcamento", "quartos", "adultos", "criancas", "periodo",
  "tipo", "faixa", "entrada", "garantia", "pet", "mobiliado", "pronto", "homeoffice", "localizado",
  "nota", "gestor", "ordem",
  // Comodidades que ainda filtram (garagem, máquina de lavar); "wifi" e "cozinha" antigas saem (Adendo 3, E39).
  "comod",
  // Prompt 37: destino (cadastrado ou endereço com 3 casas e rótulo sem número), meio e "até N min".
  "destino", "dlat", "dlng", "drot", "modo", "ate",
  // Prompt 57 fase 2: internet medida (download mínimo) e "só com internet medida".
  "internet", "medida",
  // Prompt 55 B2: datas flexíveis.
  "flex",
  // E1390: banheiros, Studio, "Número exato" e acessibilidade.
  "banheiros", "studio", "exato", "acess",
  // Pista 3 (ORDEM-DUET-2302): o "Número exato" dos Banheiros, à parte do dos Quartos (mockup aprovado).
  "exatob",
] as const;

export const LIMITE_BUSCAS_SALVAS = 20;

/**
 * Normaliza a query string: só as chaves conhecidas, sem vazios, em ordem fixa (mesma busca = mesmo texto).
 * Adendo 3 (E43): buscas salvas antes com `seguro=1` passam a valer como `garantia=seguro_fianca` (migração aqui, no
 * parser: a busca salva continua alertando, com o mesmo critério do chip "Seguro-fiança").
 */
export function normalizarBusca(qs: string): string {
  const sp = new URLSearchParams(qs.startsWith("?") ? qs.slice(1) : qs);
  const garantia = seguroDaUrlLegada(sp.get("garantia")?.trim(), sp.get("seguro"));
  if (garantia) sp.set("garantia", garantia);
  const comod = comodidadesDaUrl(sp.get("comod")).join(",");
  if (comod) sp.set("comod", comod);
  else sp.delete("comod");
  const out = new URLSearchParams();
  for (const k of CHAVES) {
    const v = sp.get(k)?.trim();
    if (v) out.set(k, v.slice(0, 120));
  }
  return out.toString().slice(0, 1000);
}

/**
 * E539 (ii): a IDENTIDADE da busca salva — os filtros, sem a ordenação. A ordem não muda quais imóveis entram (nem o
 * alerta), e duas buscas iguais com ordens diferentes ("ordem=recent" e nenhuma) apareciam como duas "Todas as cidades".
 */
export function chaveDaBusca(qs: string): string {
  const sp = new URLSearchParams(normalizarBusca(qs));
  sp.delete("ordem");
  return sp.toString();
}

/** E539 (ii): uma busca por identidade — a primeira da lista (a mais recente) fica; as repetidas saem. */
export function semBuscasRepetidas<T extends { parametros: string }>(lista: readonly T[]): T[] {
  const vistas = new Set<string>();
  return lista.filter((b) => {
    const k = chaveDaBusca(b.parametros);
    if (vistas.has(k)) return false;
    vistas.add(k);
    return true;
  });
}

const PERIODO: Record<string, string> = { "60": "1–2 meses", "120": "3–4 meses", "180": "5–6 meses" };
const brl = (n: number) => `R$ ${n.toLocaleString("pt-BR")}`;

/** Resumo legível: "Uberlândia · até R$ 3.500 · 2+ quartos · Pronto para Morar". */
export function resumoDaBusca(qs: string, nomeDoDestino?: (slug: string) => string | undefined): string {
  const sp = new URLSearchParams(normalizarBusca(qs));
  const partes: string[] = [];
  partes.push(sp.get("local") || "Todas as cidades");
  const preco = Number(sp.get("preco") || sp.get("orcamento"));
  if (preco > 0) partes.push(`até ${brl(preco)}`);
  const precoMin = Number(sp.get("precomin"));
  if (precoMin > 0) partes.push(`a partir de ${brl(precoMin)}`);
  const q = Number(sp.get("quartos"));
  if (q > 0) partes.push(`${q}+ ${q === 1 ? "quarto" : "quartos"}`);
  const hosp = Number(sp.get("adultos") || 1) + Number(sp.get("criancas") || 0);
  if (hosp > 1) partes.push(`${hosp} hóspedes`);
  const per = PERIODO[sp.get("periodo") ?? ""];
  if (per) partes.push(per);
  const ent = sp.get("entrada");
  if (ent && /^\d{4}-\d{2}-\d{2}$/.test(ent)) partes.push(`entrada ${ent.slice(8, 10)}/${ent.slice(5, 7)}`);
  if (ent && /^\d{4}-\d{2}-\d{2}$/.test(ent) && sp.get("flex") === "1") partes.push("datas flexíveis");
  if (sp.get("pronto") === "1") partes.push("Pronto para Morar");
  if (sp.get("pet") === "1") partes.push("aceita pet");
  if (sp.get("homeoffice") === "1") partes.push("trabalhar de casa");
  const internet = Number(sp.get("internet"));
  // E1078 (ORDEM-382 (a)): o filtro é de velocidade; com o estrito "Só com internet medida", "internet medida N+ Mbps".
  if (internet > 0) partes.push(sp.get("medida") === "1" ? `internet medida ${internet}+ Mbps` : `velocidade ${internet}+ Mbps`);
  else if (sp.get("medida") === "1") partes.push("internet medida");
  const destino = nomeDoDestino?.(sp.get("destino") ?? "") ?? sp.get("drot") ?? sp.get("destino")?.toUpperCase();
  if (destino) {
    const modo = { carro: "de carro", a_pe: "a pé", bicicleta: "de bicicleta", onibus: "de ônibus" }[sp.get("modo") ?? "carro"] ?? "de carro";
    const ate = Number(sp.get("ate"));
    partes.push(ate > 0 ? `até ${ate} min ${modo} até ${destino}` : `perto de ${destino}`);
  }
  return partes.join(" · ").slice(0, 200);
}

/**
 * Menu tela 9 (mockup menu-destinos-celular.html): o que o alerta LIGADO faz, dito por baixo da busca. A verdade de hoje:
 * o aviso das casas novas sai por e-mail (alerta-busca-servidor.ts, os proativos), não pelo sino. Desligado, o botão
 * "Alerta desligado" já diz tudo.
 */
export function explicaAlertaBusca(ativo: boolean): string {
  // Prova das 18h ao #4691 (Gerente, 14/12): ligado E desligado, cada alerta diz o que faz (mockup: "Alerta ligado: …" /
  // "Alerta desligado."). O canal é o e-mail (Dúvida 1 do #4691: o sino ainda não leva estes avisos).
  return ativo
    ? "Alerta ligado: casas novas que combinam com esta busca chegam por e-mail."
    : "Alerta desligado: casas novas desta busca não chegam por e-mail. Toque em Alerta desligado para ligar.";
}
