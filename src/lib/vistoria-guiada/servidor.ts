import "server-only";
import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { situacaoLimite, HORA } from "@/lib/limites";
import { contaDoPilotoDaVistoria } from "./ponte-app";
import { CODIGOS, LIMITES, permite, type Acao, type CodigoDeErro, type FaltaParaEnviar, type Fase, type Papel } from "./contrato-f2";
import { codigoDaBase, corpoDeErro } from "./erros";
import { chaveDeIdempotencia, type Lido } from "./pedidos";

/**
 * E1387 F2 — o caminho comum das rotas /api/vistoria-guiada (contrato f2-servidor.2, §1). A ordem das verificações é
 * a do contrato, e o primeiro passo que falha responde: sessão → piloto → parte do contrato → fase e papel → limite e
 * corpo → a regra da ação. A sessão é só a do site (cookie): o cabeçalho Authorization e qualquer apikey são
 * ignorados (regra 4). Toda leitura e gravação vai pela sessão da pessoa, às funções da 0422, que voltam a conferir
 * tudo; o cliente de serviço só toca o armazenamento, e só depois de a rota conferir tudo. Nenhum link de envio ou de
 * leitura, caminho de arquivo ou coordenada vai para registos ou mensagens de erro.
 */

export const BUCKET = "vistoria-guiada";
const SEM_CACHE = { "Cache-Control": "no-store" } as const;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Cliente = NonNullable<Awaited<ReturnType<typeof createClient>>>;
export type Admin = NonNullable<ReturnType<typeof createAdminClient>>;
export interface Sessao {
  supabase: Cliente;
  conta: string;
}

export function responder(corpo: unknown, estado = 200): NextResponse {
  return NextResponse.json(corpo, { status: estado, headers: SEM_CACHE });
}

export function falhar(codigo: CodigoDeErro, faltam?: FaltaParaEnviar[]): NextResponse {
  const r = NextResponse.json(corpoDeErro(codigo, faltam), { status: CODIGOS[codigo].estado, headers: SEM_CACHE });
  if (codigo === "limite") r.headers.set("Retry-After", String(HORA));
  return r;
}

/** Um erro de uma função da base, na resposta do contrato. O que não é `vg:` fica no registo só pelo código Postgres. */
export function falharPelaBase(e: { message?: string | null; details?: string | null; code?: string | null } | null, onde: string): NextResponse {
  const { codigo, faltam } = codigoDaBase(e);
  if (codigo === "indisponivel") console.error(`[vistoria-guiada] ${onde}: falha da base`, e?.code ?? "sem código");
  return falhar(codigo, faltam);
}

/** Passos 1 e 2: a sessão do site e a chave do piloto (VISTORIA_CONTAS_PILOTO, lida só aqui). */
export async function sessaoDoPiloto(): Promise<Sessao | NextResponse> {
  const s = await sessao();
  if (s instanceof NextResponse) return s;
  return contaDoPilotoDaVistoria(process.env.VISTORIA_CONTAS_PILOTO, s.conta) ? s : falhar("piloto_fechado");
}

/** Só o passo 1 (a rota /acesso responde mesmo fora do piloto). */
export async function sessao(): Promise<Sessao | NextResponse> {
  const supabase = await createClient();
  if (!supabase) return falhar("indisponivel");
  const { data, error } = await supabase.auth.getUser();
  // Sem sessão: 401. Só uma falha de rede do Auth é indisponível.
  if (!data.user) return falhar(error?.name === "AuthRetryableFetchError" ? "indisponivel" : "sem_sessao");
  return { supabase, conta: data.user.id };
}

/**
 * Passos 3 e 4: a vistoria existe e a conta é parte (senão o MESMO 404), não está cancelada, e a matriz deixa este
 * papel fazer esta ação nesta fase. Um id torto é uma vistoria que não existe.
 */
export async function porta(s: Sessao, vistoriaId: string, acao: Acao): Promise<{ fase: Fase; papel: Papel } | NextResponse> {
  if (!UUID.test(vistoriaId)) return falhar("nao_encontrada");
  const { data, error } = await s.supabase.rpc("vistoria_guiada_portao", { p_vistoria: vistoriaId });
  if (error) return falharPelaBase(error, "portão");
  const p = data as { fase: Fase; papel: Papel | null };
  if (!p.papel) return falhar("nao_encontrada");
  if (p.fase === "cancelada") return falhar("vistoria_fechada");
  if (!permite(acao, p.fase, p.papel)) return falhar("fase_nao_permite");
  return { fase: p.fase, papel: p.papel };
}

/** O limite das escritas (600 por hora, por conta e por vistoria). Falha fechada: sem limitador, indisponível. */
export async function limiteDasEscritas(s: Sessao, vistoriaId: string): Promise<NextResponse | null> {
  const r = await situacaoLimite(`vistoria-guiada:${s.conta}:${vistoriaId.toLowerCase()}`, LIMITES.escritasPorHora, HORA);
  return r === "ok" ? null : falhar(r === "estourou" ? "limite" : "indisponivel");
}

/** O corpo JSON lido por um validador de pedidos.ts. JSON torto: pedido_invalido. */
export function lerJson<T>(texto: string, ler: (v: unknown) => Lido<T>): Lido<T> {
  try {
    return ler(JSON.parse(texto));
  } catch {
    return { ok: false, codigo: "pedido_invalido" };
  }
}

export interface Gravacao {
  estado: number;
  corpo: unknown;
  /** O que fica guardado na chave de idempotência (por omissão, o corpo). O link de envio nunca fica. */
  guardar?: unknown;
}

const CORPO_MAXIMO = 16 * 1024;

/**
 * Uma gravação (POST/PUT), na ordem do contrato, com a Idempotency-Key (§1). A mesma chave com o mesmo corpo devolve a
 * mesma resposta sem gravar de novo, mesmo que a fase já tenha mudado com essa gravação (por isso a chave é vista logo
 * depois de a conta se provar parte); com outro corpo, idempotencia_reutilizada. Só as respostas 2xx ficam guardadas:
 * um erro solta a chave. Sem chave, a gravação dá pedido_invalido no passo 5, como qualquer corpo torto.
 * `repor` refaz a resposta a partir do que ficou guardado (o envio de mídia volta a emitir o link, que nunca se guarda).
 */
export async function gravacao<T>(
  request: Request,
  vistoriaId: string,
  acao: Acao,
  ler: (texto: string) => Lido<T>,
  executar: (s: Sessao, valor: T, p: { fase: Fase; papel: Papel }) => Promise<Gravacao | NextResponse>,
  repor?: (s: Sessao, guardado: unknown) => Promise<NextResponse>,
): Promise<NextResponse> {
  const s = await sessaoDoPiloto();
  if (s instanceof NextResponse) return s;
  if (!UUID.test(vistoriaId)) return falhar("nao_encontrada");
  const { data, error } = await s.supabase.rpc("vistoria_guiada_portao", { p_vistoria: vistoriaId });
  if (error) return falharPelaBase(error, "portão");
  const p = data as { fase: Fase; papel: Papel | null };
  if (!p.papel) return falhar("nao_encontrada");
  const papel = p.papel;

  const texto = await request.text().catch(() => "");
  const chave = chaveDeIdempotencia(request.headers.get("idempotency-key"));
  let reservada = false;
  if (chave) {
    const rota = `${request.method} ${new URL(request.url).pathname}`;
    const hash = createHash("sha256").update(texto).digest("hex");
    const r = await s.supabase.rpc("vistoria_guiada_idem_reservar", { p_chave: chave, p_rota: rota, p_hash: hash });
    if (r.error) return falharPelaBase(r.error, "idempotência");
    const reserva = r.data as { novo: boolean; estado?: number; resposta?: unknown };
    if (!reserva.novo) return repor ? repor(s, reserva.resposta) : responder(reserva.resposta, reserva.estado ?? 200);
    reservada = true;
  }
  const soltar = async (resposta: NextResponse) => {
    if (reservada) await s.supabase.rpc("vistoria_guiada_idem_soltar", { p_chave: chave });
    return resposta;
  };
  try {
    if (p.fase === "cancelada") return soltar(falhar("vistoria_fechada"));
    if (!permite(acao, p.fase, papel)) return soltar(falhar("fase_nao_permite"));
    const limite = await limiteDasEscritas(s, vistoriaId);
    if (limite) return soltar(limite);
    if (!chave || texto.length > CORPO_MAXIMO) return soltar(falhar("pedido_invalido"));
    const lido = ler(texto);
    if (!lido.ok) return soltar(falhar(lido.codigo));
    const r = await executar(s, lido.valor, { fase: p.fase, papel });
    if (r instanceof NextResponse) return soltar(r);
    const g = await s.supabase.rpc("vistoria_guiada_idem_gravar", { p_chave: chave, p_estado: r.estado, p_resposta: r.guardar ?? r.corpo });
    if (g.error) console.error("[vistoria-guiada] idempotência: resposta não guardada", g.error.code ?? "sem código");
    return responder(r.corpo, r.estado);
  } catch (e) {
    // Só o nome do erro: a mensagem pode levar um caminho ou um link.
    console.error("[vistoria-guiada] gravação: falha", e instanceof Error ? e.name : "desconhecida");
    return soltar(falhar("indisponivel"));
  }
}

/** As URLs assinadas de leitura (5 min) dos caminhos dados. Falha: null (a rota responde indisponivel, nunca dado vazio). */
export async function assinarLeitura(admin: Admin, caminhos: string[]): Promise<Map<string, { url: string; expiraEm: string }> | null> {
  const mapa = new Map<string, { url: string; expiraEm: string }>();
  if (!caminhos.length) return mapa;
  const expiraEm = new Date(Date.now() + LIMITES.urlDeLeituraS * 1000).toISOString();
  const { data, error } = await admin.storage.from(BUCKET).createSignedUrls(caminhos, LIMITES.urlDeLeituraS);
  if (error || !data) return null;
  for (const d of data) {
    if (d.error || !d.signedUrl || !d.path) return null;
    mapa.set(d.path, { url: d.signedUrl, expiraEm });
  }
  return caminhos.every((c) => mapa.has(c)) ? mapa : null;
}

/** O ID de um caminho de rota ({midiaId}, {sugestaoId}): um UUID. */
export const ehUuid = (v: string) => UUID.test(v);
