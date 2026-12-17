import { SeuPerfilPublico } from "@/components/account/seu-perfil-publico";
import { EtiquetaDoModo } from "@/components/account/reputacao-do-modo";
import { ANCORA_COMO_TE_VEEM, TITULO_COMO_TE_VEEM } from "@/lib/conta/perfil-unico";

/**
 * E1487, item 4: o bloco do topo do Perfil, "Como os outros veem você". É o espelho do perfil público que já existe
 * (SeuPerfilPublico, a antiga subtela /dashboard/conta/perfil-publico), sem outro desenho. A edição vem por baixo.
 */
export function ComoOsOutrosTeVeem() {
  return (
    <section id={ANCORA_COMO_TE_VEEM} aria-labelledby={`${ANCORA_COMO_TE_VEEM}-titulo`} className="mb-6 scroll-mt-24" data-testid="perfil-como-te-veem">
      {/* E1487-A (o trio): a etiqueta do modo ativo, junto ao título (só informa; a troca é no menu). */}
      <EtiquetaDoModo />
      <h2 id={`${ANCORA_COMO_TE_VEEM}-titulo`} className="mb-3 font-title text-lg font-semibold text-ink">
        {TITULO_COMO_TE_VEEM}
      </h2>
      <SeuPerfilPublico />
    </section>
  );
}
