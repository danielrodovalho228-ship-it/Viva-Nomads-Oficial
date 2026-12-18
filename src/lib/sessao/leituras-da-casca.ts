import { useAuthStore } from "@/lib/store";
import { getMyAvatarUrl } from "@/lib/data/avatar-actions";
import { mesclarFavoritosConvidado } from "@/lib/data/convidado-actions";
import { estadoDosPapeis, lerMoldura } from "@/lib/data/papel-actions";
import { ehParceiroAprovado } from "@/lib/parceiros/painel-actions";
import { esquecerLeitura, leituraPartilhada } from "@/lib/sessao/leitura-partilhada";
import { parteDaMoldura, type EstadoDosPapeis, type Moldura } from "@/lib/sessao/moldura";

/**
 * E1025 — as leituras que a casca do painel repete em vários componentes (barra de baixo, topo, menu, cartões da
 * Conta) saem daqui: uma ida ao servidor por conta e por abertura de tela, repartida por quem pedir.
 * Desempenho, parte 2: as leituras da moldura (parceria, foto, favoritos) são UMA ida (lerMoldura); cada uma abaixo é
 * uma parte dela. Os papéis têm a sua leitura partilhada, só para quem os pede. Ver lib/sessao/moldura.ts.
 */

/** O tempo de uma abertura de tela: junta os componentes que montam juntos; a tela seguinte lê de novo. */
const PARTILHA_MS = 5_000;

/**
 * A conta de quem lê entra na chave: outra conta neste aparelho não herda a leitura.
 * Vale a conta que o componente já conhece (no painel, a do 1.º quadro, que vem do servidor antes de o store acordar);
 * sem ela, a do store; sem nenhuma das duas, a última conta que leu nesta página (o componente ainda não sabe quem é,
 * mas a sessão é a mesma).
 */
let ultimaConta: string | null = null;
function contaAtual(dada?: string | null): string {
  const conhecida = dada || useAuthStore.getState().user?.id || null;
  if (conhecida) ultimaConta = conhecida;
  return conhecida ?? ultimaConta ?? "sem-conta";
}

/** A moldura do painel desta conta (`lerMoldura`, uma vez por abertura de tela). */
function molduraDe(contaConhecida?: string | null): Promise<Moldura> {
  const conta = contaAtual(contaConhecida);
  return leituraPartilhada(`moldura:${conta}`, lerMoldura, PARTILHA_MS);
}

/** A parceria desta conta está aprovada? (parte da moldura; `ehParceiroAprovado` se essa parte falhou.) */
export function lerParceiroAprovado(contaConhecida?: string | null): Promise<boolean> {
  return parteDaMoldura(molduraDe(contaConhecida), "parceiro", ehParceiroAprovado);
}

/** A URL da minha foto de perfil (parte da moldura; `getMyAvatarUrl` se essa parte falhou). */
export function lerMeuAvatar(contaConhecida?: string | null): Promise<{ url: string | null }> {
  return parteDaMoldura(molduraDe(contaConhecida), "avatar", getMyAvatarUrl);
}

/**
 * Os papéis da conta (`estadoDosPapeis`, uma vez por abertura de tela, repartida por quem os pede). Fora da moldura:
 * custam cerca de 11 consultas, e a moldura é pedida também pelas páginas públicas (remordida da Pista 3, #4865).
 */
export function lerPapeisDaConta(contaConhecida?: string | null): Promise<EstadoDosPapeis> {
  const conta = contaAtual(contaConhecida);
  return leituraPartilhada(`papeis:${conta}`, estadoDosPapeis, PARTILHA_MS);
}

/** A lista de favoritos da conta, só leitura (parte da moldura; `mesclarFavoritosConvidado([])` se essa parte falhou). */
export function lerFavoritosDaConta(contaConhecida?: string | null): Promise<{ ok: boolean; ids: string[] }> {
  return parteDaMoldura(molduraDe(contaConhecida), "favoritos", () => mesclarFavoritosConvidado([]));
}

/** A foto mudou: a leitura seguinte da URL vai ao servidor. */
export function esquecerMeuAvatar(): void {
  esquecerLeitura(`moldura:${contaAtual()}`);
}
