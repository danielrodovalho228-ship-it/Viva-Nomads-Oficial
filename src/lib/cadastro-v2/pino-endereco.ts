/*
  E1328 (Cadastro v2, etapa D, Passo 3): o pino que o dono arrasta até a entrada do prédio. PURO.
  O pino pertence a um endereço: a chave (CEP, rua, número e cidade, sem diferença de espaço, maiúscula, acento ou
  máscara) vai junto. Mudou o endereço, o pino velho deixa de valer e o mapa volta ao ponto do endereço novo.
  Roda: node --test src/lib/cadastro-v2/e1328-etapa-d-passo3.test.ts
*/

export interface PinoEndereco {
  lat: number;
  lng: number;
  chave: string;
}

const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

export function chavePinoEndereco(e: { cep: string; rua: string; numero: string; cidade: string }): string {
  return [e.cep.replace(/\D/g, ""), normal(e.rua), normal(e.numero), normal(e.cidade)].join("|");
}

/** Do rascunho (JSON) só volta um pino bem formado: números finitos, dentro do Brasil, com a chave. */
export function pinoDoRascunho(v: unknown): PinoEndereco | null {
  if (!v || typeof v !== "object") return null;
  const { lat, lng, chave } = v as Record<string, unknown>;
  if (typeof lat !== "number" || typeof lng !== "number" || typeof chave !== "string" || !chave) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -34 || lat > 6 || lng < -74 || lng > -33) return null;
  return { lat, lng, chave };
}
