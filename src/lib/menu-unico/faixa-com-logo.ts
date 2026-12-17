/*
  SEQ-1 (seguimento da casca da Conta, ordem do coordenador de 16/12; decisões do Gerente na mesma ronda): no mockup
  aprovado (menu-destinos-celular.html, menus-laterais-celular.html), a faixa de cima a 390 tem o logótipo à esquerda e
  NÃO tem título: o nome da tela e o voltar estão na cabeça da própria tela ("← Voltar"/"← Conta" e o título).

  Âmbito decidido pelo Gerente: as telas da Conta (secções, a lista e as sub-telas) e as telas próprias do menu, que têm
  todas a sua cabeça (voltar e h1). Nas outras telas a faixa continua com o título (alargar a regra pede primeiro uma
  cabeça própria em cada uma — fica nomeado no PR). PURO (node --test).
*/
import { SECOES_CONTA, secaoDaRota, subtelaDaRota } from "../conta/secoes.ts";
import { DESTINOS_DO_MAPA } from "./menu-unico.ts";

/** As telas próprias do menu (as do mapa com cabeça própria — TelaDoFim ou a casca da Conta), fora da Conta. */
export const TELAS_DO_MENU_COM_CABECA: readonly string[] = [
  DESTINOS_DO_MAPA.verificacoes, // tela 5
  DESTINOS_DO_MAPA.notificacoes, // tela 11 (também secção da Conta)
  DESTINOS_DO_MAPA.configuracoes, // tela 17
  DESTINOS_DO_MAPA.fale, // tela 15
  DESTINOS_DO_MAPA.avalie, // tela 16
  DESTINOS_DO_MAPA.sair, // tela 18
  DESTINOS_DO_MAPA.editarAnuncio, // a escolha da casa em "Editar anúncio"
];

const semResto = (p: string) => p.split(/[?#]/)[0].replace(/(.)\/$/, "$1");

/** SEQ-1: a faixa desta rota leva o logótipo e nenhum título (a tela tem a sua cabeça). */
export function faixaComLogo(pathname: string): boolean {
  const p = semResto(pathname);
  if (secaoDaRota(p) || subtelaDaRota(p) || SECOES_CONTA.some((s) => s.href === p)) return true;
  return TELAS_DO_MENU_COM_CABECA.includes(p);
}
