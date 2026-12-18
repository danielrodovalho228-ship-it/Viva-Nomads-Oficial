import { useFavoritesStore } from "@/lib/favorites-store";
import { CHAVE_BUSCAS_CONVIDADO, lerLista } from "./guardados";

let emCurso = false;
/** E181: a conta cujos favoritos já vieram do servidor nesta aba (aparelho novo: a lista da conta, não só a local). */
let contaCarregada: string | null = null;

/**
 * Prompt 49 — chamado sempre que a sessão é conferida (setUser). E181: na 1ª conferência da aba, traz a lista de
 * favoritos da conta (aparelho novo). Depois, sem nada guardado pelo convidado, não faz nada.
 * Com algo: manda para a conta (sem duplicar) e limpa a cópia do aparelho. Se a página fechar no meio, o pendente
 * continua guardado e a mescla roda na próxima abertura.
 */
export function mesclarGuardadosDoConvidado(userId: string | null | undefined): void {
  if (!userId || emCurso || typeof window === "undefined") return;
  const fav = useFavoritesStore.getState();
  const pendentes = fav.owner === userId ? fav.pendente : [];
  let buscas: string[] = [];
  try {
    buscas = lerLista(window.localStorage.getItem(CHAVE_BUSCAS_CONVIDADO));
  } catch {
    /* sem armazenamento: nada guardado */
  }
  const carregarConta = fav.owner === userId && contaCarregada !== userId;
  if (!pendentes.length && !buscas.length && !carregarConta) {
    // E535: a lista desta conta já veio nesta aba (ou não há o que trazer): o contador pode contar.
    if (fav.owner === userId) useFavoritesStore.getState().marcarSincronizado(userId);
    return;
  }
  emCurso = true;
  void import("@/lib/data/convidado-actions")
    .then(async (a) => {
      if (pendentes.length || carregarConta) {
        // Sem pendentes, só lê a lista da conta (nada é gravado): o coração, a lista e o contador da home batem.
        // Desempenho, parte 2: essa leitura é a da moldura do painel (a mesma ida da parceria, dos papéis e da foto).
        const r = await (pendentes.length
          ? a.mesclarFavoritosConvidado(pendentes)
          : (await import("@/lib/sessao/leituras-da-casca")).lerFavoritosDaConta(userId));
        if (r.ok) {
          useFavoritesStore.getState().concluirMescla(userId, r.ids);
          contaCarregada = userId;
        }
        // E535: com ou sem sucesso, a espera acaba (sem a leitura, o contador usa a lista do aparelho).
        useFavoritesStore.getState().marcarSincronizado(userId);
      }
      if (buscas.length) {
        const r = await a.mesclarBuscasConvidado(buscas);
        if (r.ok) {
          try {
            window.localStorage.removeItem(CHAVE_BUSCAS_CONVIDADO);
          } catch {
            /* idem */
          }
        }
      }
    })
    .catch(() => {
      useFavoritesStore.getState().marcarSincronizado(userId);
    })
    .finally(() => {
      emCurso = false;
    });
}
