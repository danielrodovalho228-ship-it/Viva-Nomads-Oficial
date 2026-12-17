import { createClient } from "@/lib/supabase/client";
import { sairDeFacto } from "@/lib/sessao/terminar-sessao";
import { removerPushToken } from "@/lib/data/push-actions";

/**
 * O "Sair" da casca (painel e páginas públicas com sessão — E1427, o Sair do menu único). Uma sequência só:
 *  1. celular compartilhado: apaga o token de push DESTE aparelho (senão o próximo usuário receberia os avisos desta conta);
 *  2. E1321: a saída de facto do E1319 (os cookies saem sem rede); E391 (1): só ESTE aparelho;
 *  3. depois a store e a navegação para a página inicial.
 */
export async function sairDaCasca(limparStore: () => void, irPara: (href: string) => void): Promise<void> {
  try {
    const t = localStorage.getItem("vn-push-token");
    if (t) {
      removerPushToken(t).catch(() => {});
      localStorage.removeItem("vn-push-token");
    }
  } catch {
    /* localStorage indisponível: segue o logout */
  }
  const supabase = createClient();
  if (supabase) await sairDeFacto(supabase.auth);
  limparStore();
  irPara("/");
}
