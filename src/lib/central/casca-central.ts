/*
  Central da equipe — o cabeçalho do mockup aprovado (central-equipe-sequencia-completa, todas as telas). PURO.
  Pista 4 no #4610, com a decisão do Gerente de 12/12: a Central segue o cabeçalho do mockup, não a casca antiga do admin.
  Nas telas da Central, a casca do painel sai de cena (sem a barra lateral verde, o hambúrguer, o "Equipe ▾" e o
  "‹ Voltar ao site"). No lugar dela fica o cabeçalho branco com o logo, a pílula "Central da equipe" e o avatar EQ, e o
  "← Voltar" na tela, que leva ao início. As outras telas do admin continuam na casca do admin.
  Cada fatia da Central acrescenta aqui a sua rota quando a tela nasce.
*/

export const TEXTO_PILULA_CENTRAL = "Central da equipe";
export const AVATAR_CENTRAL = "EQ";
export const ROTULO_VOLTAR_CENTRAL = "Voltar";
/** Para onde levam o logo e o "← Voltar": o início do admin (a fatia 1a põe aí o Início da Central). */
export const HREF_INICIO_CENTRAL = "/admin";

/** As telas da Central que já usam o cabeçalho do mockup. */
export const ROTAS_DA_CENTRAL: readonly string[] = ["/admin/registo"];

/** A tela é da Central (troca a casca do admin pelo cabeçalho do mockup)? */
export function ehTelaDaCentral(pathname: string): boolean {
  const p = pathname.replace(/\/+$/, "");
  return ROTAS_DA_CENTRAL.includes(p);
}
