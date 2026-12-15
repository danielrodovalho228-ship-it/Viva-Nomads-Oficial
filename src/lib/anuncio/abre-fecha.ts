/*
  E1454 fatia 2 (12/12): os botões de abrir e fechar nos blocos longos da página do anúncio, como no mockup aprovado
  (pagina-anuncio-ube003-completa, quadros "A página" e "O que abre"). Aqui mora só a regra pura de QUANTO fica à vista
  em cada bloco; o botão é o componente AbreFecha (src/components/ui/abre-fecha.tsx).
  • Perto: seis linhas à vista e o resto atrás de "Ver tudo o que tem por perto".
  • Calendário: dois meses à vista; "Ver mais meses" abre a época toda (até o "disponível até" ou a estadia máxima).
  • Avaliações: as duas mais recentes à vista; as outras atrás de "Ver todas as avaliações".
*/
import { mesesCalendario, type MesRef } from "../availability.ts";

export const PERTO_A_VISTA = 6;
export const MESES_A_VISTA = 2;
export const AVALIACOES_A_VISTA = 2;
/** Sem estadia máxima no anúncio, a trava da Viva: 180 dias. */
const ESTADIA_MAXIMA_PADRAO = 180;

export interface Dividido<T> {
  aVista: T[];
  resto: T[];
}

/** As primeiras `n` à vista e o resto atrás do botão, na ordem recebida. */
export function dividir<T>(lista: readonly T[], n: number): Dividido<T> {
  return { aVista: lista.slice(0, n), resto: lista.slice(n) };
}

/**
 * As mais recentes primeiro (data ISO ou "aaaa-mm"; sem data, no fim, na ordem recebida). As `n` primeiras ficam à
 * vista; as outras abrem no botão.
 */
export function maisRecentesPrimeiro<T>(lista: readonly T[], data: (t: T) => string | null | undefined, n = AVALIACOES_A_VISTA): Dividido<T> {
  const ordenada = lista
    .map((t, i) => ({ t, i, d: data(t) ?? "" }))
    .sort((a, b) => (a.d === b.d ? a.i - b.i : !a.d ? 1 : !b.d ? -1 : a.d < b.d ? 1 : -1))
    .map((x) => x.t);
  return dividir(ordenada, n);
}

const somaDias = (iso: string, dias: number) => {
  const d = new Date(`${iso.slice(0, 10)}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
};

/**
 * Os meses da época toda: do mês da âncora até o mês do "disponível até" (se houver) ou, sem ele, até o fim da estadia
 * máxima a contar da âncora. Nunca menos que os dois meses à vista.
 */
export function mesesDaEpoca(ancoraISO: string, opcoes: { ate?: string | null; maxDias?: number | null } = {}): MesRef[] {
  const max = opcoes.maxDias && opcoes.maxDias > 0 ? opcoes.maxDias : ESTADIA_MAXIMA_PADRAO;
  const fim = opcoes.ate && opcoes.ate.slice(0, 10) >= ancoraISO.slice(0, 10) ? opcoes.ate.slice(0, 10) : somaDias(ancoraISO, max);
  const n = (Number(fim.slice(0, 4)) - Number(ancoraISO.slice(0, 4))) * 12 + (Number(fim.slice(5, 7)) - Number(ancoraISO.slice(5, 7))) + 1;
  return mesesCalendario(ancoraISO, Math.max(MESES_A_VISTA, n));
}

/** "Abre escola, parque e coworking": o resumo do botão do perto, com o que está atrás dele. */
export function resumoPertoFechado(nomes: readonly string[]): string {
  const unicos = [...new Set(nomes.map((n) => n.trim()).filter(Boolean))];
  if (unicos.length === 0) return "";
  const lista = unicos.length === 1 ? unicos[0] : `${unicos.slice(0, -1).join(", ")} e ${unicos[unicos.length - 1]}`;
  return `Abre ${lista}`;
}
