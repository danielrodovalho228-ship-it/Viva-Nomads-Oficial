import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { situacaoLimite } from "@/lib/limites";
import { integracoesSimuladas } from "@/lib/integracoes";
import { bairroDaResposta, podeBuscarBairroDoNumero, urlBairroDoNumero, type EnderecoDoNumero } from "@/lib/cep/bairro-do-numero";

/*
  E1432 — o bairro do NÚMERO para o Passo 3 do cadastro. POST { rua, numero, cidade, uf, cep? } → { bairro: string | null }.
  Só com sessão. O Mapbox Geocoding responde do servidor (MAPBOX_SERVER_TOKEN, ou o NEXT_PUBLIC_MAPBOX_TOKEN que o site já
  usa). No laboratório (INTEGRACOES_SIMULADAS=on) nada sai para a rede: o pedido vai ao rotas-falso (LAB_ROTAS_URL).
  null = sem provedor, sem resposta ou sem bairro confiável: a página fica com o bairro do CEP. O log leva só o código
  ("bairro:200:achou"), nunca o endereço nem o token.
*/

const s = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[<>]/g, "").trim().slice(0, max) : "");
const responder = (bairro: string | null, status = 200) => NextResponse.json({ bairro }, { status, headers: { "Cache-Control": "no-store" } });

function provedor(): { base: string; token: string } | null {
  if (integracoesSimuladas()) {
    const base = process.env.LAB_ROTAS_URL || "";
    return base ? { base, token: "lab" } : null;
  }
  const token = (process.env.MAPBOX_SERVER_TOKEN || process.env.NEXT_PUBLIC_MAPBOX_TOKEN || "").trim();
  return token ? { base: "https://api.mapbox.com", token } : null;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  if (!supabase) return responder(null);
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Não autenticado." }, { status: 401 });

  const corpo = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const e: EnderecoDoNumero = { rua: s(corpo?.rua, 150), numero: s(corpo?.numero, 20), cidade: s(corpo?.cidade, 100), uf: s(corpo?.uf, 2), cep: s(corpo?.cep, 9) };
  if (!podeBuscarBairroDoNumero(e)) return responder(null, 400);
  const p = provedor();
  if (!p) {
    console.info("[endereco/bairro]", "sem_provedor");
    return responder(null);
  }
  // Só "estourou" recusa: sem a tabela de limites (erro do banco) a página não perde o bairro do número.
  if ((await situacaoLimite(`bairro-numero:${user.id}`, 120, 3600)) === "estourou") return responder(null);

  try {
    const res = await fetch(urlBairroDoNumero(p.base, p.token, e), { cache: "no-store", signal: AbortSignal.timeout(6000) });
    if (!res.ok) {
      console.info("[endereco/bairro]", `bairro:${res.status}`);
      return responder(null);
    }
    const bairro = bairroDaResposta(await res.json(), e);
    console.info("[endereco/bairro]", `bairro:200:${bairro ? "achou" : "vazio"}`);
    return responder(bairro);
  } catch (err) {
    console.info("[endereco/bairro]", `bairro:erro:${(err as Error).name}`);
    return responder(null);
  }
}
