/**
 * Central da equipe, fatia 0 (mockup central-equipe-sequencia-completa, tela 7, aprovado pelo Daniel em 12/12/2026): o
 * registo de acções da equipe. Fonte ÚNICA (PURA, testada em registo-acoes.test.ts) das acções, dos alvos e de quais
 * acções exigem o motivo; a migração 0396 tem as mesmas listas (tests/migracoes/registo-acoes-0396.test.ts confere).
 * Acção nova: entra aqui e numa migração que refaz as restrições, no mesmo PR.
 * O banco impede editar e apagar; esta camada só valida antes de gravar e escreve a linha da tela.
 */

export type DefAcao = { rotulo: string; exigeMotivo: boolean };

/** As acções da equipe. Devolver, recusar, marcar urgente, decidir contestação e fechar alerta exigem sempre o motivo. */
export const ACOES_REGISTO = {
  anuncio_aprovado: { rotulo: "Anúncio aprovado", exigeMotivo: false },
  anuncio_devolvido: { rotulo: "Anúncio devolvido", exigeMotivo: true },
  documento_aprovado: { rotulo: "Documento aprovado", exigeMotivo: false },
  documento_recusado: { rotulo: "Documento recusado", exigeMotivo: true },
  contestacao_decidida: { rotulo: "Contestação decidida", exigeMotivo: true },
  item_marcado_urgente: { rotulo: "Item marcado como urgente", exigeMotivo: true },
  atendimento_resolvido: { rotulo: "Conversa marcada como resolvida", exigeMotivo: false },
  credenciamento_aprovado: { rotulo: "Credenciamento aprovado", exigeMotivo: false },
  credenciamento_recusado: { rotulo: "Credenciamento recusado", exigeMotivo: true },
  conta_marcada_teste: { rotulo: "Conta marcada como teste", exigeMotivo: false },
  conta_desmarcada_teste: { rotulo: "Conta desmarcada como teste", exigeMotivo: false },
  permissao_alterada: { rotulo: "Permissão alterada", exigeMotivo: false },
  pessoa_convidada: { rotulo: "Pessoa convidada para a equipe", exigeMotivo: false },
  pessoa_retirada: { rotulo: "Pessoa retirada da equipe", exigeMotivo: false },
  alerta_fechado: { rotulo: "Alerta fechado", exigeMotivo: true },
  acesso_admin: { rotulo: "Acesso ao admin", exigeMotivo: false },
  // Central, fatia 4e (0405): ver também é um acto. Abrir o rasto de um contrato e exportá-lo ficam no registo.
  caso_consultado: { rotulo: "Caso consultado", exigeMotivo: false },
  caso_exportado: { rotulo: "Caso exportado", exigeMotivo: false },
} as const satisfies Record<string, DefAcao>;

export type AcaoRegisto = keyof typeof ACOES_REGISTO;

/** Sobre o quê foi a acção. */
export const ALVOS_REGISTO = {
  anuncio: "Anúncio",
  documento: "Documento",
  contestacao: "Contestação",
  atendimento: "Atendimento",
  credenciamento: "Credenciamento",
  conta: "Conta",
  equipe: "Equipe",
  alerta: "Alerta",
  admin: "Central da equipe",
  contrato: "Contrato",
} as const;

export type AlvoRegisto = keyof typeof ALVOS_REGISTO;

export const MOTIVO_MIN = 3;
export const MOTIVO_MAX = 500;
export const ALVO_ROTULO_MAX = 160;

export const ehAcaoRegisto = (v: unknown): v is AcaoRegisto => typeof v === "string" && Object.hasOwn(ACOES_REGISTO, v);
export const ehAlvoRegisto = (v: unknown): v is AlvoRegisto => typeof v === "string" && Object.hasOwn(ALVOS_REGISTO, v);

export type EntradaAcao = { acao: string; alvoTipo: string; alvoRotulo: string; motivo?: string | null };
export type Validacao = { ok: true; motivo: string | null; alvoRotulo: string } | { ok: false; erro: "acao" | "alvo" | "motivo" };

/** Confere a acção antes de gravar (o banco confere de novo). O motivo vai sem espaços nas pontas; vazio é sem motivo. */
export function validarAcaoEquipe(e: EntradaAcao): Validacao {
  if (!ehAcaoRegisto(e.acao)) return { ok: false, erro: "acao" };
  const alvoRotulo = (e.alvoRotulo ?? "").trim();
  if (!ehAlvoRegisto(e.alvoTipo) || !alvoRotulo || alvoRotulo.length > ALVO_ROTULO_MAX) return { ok: false, erro: "alvo" };
  const motivo = (e.motivo ?? "").trim() || null;
  if (ACOES_REGISTO[e.acao].exigeMotivo && !motivo) return { ok: false, erro: "motivo" };
  if (motivo && (motivo.length < MOTIVO_MIN || motivo.length > MOTIVO_MAX)) return { ok: false, erro: "motivo" };
  return { ok: true, motivo, alvoRotulo };
}

const FUSO = "America/Sao_Paulo";
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

function partes(d: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: FUSO, day: "numeric", month: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", hourCycle: "h23" })
      .formatToParts(d)
      .map((x) => [x.type, x.value])
  );
  return { dia: Number(p.day), mes: Number(p.month), ano: Number(p.year), hora: Number(p.hour), minuto: p.minute as string };
}

/** "hoje, 9h02", "ontem, 17h20", "3 de novembro, 9h12", "11 de dezembro de 2025, 9h12" — no fuso de Brasília. */
export function quandoNoRegisto(iso: string, agora: Date = new Date()): string {
  const d = partes(new Date(iso));
  const hora = `${d.hora}h${d.minuto}`;
  const mesmoDia = (o: ReturnType<typeof partes>) => o.dia === d.dia && o.mes === d.mes && o.ano === d.ano;
  if (mesmoDia(partes(agora))) return `hoje, ${hora}`;
  if (mesmoDia(partes(new Date(agora.getTime() - 24 * 60 * 60 * 1000)))) return `ontem, ${hora}`;
  const data = `${d.dia} de ${MESES[d.mes - 1]}`;
  return d.ano === partes(agora).ano ? `${data}, ${hora}` : `${data} de ${d.ano}, ${hora}`;
}

export type LinhaGravada = { acao: string; alvo_rotulo: string; autor_nome: string; motivo: string | null; criado_em: string };
export type LinhaTela = { titulo: string; detalhe: string; motivo: string | null };

/** A linha como a tela a escreve. A acção que o código não conhece aparece pelo código: nada do registo some da tela. */
export function linhaDoRegisto(l: LinhaGravada, agora: Date = new Date()): LinhaTela {
  const titulo = ehAcaoRegisto(l.acao) ? ACOES_REGISTO[l.acao].rotulo : l.acao;
  const quando = quandoNoRegisto(l.criado_em, agora);
  if (l.acao === "acesso_admin") return { titulo, detalhe: `${l.autor_nome} entrou · ${quando}`, motivo: null };
  const base = `${l.alvo_rotulo} · por ${l.autor_nome} · ${quando}`;
  return { titulo, detalhe: l.motivo ? `${base} · motivo registado` : base, motivo: l.motivo };
}

/** O cursor da página do registo vem da URL (?antes=<id>): só um inteiro positivo conta. */
export function cursorDoRegisto(v: string | string[] | undefined): number | null {
  if (typeof v !== "string" || !/^[1-9]\d{0,15}$/.test(v)) return null;
  return Number(v);
}
