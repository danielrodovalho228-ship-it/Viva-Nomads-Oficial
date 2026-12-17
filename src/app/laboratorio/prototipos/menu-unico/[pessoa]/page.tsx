import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { emProducaoVercel } from "@/lib/test-guard";
import { CascaMenuUnico } from "@/components/menu-unico/casca-menu-unico";
import { menuUnico } from "@/lib/menu-unico/menu-unico";
import { CONTAGENS, pessoaValida } from "@/lib/prototipos/menu-unico/fixtures";
import type { ModoDoMenu } from "@/config/menu-por-papel";

// O protótipo nunca é indexado nem exposto por engano.
export const metadata: Metadata = { title: "Protótipo do menu único", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * E1427 — o protótipo navegável do menu único (v3.1 do coordenador, forma do Daniel de 11/12), com os componentes e os
 * tokens da casa, o menu da função REAL e a barra das abas REAIS. As capturas dele são a referência da construção
 * (trava de fidelidade, 0,5%, a 390 e 1280). Só existe no laboratório e no ambiente de teste: em produção, 404.
 * Endereço: /laboratorio/prototipos/menu-unico/[visitante|morador|proprietario|avaliador|equipe]?menu=aberto&grupo=<id>
 * E1487 variante A (decisão do Daniel de 15/12; lab de 16/12, grupo C): &modo=morador|proprietario|parceiro abre o menu
 * NESSE modo — os grupos do modo mais os comuns, e o seletor por baixo do cartão (a peça real) —, como a casca real o
 * mostra. Sem ?modo=, a lista inteira (as capturas E1427).
 */
const MODOS: readonly ModoDoMenu[] = ["morador", "proprietario", "parceiro"];

export default async function PrototipoMenuUnico({ params, searchParams }: { params: Promise<{ pessoa: string }>; searchParams: Promise<{ menu?: string; grupo?: string; modo?: string }> }) {
  if (emProducaoVercel()) notFound();
  const [{ pessoa: id }, sp] = await Promise.all([params, searchParams]);
  const p = pessoaValida(id);
  if (!p) notFound();
  const modo = MODOS.find((m) => m === sp.modo);
  const menu = p.conta ? menuUnico(modo ? { ...p.conta, modo } : p.conta) : null;
  const grupos = new Set((menu?.itens ?? []).filter((i) => i.filhos).map((i) => i.id));
  const telaInicial = !p.conta ? { rotulo: "Página inicial", href: "/" } : p.id === "avaliador" ? { rotulo: "Início", href: "/dashboard/parceiro#inicio" } : { rotulo: "Início", href: "/dashboard" };
  return (
    <CascaMenuUnico
      pessoa={p.conta ? { nome: p.nome, iniciais: p.iniciais, papeis: p.papeis, modo: p.modo, parceiroAprovado: p.parceiroAprovado } : null}
      menu={menu}
      contagens={CONTAGENS}
      telaInicial={telaInicial}
      abertoInicial={sp.menu === "aberto"}
      grupoInicial={sp.grupo && grupos.has(sp.grupo) ? sp.grupo : null}
    />
  );
}
