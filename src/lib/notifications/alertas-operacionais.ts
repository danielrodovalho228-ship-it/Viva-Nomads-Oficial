import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { notify } from "./index";
import { adminsPorAviso } from "./push-admins";
import { TAMANHO_CODIGO } from "@/lib/seguranca/codigo-acesso";
import { chaveAlertaOcupacao } from "@/lib/busca/ocupacao-busca";

/*
  Prompt 44 (item 3) — alertas operacionais da equipe por push (e e-mail, quando o evento tem), SÓ para admins com
  "receber alertas operacionais" (recebe_alertas_operacionais). Um alerta por chave (automacoes_envios): o cron pode
  rodar de novo sem repetir. Nunca leva dado pessoal.
    • alerta_backup_falhou: a última cópia noturna (backups_execucoes, tipo "copia") não terminou;
    • alerta_email_falhou: o envio de e-mail falhou (no máximo 1 alerta por hora, só push + central — e-mail que
      avisa que o e-mail falhou não chegaria);
    • alerta_codigo_comprimento (E1287): o código de acesso saiu do Auth com um comprimento diferente do da tela; no
      máximo 1 alerta por hora, só push + central, e uma linha crítica no registo;
    • alerta_ocupacao_busca (E1298): a leitura da ocupação da busca (bloqueios + contratos) falhou e a /buscar mostra a
      lista sem conferir as datas; no máximo 1 alerta por hora, só push + central;
    • alerta_vitrine_teste (ORDEM-2045): a leitura das contas de teste falhou e a vitrine falha fechada (só os exemplos);
      no máximo 1 alerta por hora, só push + central, e uma linha crítica no registo.
*/

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
type EventoAlerta = "alerta_backup_falhou" | "alerta_email_falhou" | "alerta_codigo_comprimento" | "alerta_ocupacao_busca" | "alerta_vitrine_teste";
/** Alertas que nunca vão por e-mail: o e-mail que avisa da falha do e-mail (ou do código por e-mail) não chegaria. */
const SEM_EMAIL: ReadonlySet<EventoAlerta> = new Set(["alerta_email_falhou", "alerta_codigo_comprimento", "alerta_ocupacao_busca", "alerta_vitrine_teste"]);

/**
 * E1287 (D1): o desfecho da gravação da chave — "nova" (o alerta sai), "repetida" (23505: já saiu nesta chave) ou
 * "falhou" (outro erro do banco: o alerta não sai, mas quem chama sabe que não foi por repetição).
 */
export type DesfechoChave = "nova" | "repetida" | "falhou";

async function primeiraVez(admin: Admin, chave: string, tipo: string): Promise<DesfechoChave> {
  try {
    const { error } = await admin.from("automacoes_envios").insert({ chave, tipo });
    if (!error) return "nova";
    return (error as { code?: string }).code === "23505" ? "repetida" : "falhou";
  } catch {
    return "falhou";
  }
}

export async function alertarEquipe(
  evento: EventoAlerta,
  chave: string,
  admin: Admin | null = createAdminClient(),
  aoDesfecho?: (d: DesfechoChave) => void,
): Promise<number> {
  if (!admin) return 0;
  const desfecho = await primeiraVez(admin, chave, evento);
  aoDesfecho?.(desfecho);
  if (desfecho !== "nova") return 0;
  const admins = await adminsPorAviso<{ email: string | null; full_name: string | null }>("operacional", "email, full_name");
  let n = 0;
  for (const a of admins) {
    const comEmail = !SEM_EMAIL.has(evento) && !!a.email;
    await notify({
      event: evento,
      email: comEmail ? (a.email as string) : undefined,
      name: a.full_name ?? undefined,
      userId: a.id,
      pushUrl: "/admin",
      interno: true,
      // Falha de infraestrutura é prazo do dia: fura o silêncio das 22h–7h.
      prazoHoje: true,
    }).catch(() => null);
    n++;
  }
  return n;
}

/** Cron das 7h: a última cópia noturna falhou? Um alerta por execução. */
export async function verificarCopiaNoturna(admin: Admin): Promise<number> {
  const { data } = await admin.from("backups_execucoes").select("id, ok").eq("tipo", "copia").order("inicio", { ascending: false }).limit(1).maybeSingle();
  const ultima = data as { id: string; ok: boolean } | null;
  if (!ultima || ultima.ok) return 0;
  return alertarEquipe("alerta_backup_falhou", `alerta_backup:${ultima.id}`, admin);
}

/** O envio de e-mail falhou: no máximo 1 alerta por hora (UTC). Best-effort; nunca lança. */
export async function alertarFalhaDeEmail(agora: Date = new Date()): Promise<void> {
  try {
    await alertarEquipe("alerta_email_falhou", `alerta_email:${agora.toISOString().slice(0, 13)}`);
  } catch {
    /* alerta é best-effort */
  }
}

/**
 * E1287 — o código de acesso saiu do Auth com `n` dígitos e a casa usa TAMANHO_CODIGO: no máximo 1 alerta por hora
 * (UTC), só push + central, aos admins com "receber alertas operacionais". A linha crítica sai sempre que a chave é
 * nova ou o banco falhou (não na repetição), antes do envio. Sem código, e-mail, id nem IP. Best-effort; nunca lança.
 */
export async function alertarCodigoComComprimentoErrado(n: number, agora: Date = new Date()): Promise<void> {
  const linha = `[ALERTA CRÍTICO E1287] o código de acesso saiu com ${n} dígitos; a casa usa ${TAMANHO_CODIGO}.`;
  try {
    const admin = createAdminClient();
    if (!admin) {
      console.error(linha);
      return;
    }
    await alertarEquipe("alerta_codigo_comprimento", `alerta_codigo:${agora.toISOString().slice(0, 13)}`, admin, (d) => {
      if (d !== "repetida") console.error(linha);
    });
  } catch {
    /* alerta é best-effort */
  }
}

/**
 * E1298 — a leitura da ocupação da busca falhou: no máximo 1 alerta por hora (UTC), só push + central, aos admins com
 * "receber alertas operacionais". Sem dado pessoal. Best-effort; nunca lança.
 */
export async function alertarFalhaDaOcupacao(agora: Date = new Date()): Promise<void> {
  try {
    await alertarEquipe("alerta_ocupacao_busca", chaveAlertaOcupacao(agora));
  } catch {
    /* alerta é best-effort */
  }
}

/** A chave do alerta da vitrine: uma por hora (UTC). */
export function chaveAlertaVitrine(agora: Date): string {
  return `alerta_vitrine:${agora.toISOString().slice(0, 13)}`;
}

/**
 * ORDEM-DUET-2045 §2 — a leitura das contas de teste falhou e a vitrine falha fechada (só os exemplos): no máximo 1
 * alerta por hora (UTC), só push + central, aos admins com "receber alertas operacionais" (padrão E1287). A linha
 * crítica sai sempre que a chave é nova ou o banco falhou (não na repetição) — com a chave de serviço inválida, o push e
 * a central também não saem, e a linha é o que fica. Sem dado pessoal. Best-effort; nunca lança.
 */
export async function alertarFalhaDaVitrine(motivo: string, agora: Date = new Date()): Promise<void> {
  const linha = `[ALERTA CRÍTICO vitrine] a leitura das contas de teste falhou (${motivo}); a vitrine mostra só os exemplos.`;
  try {
    const admin = createAdminClient();
    if (!admin) {
      console.error(linha);
      return;
    }
    await alertarEquipe("alerta_vitrine_teste", chaveAlertaVitrine(agora), admin, (d) => {
      if (d !== "repetida") console.error(linha);
    });
  } catch {
    /* alerta é best-effort */
  }
}
