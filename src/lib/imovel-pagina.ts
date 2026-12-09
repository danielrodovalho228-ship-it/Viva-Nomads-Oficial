/**
 * Página do imóvel completa (ordem d943f893): lógica pura das abas de seção, dos
 * sinais de confiança do topo e do status de disponibilidade. Só dado REAL —
 * nada de "responde rápido" ou "calendário atualizado" sem fonte.
 */

export interface SecaoImovel {
  id: string;
  rotulo: string;
}

/** Abas âncora, na ordem de leitura da página (todas existem sempre: a de avaliações mostra o estado vazio). */
export function secoesDoImovel(p: { avaliacoes: number; temDono: boolean }): SecaoImovel[] {
  const s: SecaoImovel[] = [
    { id: "visao-geral", rotulo: "Visão geral" },
    // E1355 (ORDEM-DUET-2167): a Localização sobe para logo a seguir à Visão geral; as Comodidades descem para o lugar
    // dela. O cartão do proprietário continua a fechar a página.
    { id: "localizacao", rotulo: "Localização" },
    { id: "disponibilidade", rotulo: "Disponibilidade" },
    { id: "comodidades", rotulo: "Comodidades" },
    { id: "avaliacoes", rotulo: p.avaliacoes > 0 ? `Avaliações (${p.avaliacoes})` : "Avaliações" },
  ];
  if (p.temDono) s.push({ id: "proprietario", rotulo: "Proprietário" });
  return s;
}

const MESES = ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."];

/**
 * "Disponível agora" / "Disponível a partir de 12/11/2026" (E702: o ano sempre) — `hoje` em AAAA-MM-DD. E1322: sem data
 * declarada pelo dono, null — o anúncio não afirma disponibilidade nenhuma ("Já está livre" grava a data do dia).
 */
export function statusDisponibilidade(availableFrom: string | null | undefined, hoje: string): string | null {
  const de = availableFrom?.slice(0, 10);
  if (!de || !/^\d{4}-\d{2}-\d{2}$/.test(de)) return null;
  if (de <= hoje) return "Disponível agora";
  return `Disponível a partir de ${de.slice(8, 10)}/${de.slice(5, 7)}/${de.slice(0, 4)}`;
}

/**
 * E1322: a data que a página pública mostra. A data calculada pela ocupação (E673, `calculada`) só vale sobre uma data
 * declarada pelo dono (`doCadastro`); sem a declarada, nenhuma.
 */
export function dataDisponivelPublica(calculada: string | null | undefined, doCadastro: string | null | undefined): string | null {
  if (!doCadastro) return null;
  return calculada || doCadastro;
}

/** Código curto e estável do anúncio, para citar no atendimento ("Código VN-3F9A2C"). */
export function codigoDoImovel(id: string): string {
  const limpo = id.replace(/[^a-zA-Z0-9]/g, "").slice(0, 6).toUpperCase();
  return `VN-${limpo}`;
}

export type SinalConfianca = { tipo: "disponibilidade" | "resposta" | "desde" | "codigo"; texto: string };

/** Lista curta do topo da página. Cada item só aparece com dado real. */
export function sinaisDeConfianca(
  p: { id: string; availableFrom?: string; owner?: { memberSince?: string; responseRate?: number } },
  hoje: string
): SinalConfianca[] {
  const s: SinalConfianca[] = [];
  const disponivel = statusDisponibilidade(p.availableFrom, hoje);
  if (disponivel) s.push({ tipo: "disponibilidade", texto: disponivel });
  const taxa = p.owner?.responseRate;
  if (taxa != null && Number.isFinite(taxa) && taxa > 0) s.push({ tipo: "resposta", texto: `Responde ${Math.round(taxa)}% das mensagens` });
  const desde = p.owner?.memberSince;
  if (desde && /^\d{4}-\d{2}/.test(desde)) {
    const m = Number(desde.slice(5, 7));
    s.push({ tipo: "desde", texto: `Anuncia aqui desde ${m >= 1 && m <= 12 ? MESES[m - 1] + " " : ""}${desde.slice(0, 4)}` });
  }
  s.push({ tipo: "codigo", texto: `Código ${codigoDoImovel(p.id)}` });
  return s;
}
