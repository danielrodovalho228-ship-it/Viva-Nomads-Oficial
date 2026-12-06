import { createClient } from "@/lib/supabase/server";
import { consumirLimite, ipHash, HORA } from "@/lib/limites";
import { validarEvento } from "@/lib/eventos/eventos";
import { gravarEvento } from "@/lib/eventos/gravar";

/**
 * Evento anônimo de uso (0067). O navegador manda por sendBeacon; só o
 * servidor grava (a tabela não tem política para anon/authenticated).
 * Sem dado pessoal: o IP só entra no limite (como hash) e na `sessao`, que é
 * um hash DIÁRIO — não liga visitas de dias diferentes.
 * Sempre 204: o navegador não espera nem trata resposta.
 */
const vazio = () => new Response(null, { status: 204 });

export async function POST(request: Request) {
  // Só o próprio site (sendBeacon manda Origin).
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) return vazio();

  const texto = await request.text().catch(() => "");
  if (!texto || texto.length > 2000) return vazio();
  let corpo: unknown = null;
  try {
    corpo = JSON.parse(texto);
  } catch {
    return vazio();
  }
  const ua = request.headers.get("user-agent");
  const evento = validarEvento(corpo, ua);
  if (!evento) return vazio();

  const ip = ipHash(request);
  if (!(await consumirLimite(`evento:${ip}`, 300, HORA))) return vazio();

  let usuarioId: string | null = null;
  try {
    const supabase = await createClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      usuarioId = user?.id ?? null;
    }
  } catch {
    usuarioId = null;
  }

  await gravarEvento(request, evento, usuarioId);
  return vazio();
}
