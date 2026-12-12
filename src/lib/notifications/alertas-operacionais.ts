import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { notify } from "./index";
import { adminsPorAviso } from "./push-admins";
import { TAMANHO_CODIGO } from "@/lib/seguranca/codigo-acesso";
import { chaveAlertaOcupacao } from "@/lib/busca/ocupacao-busca";
import { hojeEmBrasilia } from "@/lib/datas-brasilia";
import { origemDaCopia, tituloDaCopiaFalhada } from "@/lib/central/alertas-central";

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
      no máximo 1 alerta por hora, só push + central, e uma linha crítica no registo;
    • alerta_vigia_sem_chave (ORDEM-2054): a vigia da suíte falhou em produção por falta do GITHUB_WATCHDOG_TOKEN; no
      máximo 1 alerta por hora, só push + central, e uma linha crítica no registo;
    • alerta_vigia_validade (ORDEM-2055): o GITHUB_WATCHDOG_TOKEN está perto de expirar (a validade é configuração da
      vigia); 1 aviso por dia de Brasília até a renovação, só push + central, e uma linha crítica no registo.
*/

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
type EventoAlerta =
  | "alerta_backup_falhou"
  | "alerta_email_falhou"
  | "alerta_codigo_comprimento"
  | "alerta_ocupacao_busca"
  | "alerta_vitrine_teste"
  | "alerta_vigia_sem_chave"
  | "alerta_vigia_validade";
/** Alertas que nunca vão por e-mail: o e-mail que avisa da falha do e-mail (ou do código por e-mail) não chegaria. */
const SEM_EMAIL: ReadonlySet<EventoAlerta> = new Set(["alerta_email_falhou", "alerta_codigo_comprimento", "alerta_ocupacao_busca", "alerta_vitrine_teste", "alerta_vigia_sem_chave", "alerta_vigia_validade"]);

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
  /** O texto do aviso quando leva um dado do momento (ex.: os dias que faltam); sem ele, o do catálogo. */
  corpo?: () => string,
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
      ...(corpo ? { body: corpo } : {}),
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
  const { data } = await admin.from("backups_execucoes").select("id, ok, inicio, motivo").eq("tipo", "copia").order("inicio", { ascending: false }).limit(1).maybeSingle();
  const ultima = data as { id: string; ok: boolean; inicio: string; motivo: string | null } | null;
  if (!ultima || ultima.ok) return 0;
  // Central, fatia 4a: a falha abre um alerta na Saúde e no Início (um por execução), que só sai fechado com a
  // resolução escrita. Best-effort: sem ele, o aviso sai na mesma.
  const { error: eAlerta } = await admin.rpc("abrir_alerta_central", { p_origem: origemDaCopia(ultima.id), p_tipo: "backup_copia", p_titulo: tituloDaCopiaFalhada(ultima.inicio), p_detalhe: ultima.motivo });
  if (eAlerta) console.error("[verificarCopiaNoturna] alerta da Central", eAlerta.code, eAlerta.message);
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

/** Um alerta operacional com a linha crítica do padrão E1287: a linha sai quando a chave é nova ou o banco falhou. */
async function alertarComLinha(evento: EventoAlerta, chave: string, linha: string, corpo?: () => string): Promise<void> {
  try {
    const admin = createAdminClient();
    if (!admin) {
      console.error(linha);
      return;
    }
    await alertarEquipe(evento, chave, admin, (d) => {
      if (d !== "repetida") console.error(linha);
    }, corpo);
  } catch {
    /* alerta é best-effort */
  }
}

/**
 * ORDEM-DUET-2054 (c) — a vigia da suíte falhou em PRODUÇÃO por falta do GITHUB_WATCHDOG_TOKEN: no máximo 1 alerta por
 * hora (UTC), só push + central, aos admins com "receber alertas operacionais" (padrão da vitrine e do E1287), e a
 * linha crítica. Nunca leva o valor de chave nenhuma. Best-effort; nunca lança.
 */
export async function alertarVigiaSemChave(agora: Date = new Date()): Promise<void> {
  await alertarComLinha(
    "alerta_vigia_sem_chave",
    `alerta_vigia_chave:${agora.toISOString().slice(0, 13)}`,
    "[ALERTA CRÍTICO vigia] a vigia da suíte não correu em produção: falta o GITHUB_WATCHDOG_TOKEN na Vercel.",
  );
}

/**
 * ORDEM-DUET-2056 §3: o GitHub recusou o GITHUB_WATCHDOG_TOKEN (401/403). O mesmo evento e a mesma chave por hora da
 * chave em falta (no máximo um alerta por hora, seja qual for a causa); muda a linha crítica e o corpo.
 */
export async function alertarVigiaChaveRecusada(estado: number, agora: Date = new Date()): Promise<void> {
  await alertarComLinha(
    "alerta_vigia_sem_chave",
    `alerta_vigia_chave:${agora.toISOString().slice(0, 13)}`,
    `[ALERTA CRÍTICO vigia] a vigia da suíte não correu em produção: o GitHub recusou o GITHUB_WATCHDOG_TOKEN (HTTP ${estado}).`,
    // PROPOSTA DE TEXTO (ORDEM-DUET-2056 §3).
    () =>
      `A vigia da suíte do laboratório não correu: o GitHub recusou a chave GITHUB_WATCHDOG_TOKEN (HTTP ${estado}). ` +
      "A chave foi revogada, expirou ou perdeu a permissão de Actions. Gere uma nova no GitHub e troque-a na Vercel.",
  );
}

/** "AAAA-MM-DD" → "DD/MM/AAAA". */
function diaLegivel(dia: string): string {
  const [a, m, d] = dia.split("-");
  return `${d}/${m}/${a}`;
}

/** PROPOSTA DE TEXTO (ORDEM-2055): o aviso da validade, com a data e os dias que faltam. */
export function textoValidadeDaVigia(validade: string, dias: number): string {
  const data = diaLegivel(validade);
  const quando =
    dias > 1 ? `expira em ${data}: faltam ${dias} dias` : dias === 1 ? `expira amanhã, ${data}` : dias === 0 ? `expira hoje, ${data}` : `expirou em ${data}`;
  return `A chave do GitHub da vigia do laboratório (GITHUB_WATCHDOG_TOKEN) ${quando}. Renove o token no GitHub, troque-o na Vercel e atualize a validade (GITHUB_WATCHDOG_TOKEN_VALIDADE).`;
}

/**
 * ORDEM-DUET-2055 — o GITHUB_WATCHDOG_TOKEN está perto de expirar (quem decide "perto" é a vigia, pela configuração):
 * 1 aviso por dia de Brasília até a renovação, só push + central, aos admins com "receber alertas operacionais", e a
 * linha crítica. Best-effort; nunca lança.
 */
export async function alertarValidadeDaVigia(validade: string, dias: number, agora: Date = new Date()): Promise<void> {
  await alertarComLinha(
    "alerta_vigia_validade",
    `alerta_vigia_validade:${hojeEmBrasilia(agora)}`,
    `[ALERTA CRÍTICO vigia] o GITHUB_WATCHDOG_TOKEN expira em ${diaLegivel(validade)} (dias que faltam: ${dias}).`,
    () => textoValidadeDaVigia(validade, dias),
  );
}
