"use server";

import { createClient } from "@/lib/supabase/server";
import { fatosDosImoveis } from "@/lib/anuncio/prontidao-servidor";
import { portasDoServidor, type PortasDoServidor } from "@/lib/anuncio/portas-do-servidor";

/**
 * Passo 10 × portas do servidor (Pista 3, ronda de 15/12): o assistente lê as portas da publicação que só o servidor
 * conhece — a matrícula obrigatória (E633) e a devolução de caução em atraso do dono (E637/E1248), mais a foto
 * repetida (E640 b) — dos MESMOS fatos que a barreira do Publicar lê (fatosDosImoveis), como o editor (#4793). Assim a
 * revisão não diz "pronto" com o Publicar a recusar depois do clique. Imóvel de outra conta (o filtro é owner_id), sem
 * sessão ou leitura que falha: nenhuma porta — a tela não trava por isso, e o servidor decide.
 */
export async function portasDoMeuRascunho(id: string): Promise<PortasDoServidor> {
  try {
    const supabase = await createClient();
    if (!supabase) return {};
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return {};
    const fatos = (await fatosDosImoveis(supabase, user.id, [id])).get(id) ?? null;
    return portasDoServidor(fatos);
  } catch {
    return {};
  }
}
