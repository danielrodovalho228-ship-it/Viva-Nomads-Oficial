/*
  E1487, item 4 (v3.1 do coordenador, 14/12) — UM perfil só. A foto da faixa e o cartão "Ver perfil" do menu levam ao
  mesmo endereço, o Perfil (/dashboard/conta/perfil). A página abre com o bloco "Como os outros veem você" (o espelho do
  perfil público, SeuPerfilPublico) e a edição por baixo. O endereço antigo /dashboard/conta/perfil-publico deixa de ser
  destino de qualquer porta e leva ao Perfil com esse bloco aberto. PURO.
*/

/** O título do bloco no topo do Perfil. */
export const TITULO_COMO_TE_VEEM = "Como os outros veem você";

/** A âncora do bloco (o endereço antigo do perfil público cai aqui). */
export const ANCORA_COMO_TE_VEEM = "como-os-outros-veem";

/** O Perfil com o bloco "Como os outros veem você" à vista. */
export const HREF_PERFIL_COMO_TE_VEEM = `/dashboard/conta/perfil#${ANCORA_COMO_TE_VEEM}`;
