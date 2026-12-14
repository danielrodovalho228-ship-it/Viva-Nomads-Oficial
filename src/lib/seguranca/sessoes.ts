/*
  Segurança F1b — Sessões e aparelhos (puro, node --test). Cada sessão aberta na conta é uma entrada: o aparelho (lido do
  user agent que o Auth guarda), quando entrou e a última atividade. A fonte é public.minhas_sessoes() (migração 0417),
  que lê auth.sessions só da própria pessoa e nunca devolve o IP. PROPOSTA DE TEXTO.
*/

/** A duração do acesso (jwt_expiry do Auth, supabase/config.toml): depois de fechada, a sessão cai quando ele vence. */
export const HORAS_DO_ACESSO = 2;

export type SessaoDaConta = {
  id: string;
  criadaEm: string;
  ultimaAtividade: string | null;
  userAgent: string | null;
  atual: boolean;
};

export const TEXTOS_SESSOES = {
  titulo: "Sessões e aparelhos",
  explicacao: "As sessões abertas na sua conta: cada vez que alguém entra, aparece aqui o aparelho e quando foi.",
  limite: `Ao fechar uma sessão, aquele aparelho deixa de renovar o acesso e sai em até ${HORAS_DO_ACESSO} horas.`,
  vazio: "Só este aparelho tem a sessão aberta.",
  falhou: "Não foi possível ler as sessões agora. Tente de novo daqui a pouco.",
  fechar: "Fechar",
  naoFuiEu: "Não fui eu",
  fechada: "Sessão fechada.",
} as const;

export const MSG_NAO_FUI_EU = "Fechamos essa sessão. Se não foi você que entrou, troque a senha agora.";
export const MSG_FECHAR_FALHOU = "Não foi possível fechar essa sessão agora. Tente de novo em instantes.";

const NAO_IDENTIFICADO = "Aparelho não identificado";

function navegador(ua: string): string | null {
  if (/\bEdg(A|iOS)?\//.test(ua)) return "Edge";
  if (/\b(OPR|Opera)\//.test(ua)) return "Opera";
  if (/\b(Firefox|FxiOS)\//.test(ua)) return "Firefox";
  if (/\b(Chrome|CriOS)\//.test(ua)) return "Chrome";
  if (/\bVersion\/[\d.]+.*Safari\//.test(ua)) return "Safari";
  return null;
}

function sistema(ua: string): string | null {
  if (/\biPhone\b/.test(ua)) return "iPhone";
  if (/\biPad\b/.test(ua)) return "iPad";
  if (/\bAndroid\b/.test(ua)) return "Android";
  if (/\bWindows\b/.test(ua)) return "Windows";
  if (/\bMac OS X\b|\bMacintosh\b/.test(ua)) return "Mac";
  if (/\bLinux\b/.test(ua)) return "Linux";
  return null;
}

/** "Chrome no Windows", "Safari no iPhone"…; sem dado suficiente, não inventa. */
export function aparelhoDoUserAgent(ua: string | null): string {
  if (!ua) return NAO_IDENTIFICADO;
  const n = navegador(ua);
  const so = sistema(ua);
  if (!n || !so) return NAO_IDENTIFICADO;
  return `${n} no ${so}`;
}

/** "12/12/2026 às 12:30" no horário de Brasília; data inválida → null. */
export function quandoEmBrasilia(iso: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d)
      .map((x) => [x.type, x.value]),
  );
  return `${p.day}/${p.month}/${p.year} às ${p.hour}:${p.minute}`;
}

export function linhaDaSessao(s: SessaoDaConta): { titulo: string; marca: string | null; detalhe: string } {
  const entrou = quandoEmBrasilia(s.criadaEm);
  const ultima = quandoEmBrasilia(s.ultimaAtividade);
  const partes = [entrou ? `Entrou em ${entrou}` : null, ultima ? `última atividade em ${ultima}` : null].filter(Boolean);
  return { titulo: aparelhoDoUserAgent(s.userAgent), marca: s.atual ? "Este aparelho" : null, detalhe: partes.join(" · ") };
}

const instante = (s: SessaoDaConta) => Date.parse(s.ultimaAtividade ?? s.criadaEm) || 0;

/** Este aparelho primeiro; depois a atividade mais recente. Não muda a lista recebida. */
export function ordenarSessoes(l: readonly SessaoDaConta[]): SessaoDaConta[] {
  return [...l].sort((a, b) => Number(b.atual) - Number(a.atual) || instante(b) - instante(a));
}

/** Pista 3 (#4716): o fecho só vale quando o banco respondeu true, sem erro (false = não apagou nada). */
export function fechoConfirmado(r: { data: unknown; error: unknown }): boolean {
  return !r.error && r.data === true;
}

/** Pista 3 (#4716): a resposta de minhas_sessoes só vale como array; "este aparelho" só com true. */
export function sessoesDaResposta(data: unknown): SessaoDaConta[] | null {
  if (!Array.isArray(data)) return null;
  return (data as { id: unknown; criada_em: unknown; ultima_atividade: unknown; user_agent: unknown; atual: unknown }[]).map((l) => ({
    id: String(l.id),
    criadaEm: String(l.criada_em),
    ultimaAtividade: l.ultima_atividade ? String(l.ultima_atividade) : null,
    userAgent: typeof l.user_agent === "string" ? l.user_agent : null,
    atual: l.atual === true,
  }));
}
