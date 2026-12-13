"use client";

import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/store";
import { removerPushToken } from "@/lib/data/push-actions";
import { createClient } from "@/lib/supabase/client";
import { sairDeFacto } from "@/lib/sessao/terminar-sessao";

/** Sair da conta neste aparelho: tira o aviso no celular deste aparelho, encerra a sessão e volta às boas-vindas. */
export function useSair() {
  const router = useRouter();
  const { signOut } = useAuthStore();
  return async function sair() {
    try {
      const t = localStorage.getItem("vn-push-token");
      if (t) {
        removerPushToken(t).catch(() => {});
        localStorage.removeItem("vn-push-token");
      }
    } catch {
      /* segue */
    }
    // E1321: a saída de facto do E1319 (os cookies saem sem rede; só este aparelho, E391). Se a limpeza local falhar,
    // o erro sobe e nada segue como se tivesse saído (a store e a página ficam).
    const supabase = createClient();
    if (supabase) await sairDeFacto(supabase.auth);
    signOut();
    router.replace("/app/boas-vindas");
  };
}

/**
 * E1427: o mesmo Sair, a partir do menu único nas páginas do SITE (cabeçalho público com sessão): no fim volta à página
 * inicial, como o Sair da casca do painel (as boas-vindas são só do app).
 */
export function useSairDoSite() {
  const router = useRouter();
  const { signOut } = useAuthStore();
  return async function sairDoSite() {
    try {
      const t = localStorage.getItem("vn-push-token");
      if (t) {
        removerPushToken(t).catch(() => {});
        localStorage.removeItem("vn-push-token");
      }
    } catch {
      /* segue */
    }
    const supabase = createClient();
    if (supabase) await sairDeFacto(supabase.auth);
    signOut();
    router.push("/");
  };
}
