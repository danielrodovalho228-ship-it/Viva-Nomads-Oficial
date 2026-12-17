/*
  Configuração única do mapa-base (ordens 0ee6d5f6, 64005753, b4fd5b18): a /buscar
  e a página do imóvel usam o MESMO caminho. Com NEXT_PUBLIC_MAPBOX_TOKEN, Mapbox
  GL; sem ele, Leaflet + CARTO Voyager. Sem chave da CARTO nenhum tile é pedido
  (pedir sem chave traz o carimbo "API KEY REQUIRED").
*/

/** Chave gratuita da CARTO — vem da variável de ambiente, nunca do código. */
export const CARTO_KEY = process.env.NEXT_PUBLIC_CARTO_API_KEY;

/** Modelo de URL dos tiles; `null` sem chave (mapa-base desligado). */
export const TILES_CARTO = CARTO_KEY ? `https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png?key=${encodeURIComponent(CARTO_KEY)}` : null;

/** Sem chave o mapa-base fica desligado: aviso discreto (warn), nunca console.error, que derruba a t48 do lab. */
export function avisarMapaSemChave(aviso: (msg: string) => void = console.warn) {
  aviso("[mapa] NEXT_PUBLIC_CARTO_API_KEY ausente neste build: mapa-base desligado (sem marca d'água).");
}

/** E419 (o mesmo texto do aviso da página do imóvel): o mapa-base não carregou, ou não existe neste build. */
export const TEXTO_MAPA_SEM_BASE = "Não foi possível carregar o mapa agora.";
export const ATRIBUICAO_MAPA = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>';

/** Qual motor desenha o mapa: Mapbox só com token; senão Leaflet + CARTO. */
export function motorDoMapa(mapboxToken?: string | null): "mapbox" | "leaflet" {
  return mapboxToken ? "mapbox" : "leaflet";
}

/** E704: os mesmos tiles, sem os nomes (a página desenha o da cidade e sabe onde ele está). `null` sem chave. */
export const TILES_CARTO_SEM_ROTULOS = TILES_CARTO ? TILES_CARTO.replace("/rastertiles/voyager/", "/rastertiles/voyager_nolabels/") : null;

/** Sem base de mapa (sem token Mapbox e sem chave CARTO): o quadro mostra o aviso do E419 e não há o que ampliar. */
export function mapaSemBase(mapboxToken: string | null | undefined = process.env.NEXT_PUBLIC_MAPBOX_TOKEN, tilesCarto: string | null = TILES_CARTO): boolean {
  return motorDoMapa(mapboxToken) === "leaflet" && !tilesCarto;
}

/** Raio (km) da área aproximada exibida na página do imóvel (~500 m). */
export const RAIO_APROXIMADO_KM = 0.5;

/** Arredonda ~3 casas (≈110 m): nunca o ponto exato do imóvel (privacidade). */
export const borrarCoordenada = (n: number) => Math.round(n * 1000) / 1000;
