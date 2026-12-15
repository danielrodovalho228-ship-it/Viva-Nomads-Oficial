/*
  Segurança F1a (cura da Pista 3, #4714) — "Fechar as outras sessões", sem a tela: testável com dependências falsas.
  1. lê o token de push deste aparelho (sem token ou sem acesso ao armazenamento → null);
  2. remove os tokens dos OUTROS aparelhos, passando o deste para o servidor o manter; uma falha aqui não impede o passo 3;
  3. fecha as outras sessões com scope "others" (este aparelho fica).
  Só um signOut sem erro dá "feito": um signOut falhado nunca diz que as outras sessões foram fechadas.
  Puro (sem React, sem Supabase).
*/
import { ESCOPO_FECHAR_OUTRAS, type EscopoSaida } from "./escopo-saida.ts";

export type ResultadoFecharOutras = "feito" | "erro";

export interface DepsFecharOutras {
  tokenDeste: () => string | null;
  removerDosOutros: (tokenDeste: string | null) => Promise<unknown>;
  signOut: (o: { scope: EscopoSaida }) => Promise<{ error: unknown }>;
}

export async function fecharOutrasSessoes(d: DepsFecharOutras): Promise<ResultadoFecharOutras> {
  let token: string | null = null;
  try {
    token = d.tokenDeste() || null;
  } catch {
    token = null;
  }
  try {
    await d.removerDosOutros(token);
  } catch {
    /* segue: fechar as sessões vale mais do que limpar os tokens */
  }
  try {
    const { error } = await d.signOut({ scope: ESCOPO_FECHAR_OUTRAS });
    return error ? "erro" : "feito";
  } catch {
    return "erro";
  }
}
