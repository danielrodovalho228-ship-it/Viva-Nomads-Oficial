"use server";

/*
  E1487, emenda variante A — o trio, ponto 1: os números da reputação da conta, para o Perfil mostrar os do papel ATIVO.
  FU-1/FU-2 (decisão do coordenador, 16/12 — "uma fonte só para os números de confiança"): as estadias concluídas e a
  soma dos dias vêm SÓ de numerosDeConfianca (lib/data/confianca-do-perfil.ts, a leitura de numeros-de-confianca.ts),
  a mesma do espelho, da candidatura e do anúncio. Nenhuma soma de dias aqui: com a regra que estiver na fonte, o
  número do modo é o mesmo do espelho.
  - imóveis ativos do proprietário: a contagem da lista pública dele (getPerfilProprietario, o leitor da página pública);
  - avaliações recebidas: getReputacao com o papel (só as publicadas, a mesma média);
  - o avaliador (decisão do coordenador, 16/12): numerosDoAvaliador, da mesma fonte (imóveis avaliados, notas, tempo).
  Cada leitura que falha vira "sem prova": o número não aparece (nunca um zero).
*/
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPerfilProprietario } from "@/lib/data/perfil-proprietario";
import { getReputacao } from "@/lib/data/avaliacoes-actions";
import { numerosDeConfianca, numerosDoAvaliador } from "@/lib/data/confianca-do-perfil";
import type { FatosDaReputacao, FatosDoPapel } from "@/lib/perfil/reputacao-do-modo";

/** Os números da reputação da pessoa com sessão, por papel. null = sem sessão ou sem a chave de serviço. */
export async function minhaReputacaoPorModo(): Promise<FatosDaReputacao | null> {
  const supabase = await createClient();
  if (!supabase) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const admin = createAdminClient();
  if (!user || !admin) return null;
  const uid = user.id;
  const [dono, numerosMorador, avalMorador, avaliador] = await Promise.all([
    getPerfilProprietario(uid),
    numerosDeConfianca(admin, [uid], "morador").catch(() => null),
    getReputacao(uid, "morador").catch(() => null),
    numerosDoAvaliador(admin, uid).catch(() => null),
  ]);
  const morador: FatosDoPapel = { numeros: numerosMorador?.get(uid) ?? null, avaliacoes: avalMorador };
  let proprietario: FatosDoPapel | null = null;
  if (dono) {
    const [numerosDono, avalDono] = await Promise.all([numerosDeConfianca(admin, [uid], "proprietario").catch(() => null), getReputacao(uid, "proprietario").catch(() => null)]);
    proprietario = { numeros: numerosDono?.get(uid) ?? null, avaliacoes: avalDono, imoveisAtivos: dono.imoveisAtivos };
  }
  return { morador, proprietario, avaliador };
}
