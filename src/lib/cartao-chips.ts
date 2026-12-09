/*
  E1358 (decisão fechada do Daniel, 07/12) — os chips de texto do cartão da /buscar. PURO.
  No máximo 4, nesta ordem, só os que o imóvel tem (nunca ícone sem texto):
   1. Emite NF        — emiteNotaDono (o mesmo dado do filtro ?nota=1)
   2. Internet        — com o número SÓ quando a velocidade foi medida no imóvel (medição válida, downloadMedido);
                        só informada pelo dono → "Internet", sem número
   3. Silencioso      — SÓ quando o dado prova: ambienteSilencioso, a mesma regra do filtro ?silencioso=1
   4. Aceita pets     — petsAllowed
   5. Garagem / Lavanderia — vaga de garagem; sem vaga, máquina de lavar (temComodidade, o mesmo do filtro de comodidades)
  Com o filtro especial ativo na busca, o chip correspondente acende (ativo).
  Textos aprovados pelo coordenador em 08/12 ("Vaga" passou a "Garagem").
  Roda: node --test src/components/e1358-cartao-busca.render.test.ts
*/
import { downloadMedido, velocidadeDoImovel, type ImovelComInternet } from "./busca/filtro-internet.ts";
import { ambienteSilencioso, type ImovelSilencio } from "./busca/filtros-pacote1.ts";
import { temComodidade } from "./busca/filtro-comodidades.ts";

export const MAX_CHIPS_CARTAO = 4;

export type ChipCartaoId = "nota" | "internet" | "silencioso" | "pets" | "garagem" | "lavar";

export interface ChipCartao {
  id: ChipCartaoId;
  texto: string;
  ativo: boolean;
}

/** Os filtros especiais ligados na busca (o chip do mesmo nome acende). */
export type FiltrosDoCartao = Partial<Record<ChipCartaoId, boolean>>;

/** Textos aprovados pelo coordenador (08/12). */
export const TEXTO_CHIP = {
  nota: "Emite NF",
  internet: "Internet",
  // Decisão do Gerente (09/12): "Mb", como no mockup e na ESPECIFICACAO-E1358 ("Internet 300 Mb"). Número só medido.
  internetMedida: (mbps: number) => `Internet ${Math.round(mbps)} Mb`,
  silencioso: "Silencioso",
  pets: "Aceita pets",
  garagem: "Garagem",
  lavar: "Lavanderia",
} as const;

export type ImovelDoChip = ImovelComInternet &
  ImovelSilencio & {
    emiteNotaDono?: boolean | null;
    petsAllowed?: boolean | null;
    amenities?: string[];
    comodidadesFiltro?: string[];
    parkingSpots?: number;
  };

export function chipsDoCartao(p: ImovelDoChip, ativos: FiltrosDoCartao = {}, agora: Date = new Date()): ChipCartao[] {
  const lista: { id: ChipCartaoId; texto: string }[] = [];
  if (p.emiteNotaDono === true) lista.push({ id: "nota", texto: TEXTO_CHIP.nota });
  if (velocidadeDoImovel(p, agora)) {
    const medida = downloadMedido(p, agora);
    lista.push({ id: "internet", texto: medida !== null ? TEXTO_CHIP.internetMedida(medida) : TEXTO_CHIP.internet });
  }
  if (ambienteSilencioso(p)) lista.push({ id: "silencioso", texto: TEXTO_CHIP.silencioso });
  if (p.petsAllowed === true) lista.push({ id: "pets", texto: TEXTO_CHIP.pets });
  if (temComodidade(p, "garagem")) lista.push({ id: "garagem", texto: TEXTO_CHIP.garagem });
  else if (temComodidade(p, "lavar")) lista.push({ id: "lavar", texto: TEXTO_CHIP.lavar });
  return lista.slice(0, MAX_CHIPS_CARTAO).map((c) => ({ ...c, ativo: ativos[c.id] === true }));
}
