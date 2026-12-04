import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";
import { ipHash } from "@/lib/limites";
import { diaBR, origemDoCookie, ORIGEM_COOKIE, type EventoValido } from "@/lib/eventos/eventos";
import { CABECALHO_TRAFEGO, COOKIE_TRAFEGO, cookieDoCabecalho, ehTrafegoE2e, trafegoDoEvento } from "@/lib/eventos/trafego";

/**
 * Grava um evento anônimo de uso (0067) já validado. Uma escrita só para os dois lados: o beacon do navegador
 * (/api/evento) e o servidor (E1308: o concluir_cadastro da volta do Google, ORDEM-DUET-1762). Sem dado pessoal: o IP
 * só entra na `sessao`, um hash DIÁRIO. Nunca lança erro.
 */
const cookie = (request: Request, nome: string) => cookieDoCabecalho(request.headers.get("cookie"), nome);

export async function gravarEvento(request: Request, evento: EventoValido, usuarioId: string | null): Promise<void> {
  try {
    await gravar(request, evento, usuarioId);
  } catch (e) {
    // Perder um evento custa menos que falhar a resposta (ou a entrada de quem acabou de criar a conta).
    console.error("[evento] não gravou:", e instanceof Error ? e.message : String(e));
  }
}

async function gravar(request: Request, evento: EventoValido, usuarioId: string | null): Promise<void> {
  const admin = createAdminClient();
  if (!admin) return;

  let contaTeste = false;
  if (usuarioId) {
    // Varredura ampliada: sem a marca de teste, o evento é descartado (nunca uma sessão de teste contada como real).
    const { data: perfil, error: erroPerfil } = await admin.from("profiles").select("is_teste").eq("id", usuarioId).maybeSingle();
    if (erroPerfil) return;
    contaTeste = perfil?.is_teste === true;
  }

  const ua = request.headers.get("user-agent");
  const segredo = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "viva-nomads";
  const sessao = crypto
    .createHmac("sha256", segredo)
    .update(`sessao:${ipHash(request)}:${ua ?? ""}:${diaBR()}`)
    .digest("hex")
    .slice(0, 32);
  const origem = origemDoCookie(cookie(request, ORIGEM_COOKIE));
  // E288-B: suíte automática (cabeçalho/cookie de teste) → 'e2e'; conta is_teste → 'teste'; o resto → 'real'.
  const trafego = trafegoDoEvento({ e2e: ehTrafegoE2e(request.headers.get(CABECALHO_TRAFEGO), cookie(request, COOKIE_TRAFEGO)), contaTeste });

  const linha: Record<string, unknown> = {
    tipo: evento.tipo,
    usuario_id: usuarioId,
    sessao,
    imovel_id: evento.imovel_id,
    cidade_chave: evento.cidade_chave,
    origem_source: origem.source,
    origem_medium: origem.medium,
    origem_campaign: origem.campaign,
    plataforma: evento.plataforma,
    trafego,
  };
  // E1308 (0383): o caminho do cadastro só vai quando existe (os outros eventos ficam como eram).
  if (evento.caminho) linha.caminho = evento.caminho;
  let { error } = await admin.from("eventos").insert(linha);
  // Deploy antes da migração (coluna que ainda não existe): grava sem a coluna nova (0383: caminho; 0266: trafego).
  for (const coluna of ["caminho", "trafego"]) {
    if (!(error && (error.code === "42703" || error.code === "PGRST204") && coluna in linha)) continue;
    delete linha[coluna];
    ({ error } = await admin.from("eventos").insert(linha));
  }
  // Imóvel apagado entre o clique e o beacon (FK) → grava sem o imóvel.
  if (error?.code === "23503" && evento.imovel_id) {
    await admin.from("eventos").insert({ ...linha, imovel_id: null });
  } else if (error && error.code !== "42P01") {
    console.error("[evento] não gravou:", error.message);
  }
}
