/**
 * Cadastro v2 (E1328), etapa D — Passo 2 (Fotos): as regras puras da grelha do protótipo (E1325) no assistente real.
 * A ordem é a do anúncio (a 1ª é a capa); uma foto sinalizada "não é do imóvel", sem a confirmação do dono, nunca fica
 * na capa (E133). O contador é a frase do protótipo e soma as fotos já concluídas no envio (E259).
 */
import { MINIMO_FOTOS } from "../prototipos/cadastro/fixtures.ts";
import { FOTOS } from "../prototipos/cadastro/textos.ts";
import { podeSerPrincipal, type ConteudoFoto } from "../fotos/conteudo.ts";

type ComConteudo = { id: string; conteudo?: ConteudoFoto | null };

/** Move a foto de `de` para `para`; não põe sinalizada na capa. Movimento inválido devolve a mesma lista. */
export function moverFoto<T extends ComConteudo>(lista: T[], de: number, para: number): T[] {
  if (de === para || de < 0 || para < 0 || de >= lista.length || para >= lista.length) return lista;
  const out = [...lista];
  const [m] = out.splice(de, 1);
  out.splice(para, 0, m);
  return podeSerPrincipal(out[0]?.conteudo) ? out : lista;
}

/** Leva a foto `id` para a capa (1ª posição), se ela puder ser a principal. */
export function usarComoCapa<T extends ComConteudo>(lista: T[], id: string): T[] {
  const i = lista.findIndex((x) => x.id === id);
  if (i <= 0 || !podeSerPrincipal(lista[i].conteudo)) return lista;
  return moverFoto(lista, i, 0);
}

/** Tira a foto `id`; se a nova capa ficar sinalizada, a 1ª foto boa vai para a frente. */
export function removerDaLista<T extends ComConteudo>(lista: T[], id: string): T[] {
  const out = lista.filter((x) => x.id !== id);
  if (out.length < 2 || podeSerPrincipal(out[0].conteudo)) return out;
  const boa = out.findIndex((x) => podeSerPrincipal(x.conteudo));
  return boa > 0 ? moverFoto(out, boa, 0) : out;
}

/** "N de 8 mínimas", com as fotos já concluídas no envio somadas. */
export function textoContador(fotos: number, concluidasNoEnvio: number): string {
  return FOTOS.contador(fotos + concluidasNoEnvio, MINIMO_FOTOS);
}

/** O erro do envio na forma do protótipo ("1 foto não subiu: …"); o limite de fotos passa como está. */
export function erroDoEnvio(motivo: string | null | undefined): string | null {
  if (!motivo) return null;
  if (motivo.startsWith("Limite de ")) return motivo;
  return `1 foto não subiu: ${motivo.charAt(0).toLowerCase()}${motivo.slice(1)}`;
}
